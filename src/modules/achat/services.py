from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from src.modules.core.models import Shop, User
from src.modules.catalog.models import Product
from src.modules.achat.models import (
    Purchase, PurchaseItem, Supplier,
    PurchaseOrder, PurchaseOrderItem,
    GoodsReceipt, GoodsReceiptItem,
    PurchaseInvoice, PurchaseInvoiceItem,
    PurchasePayment,
    SupplierLedgerEntry,
    SupplierCreditNote, SupplierCreditNoteItem,
)
from src.modules.achat.schemas import (
    PurchaseIn, PurchaseItemIn, PurchaseItemUpdateIn, PurchaseUpdateIn, SupplierIn,
    PurchaseOrderIn, PurchaseOrderUpdateIn, PurchaseOrderItemIn,
    GoodsReceiptIn, GoodsReceiptItemIn,
    PurchaseInvoiceIn,
    InvoicePayIn,
    CreditNoteIn,
)
from src.modules.achat import selectors
from src.modules.inventory import services as inventory_services
from src.modules.inventory.schemas import SerialUnitBulkIn


# ===========================================================================
# Supplier Services
# ===========================================================================
def create_supplier(*, shop: Shop, data: SupplierIn) -> Supplier:
    name = data.name.strip()
    if not name:
        raise ValidationError("Supplier name cannot be blank.")

    if Supplier.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"Supplier '{name}' already exists.")

    return Supplier.objects.create(
        shop=shop,
        name=name,
        phone=data.phone.strip(),
        email=data.email.strip(),
        address=data.address.strip(),
        matricule_fiscal=data.matricule_fiscal.strip(),
        rc_number=data.rc_number.strip(),
        notes=data.notes.strip(),
    )


def update_supplier(
    *, shop: Shop, supplier_id: int, data: SupplierIn
) -> Supplier:
    supplier = selectors.get_supplier_by_id(shop=shop, supplier_id=supplier_id)
    name = data.name.strip()
    if not name:
        raise ValidationError("Supplier name cannot be blank.")

    if (
        Supplier.objects.filter(shop=shop, name=name)
        .exclude(id=supplier.id)
        .exists()
    ):
        raise ValidationError(f"Supplier '{name}' already exists.")

    supplier.name = name
    supplier.phone = data.phone.strip()
    supplier.email = data.email.strip()
    supplier.address = data.address.strip()
    supplier.matricule_fiscal = data.matricule_fiscal.strip()
    supplier.rc_number = data.rc_number.strip()
    supplier.notes = data.notes.strip()
    supplier.save()
    return supplier


def delete_supplier(*, shop: Shop, supplier_id: int) -> None:
    supplier = selectors.get_supplier_by_id(shop=shop, supplier_id=supplier_id)

    if Purchase.objects.filter(shop=shop, supplier=supplier).exists():
        raise ValidationError(
            "Cannot delete a supplier that has purchases. "
            "Remove or reassign the purchases first."
        )

    supplier.delete()


# ===========================================================================
# Purchase Services
# ===========================================================================
def _generate_purchase_reference(*, shop: Shop) -> str:
    """Generate the next purchase reference for the shop (PO-00001, …)."""
    last = (
        Purchase.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("reference", flat=True)
        .first()
    )
    if last and last.startswith("PO-"):
        try:
            seq = int(last.split("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"PO-{seq:05d}"


def _validate_purchase_item(
    *, shop: Shop, data: PurchaseItemIn
) -> Product:
    """Validate a single item payload and return the resolved Product."""
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=data.product_id)

    if data.unit_cost < 0:
        raise ValidationError("Unit cost must be non-negative.")

    if product.is_serialized:
        if not data.serial_numbers:
            raise ValidationError(
                f"Product '{product.name}' is serialized — "
                "you must provide serial numbers."
            )
        # Quantity is derived from serial numbers count
        if data.quantity != len(data.serial_numbers) and data.quantity != 1:
            # Accept either explicit match or the default value (1)
            pass
    else:
        if data.serial_numbers:
            raise ValidationError(
                f"Product '{product.name}' is standard — "
                "do not provide serial numbers."
            )
        if data.quantity <= 0:
            raise ValidationError("Quantity must be positive.")

    return product


def _create_purchase_item(
    *, shop: Shop, purchase: Purchase, data: PurchaseItemIn, product: Product
) -> PurchaseItem:
    """Create a single PurchaseItem record."""
    quantity = (
        len(data.serial_numbers) if product.is_serialized else data.quantity
    )
    total_cost = data.unit_cost * quantity

    return PurchaseItem.objects.create(
        shop=shop,
        purchase=purchase,
        product=product,
        quantity=quantity,
        unit_cost=data.unit_cost,
        total_cost=total_cost,
        serial_numbers=data.serial_numbers if product.is_serialized else [],
    )


def _recalculate_total(purchase: Purchase) -> None:
    """Recalculate and persist the purchase total_cost."""
    from django.db.models import Sum

    total = (
        PurchaseItem.objects.filter(purchase=purchase)
        .aggregate(total=Sum("total_cost"))["total"]
        or Decimal("0")
    )
    purchase.total_cost = total
    purchase.save(update_fields=["total_cost", "updated_at"])


@transaction.atomic
def create_purchase(
    *, shop: Shop, data: PurchaseIn, created_by: User
) -> Purchase:
    """Create a draft purchase with its items."""
    if not data.items:
        raise ValidationError("A purchase must have at least one item.")

    # Resolve optional FKs
    supplier = None
    if data.supplier_id is not None:
        supplier = selectors.get_supplier_by_id(
            shop=shop, supplier_id=data.supplier_id
        )

    location = None
    if data.location_id is not None:
        from src.modules.inventory.selectors import get_emplacement_by_id

        location = get_emplacement_by_id(shop=shop, emplacement_id=data.location_id)

    purchase = Purchase.objects.create(
        shop=shop,
        reference=_generate_purchase_reference(shop=shop),
        supplier=supplier,
        location=location,
        status=Purchase.Status.DRAFT,
        notes=data.notes.strip(),
        created_by=created_by,
    )

    # Create items
    for item_data in data.items:
        product = _validate_purchase_item(shop=shop, data=item_data)
        _create_purchase_item(
            shop=shop, purchase=purchase, data=item_data, product=product
        )

    _recalculate_total(purchase)

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def update_purchase(
    *, shop: Shop, purchase_id: int, data: PurchaseUpdateIn
) -> Purchase:
    """Update purchase header fields (supplier, location, notes).

    Works for draft and validated purchases. Paid purchases cannot be edited.
    """
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status == Purchase.Status.PAID:
        raise ValidationError("Cannot edit a paid purchase.")

    update_fields = ["updated_at"]

    if data.supplier_id is not None:
        if data.supplier_id == 0:
            purchase.supplier = None
        else:
            purchase.supplier = selectors.get_supplier_by_id(
                shop=shop, supplier_id=data.supplier_id
            )
        update_fields.append("supplier_id")

    if data.location_id is not None:
        if data.location_id == 0:
            purchase.location = None
        else:
            from src.modules.inventory.selectors import get_emplacement_by_id
            purchase.location = get_emplacement_by_id(
                shop=shop, emplacement_id=data.location_id
            )
        update_fields.append("location_id")

    if data.notes is not None:
        purchase.notes = data.notes.strip()
        update_fields.append("notes")

    purchase.save(update_fields=update_fields)
    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def add_item_to_purchase(
    *, shop: Shop, purchase_id: int, data: PurchaseItemIn
) -> Purchase:
    """Add an item to a draft or validated purchase.

    If validated, stock is updated immediately.
    """
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status == Purchase.Status.PAID:
        raise ValidationError("Cannot add items to a paid purchase.")

    product = _validate_purchase_item(shop=shop, data=data)
    item = _create_purchase_item(
        shop=shop, purchase=purchase, data=data, product=product
    )

    # If already validated, immediately update stock
    if purchase.status == Purchase.Status.VALIDATED:
        location_id = purchase.location_id
        if location_id is None:
            from src.modules.inventory.selectors import get_default_emplacement
            default_loc = get_default_emplacement(shop=shop)
            if default_loc is None:
                raise ValidationError(
                    "No destination emplacement set and no default emplacement exists."
                )
            location_id = default_loc.id

        if product.is_serialized:
            bulk_data = SerialUnitBulkIn(
                product_id=product.id,
                serial_numbers=item.serial_numbers,
                location_id=location_id,
                cost_price=item.unit_cost,
            )
            inventory_services.bulk_add_serial_units(shop=shop, data=bulk_data)
        else:
            inventory_services.purchase_stock(
                shop=shop,
                product_id=product.id,
                location_id=location_id,
                quantity=item.quantity,
                reference=purchase.reference,
                notes=f"Purchase {purchase.reference} (ajout)",
            )

    _recalculate_total(purchase)

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def remove_item_from_purchase(
    *, shop: Shop, purchase_id: int, item_id: int
) -> Purchase:
    """Remove an item from a draft or validated purchase.

    If validated, stock adjustments are reversed.
    """
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status == Purchase.Status.PAID:
        raise ValidationError("Cannot remove items from a paid purchase.")

    try:
        item = PurchaseItem.objects.get(
            shop=shop, purchase=purchase, id=item_id
        )
    except PurchaseItem.DoesNotExist:
        raise ValidationError("Purchase item not found.")

    # If validated, reverse stock
    if purchase.status == Purchase.Status.VALIDATED:
        product = item.product
        location_id = purchase.location_id
        if location_id is None:
            from src.modules.inventory.selectors import get_default_emplacement
            default_loc = get_default_emplacement(shop=shop)
            if default_loc:
                location_id = default_loc.id

        if product.is_serialized:
            # Set serial units back to returned/removed
            from src.modules.inventory.models import SerialUnit, StockMovement
            for sn in item.serial_numbers:
                try:
                    unit = SerialUnit.objects.get(shop=shop, serial_number=sn)
                    if unit.status != SerialUnit.Status.IN_STOCK:
                        raise ValidationError(
                            f"Le numéro de série '{sn}' n'est plus en stock "
                            f"(statut: {unit.status}). Impossible de le retirer."
                        )
                    unit.delete()
                    # Record reverse movement
                    StockMovement.objects.create(
                        shop=shop,
                        product=product,
                        movement_type=StockMovement.MovementType.ADJUSTMENT,
                        quantity=-1,
                        from_location_id=location_id,
                        reference=purchase.reference,
                        notes=f"Retrait article achat {purchase.reference}",
                    )
                except SerialUnit.DoesNotExist:
                    pass  # already removed
        else:
            # Decrease standard stock
            if location_id:
                from src.modules.inventory.models import Stock, StockMovement
                try:
                    stock = Stock.objects.get(
                        shop=shop, product=product, location_id=location_id
                    )
                    stock.quantity = max(0, stock.quantity - item.quantity)
                    stock.save()
                except Stock.DoesNotExist:
                    pass

                StockMovement.objects.create(
                    shop=shop,
                    product=product,
                    movement_type=StockMovement.MovementType.ADJUSTMENT,
                    quantity=-item.quantity,
                    from_location_id=location_id,
                    reference=purchase.reference,
                    notes=f"Retrait article achat {purchase.reference}",
                )

    item.delete()

    _recalculate_total(purchase)

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def update_purchase_item(
    *, shop: Shop, purchase_id: int, item_id: int, data: PurchaseItemUpdateIn
) -> Purchase:
    """Update an existing purchase item (quantity, unit_cost, serial_numbers).

    Works for draft and validated purchases. If validated, stock is adjusted.
    For serialized products only serial_numbers and unit_cost can be changed.
    """
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status == Purchase.Status.PAID:
        raise ValidationError("Cannot edit items on a paid purchase.")

    try:
        item = PurchaseItem.objects.select_related("product").get(
            shop=shop, purchase=purchase, id=item_id
        )
    except PurchaseItem.DoesNotExist:
        raise ValidationError("Purchase item not found.")

    product = item.product
    is_validated = purchase.status == Purchase.Status.VALIDATED

    # Resolve location for stock ops
    location_id = purchase.location_id
    if is_validated and location_id is None:
        from src.modules.inventory.selectors import get_default_emplacement
        default_loc = get_default_emplacement(shop=shop)
        if default_loc:
            location_id = default_loc.id

    old_quantity = item.quantity
    old_unit_cost = item.unit_cost
    old_serial_numbers = list(item.serial_numbers)

    # ── Handle serialized products ──────────────────────────────────
    if product.is_serialized:
        new_serials = data.serial_numbers
        new_unit_cost = data.unit_cost if data.unit_cost is not None else old_unit_cost

        if new_serials is not None:
            if not new_serials:
                raise ValidationError("Serialized products require at least one serial number.")

            if is_validated:
                # Remove old serial units no longer present
                removed = set(old_serial_numbers) - set(new_serials)
                added = set(new_serials) - set(old_serial_numbers)

                from src.modules.inventory.models import SerialUnit, StockMovement

                for sn in removed:
                    try:
                        unit = SerialUnit.objects.get(shop=shop, serial_number=sn)
                        if unit.status != SerialUnit.Status.IN_STOCK:
                            raise ValidationError(
                                f"Le numéro de série '{sn}' n'est plus en stock "
                                f"(statut: {unit.status}). Impossible de le retirer."
                            )
                        unit.delete()
                        StockMovement.objects.create(
                            shop=shop,
                            product=product,
                            movement_type=StockMovement.MovementType.ADJUSTMENT,
                            quantity=-1,
                            from_location_id=location_id,
                            reference=purchase.reference,
                            notes=f"Modification article achat {purchase.reference}",
                        )
                    except SerialUnit.DoesNotExist:
                        pass

                # Add new serial units
                if added:
                    bulk_data = SerialUnitBulkIn(
                        product_id=product.id,
                        serial_numbers=list(added),
                        location_id=location_id,
                        cost_price=new_unit_cost,
                    )
                    inventory_services.bulk_add_serial_units(shop=shop, data=bulk_data)

            item.serial_numbers = new_serials
            item.quantity = len(new_serials)
        else:
            # serial_numbers not changed, keep existing
            pass

        item.unit_cost = new_unit_cost

    # ── Handle standard products ────────────────────────────────────
    else:
        new_quantity = data.quantity if data.quantity is not None else old_quantity
        new_unit_cost = data.unit_cost if data.unit_cost is not None else old_unit_cost

        if new_quantity <= 0:
            raise ValidationError("Quantity must be positive.")

        if is_validated and new_quantity != old_quantity and location_id:
            diff = new_quantity - old_quantity
            from src.modules.inventory.models import Stock, StockMovement

            if diff > 0:
                # Add more stock
                inventory_services.purchase_stock(
                    shop=shop,
                    product_id=product.id,
                    location_id=location_id,
                    quantity=diff,
                    reference=purchase.reference,
                    notes=f"Modification article achat {purchase.reference} (+{diff})",
                )
            elif diff < 0:
                # Reduce stock
                try:
                    stock = Stock.objects.get(
                        shop=shop, product=product, location_id=location_id
                    )
                    stock.quantity = max(0, stock.quantity + diff)
                    stock.save()
                except Stock.DoesNotExist:
                    pass

                StockMovement.objects.create(
                    shop=shop,
                    product=product,
                    movement_type=StockMovement.MovementType.ADJUSTMENT,
                    quantity=diff,
                    from_location_id=location_id,
                    reference=purchase.reference,
                    notes=f"Modification article achat {purchase.reference} ({diff})",
                )

        item.quantity = new_quantity
        item.unit_cost = new_unit_cost

    item.total_cost = item.unit_cost * item.quantity
    item.save()

    _recalculate_total(purchase)

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def validate_purchase(*, shop: Shop, purchase_id: int) -> Purchase:
    """
    Mark a draft purchase as validated — articles enter stock.

    For each item:
    * **Standard product** → call ``inventory_services.purchase_stock()``
      to increase quantity-based stock.
    * **Serialized product** → call ``inventory_services.bulk_add_serial_units()``
      to create individual serial units.

    All inventory movements are recorded automatically by the inventory module.
    """
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status != Purchase.Status.DRAFT:
        raise ValidationError("Only draft purchases can be validated.")

    if not purchase.items.exists():
        raise ValidationError("Cannot validate a purchase with no items.")

    location_id = purchase.location_id
    if location_id is None:
        # Fall back to the shop's default emplacement
        from src.modules.inventory.selectors import get_default_emplacement

        default_loc = get_default_emplacement(shop=shop)
        if default_loc is None:
            raise ValidationError(
                "No destination emplacement set and no default emplacement exists. "
                "Set an emplacement on the purchase or create a default emplacement."
            )
        location_id = default_loc.id

    for item in purchase.items.select_related("product").all():
        product = item.product

        if product.is_serialized:
            # Create serial units from the IMEI list
            bulk_data = SerialUnitBulkIn(
                product_id=product.id,
                serial_numbers=item.serial_numbers,
                location_id=location_id,
                cost_price=item.unit_cost,
            )
            inventory_services.bulk_add_serial_units(shop=shop, data=bulk_data)
        else:
            # Increase quantity-based stock
            inventory_services.purchase_stock(
                shop=shop,
                product_id=product.id,
                location_id=location_id,
                quantity=item.quantity,
                reference=purchase.reference,
                notes=f"Purchase {purchase.reference}",
            )

    purchase.status = Purchase.Status.VALIDATED
    purchase.validated_at = timezone.now()
    purchase.save(update_fields=["status", "validated_at", "updated_at"])

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def pay_purchase(*, shop: Shop, purchase_id: int, payment_method: str = "cash",
                 cheque_number: str = "", cheque_due_date=None) -> Purchase:
    """Mark a validated purchase as paid."""
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status != Purchase.Status.VALIDATED:
        raise ValidationError("Only validated purchases can be marked as paid.")

    purchase.status = Purchase.Status.PAID
    purchase.paid_at = timezone.now()
    purchase.payment_method = payment_method
    purchase.cheque_number = cheque_number if payment_method == "cheque" else ""
    purchase.cheque_due_date = cheque_due_date if payment_method == "cheque" else None
    purchase.save(update_fields=[
        "status", "paid_at", "payment_method",
        "cheque_number", "cheque_due_date", "updated_at",
    ])

    # ---- Comptabilité integration (simplified workflow) ----
    if shop.comptabilite_enabled and purchase.total_cost > 0:
        try:
            from src.modules.comptabilite.services import (
                generate_ecriture_achat,
                generate_ecriture_paiement_fournisseur,
            )
            supplier_id = purchase.supplier_id
            supplier_name = purchase.supplier.name if purchase.supplier else "Fournisseur divers"
            # Simplified purchases have total_cost only (no HT/TVA breakdown)
            generate_ecriture_achat(
                shop=shop,
                purchase_id=purchase.id,
                total_ht=purchase.total_cost,
                tva_amount=Decimal("0"),
                total_ttc=purchase.total_cost,
                numero_piece=purchase.reference,
                supplier_id=supplier_id,
                supplier_name=supplier_name,
                date_ecriture=purchase.paid_at.date() if purchase.paid_at else None,
            )
            generate_ecriture_paiement_fournisseur(
                shop=shop,
                purchase_id=purchase.id,
                amount=purchase.total_cost,
                payment_method=payment_method,
                supplier_id=supplier_id,
                supplier_name=supplier_name,
                date_ecriture=purchase.paid_at.date() if purchase.paid_at else None,
            )
        except Exception:
            import logging
            logging.getLogger(__name__).exception(
                "Failed to generate accounting entries for purchase %s", purchase.reference
            )

    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase.id)


@transaction.atomic
def delete_purchase(*, shop: Shop, purchase_id: int) -> None:
    """Delete a draft purchase and all its items."""
    purchase = selectors.get_purchase_by_id(
        shop=shop, purchase_id=purchase_id
    )

    if purchase.status != Purchase.Status.DRAFT:
        raise ValidationError("Only draft purchases can be deleted.")

    purchase.delete()


# ===========================================================================
# Classic Workflow — Purchase Order (Bon de Commande)
# ===========================================================================

def _generate_po_reference(*, shop: Shop) -> str:
    last = (
        PurchaseOrder.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("reference", flat=True)
        .first()
    )
    if last and last.startswith("BC-"):
        try:
            seq = int(last.split("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"BC-{seq:05d}"


def _recalculate_po_total(order: PurchaseOrder) -> None:
    from django.db.models import Sum

    total = (
        PurchaseOrderItem.objects.filter(order=order)
        .aggregate(total=Sum("total_cost"))["total"]
        or Decimal("0")
    )
    order.total_cost = total
    order.save(update_fields=["total_cost", "updated_at"])


@transaction.atomic
def create_purchase_order(
    *, shop: Shop, data: PurchaseOrderIn, created_by: User
) -> PurchaseOrder:
    if not data.items:
        raise ValidationError("A purchase order must have at least one item.")

    supplier = None
    if data.supplier_id is not None:
        supplier = selectors.get_supplier_by_id(
            shop=shop, supplier_id=data.supplier_id
        )

    order = PurchaseOrder.objects.create(
        shop=shop,
        reference=_generate_po_reference(shop=shop),
        supplier=supplier,
        status=PurchaseOrder.Status.DRAFT,
        notes=data.notes.strip(),
        created_by=created_by,
    )

    for item_data in data.items:
        from src.modules.catalog.selectors import get_product_by_id

        product = get_product_by_id(shop=shop, product_id=item_data.product_id)
        if item_data.unit_cost < 0:
            raise ValidationError("Unit cost must be non-negative.")
        if item_data.quantity <= 0:
            raise ValidationError("Quantity must be positive.")

        total_cost = item_data.unit_cost * item_data.quantity
        PurchaseOrderItem.objects.create(
            shop=shop,
            order=order,
            product=product,
            quantity=item_data.quantity,
            unit_cost=item_data.unit_cost,
            total_cost=total_cost,
        )

    _recalculate_po_total(order)
    return selectors.get_purchase_order_by_id(shop=shop, order_id=order.id)


@transaction.atomic
def update_purchase_order(
    *, shop: Shop, order_id: int, data: PurchaseOrderUpdateIn
) -> PurchaseOrder:
    order = selectors.get_purchase_order_by_id(shop=shop, order_id=order_id)

    if order.status != PurchaseOrder.Status.DRAFT:
        raise ValidationError("Only draft purchase orders can be edited.")

    if data.supplier_id is not None:
        order.supplier = selectors.get_supplier_by_id(
            shop=shop, supplier_id=data.supplier_id
        )
    if data.notes is not None:
        order.notes = data.notes.strip()

    order.save()
    return selectors.get_purchase_order_by_id(shop=shop, order_id=order.id)


@transaction.atomic
def send_purchase_order(*, shop: Shop, order_id: int) -> PurchaseOrder:
    order = selectors.get_purchase_order_by_id(shop=shop, order_id=order_id)

    if order.status != PurchaseOrder.Status.DRAFT:
        raise ValidationError("Only draft purchase orders can be sent.")

    order.status = PurchaseOrder.Status.SENT
    order.sent_at = timezone.now()
    order.save(update_fields=["status", "sent_at", "updated_at"])

    return selectors.get_purchase_order_by_id(shop=shop, order_id=order.id)


@transaction.atomic
def delete_purchase_order(*, shop: Shop, order_id: int) -> None:
    order = selectors.get_purchase_order_by_id(shop=shop, order_id=order_id)

    if order.status != PurchaseOrder.Status.DRAFT:
        raise ValidationError("Only draft purchase orders can be deleted.")

    order.delete()


# ===========================================================================
# Classic Workflow — Goods Receipt (Bon de Réception)
# ===========================================================================

def _generate_gr_reference(*, shop: Shop) -> str:
    last = (
        GoodsReceipt.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("reference", flat=True)
        .first()
    )
    if last and last.startswith("BR-"):
        try:
            seq = int(last.split("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"BR-{seq:05d}"


@transaction.atomic
def create_goods_receipt(
    *, shop: Shop, data: GoodsReceiptIn, created_by: User
) -> GoodsReceipt:
    order = selectors.get_purchase_order_by_id(
        shop=shop, order_id=data.purchase_order_id
    )

    if order.status not in (
        PurchaseOrder.Status.SENT,
        PurchaseOrder.Status.PARTIALLY_RECEIVED,
    ):
        raise ValidationError(
            "Goods receipts can only be created for sent or "
            "partially received purchase orders."
        )

    if not data.items:
        raise ValidationError("A goods receipt must have at least one item.")

    location = None
    if data.location_id is not None:
        from src.modules.inventory.selectors import get_emplacement_by_id

        location = get_emplacement_by_id(shop=shop, emplacement_id=data.location_id)

    receipt = GoodsReceipt.objects.create(
        shop=shop,
        reference=_generate_gr_reference(shop=shop),
        purchase_order=order,
        location=location,
        status=GoodsReceipt.Status.DRAFT,
        notes=data.notes.strip(),
        supplier_bl_number=data.supplier_bl_number.strip(),
        created_by=created_by,
    )

    for item_data in data.items:
        from src.modules.catalog.selectors import get_product_by_id

        po_item = PurchaseOrderItem.objects.filter(
            shop=shop, id=item_data.po_item_id, order=order
        ).first()
        if po_item is None:
            raise ValidationError(
                f"PO item #{item_data.po_item_id} not found on this purchase order."
            )

        product = get_product_by_id(shop=shop, product_id=item_data.product_id)

        # Check we don't receive more than ordered
        remaining = po_item.quantity - po_item.received_qty
        qty = (
            len(item_data.serial_numbers)
            if product.is_serialized and item_data.serial_numbers
            else item_data.quantity
        )
        if qty > remaining:
            raise ValidationError(
                f"Cannot receive {qty} of '{product.name}' — "
                f"only {remaining} remaining on PO line."
            )

        GoodsReceiptItem.objects.create(
            shop=shop,
            receipt=receipt,
            po_item=po_item,
            product=product,
            quantity=qty,
            serial_numbers=item_data.serial_numbers if product.is_serialized else [],
        )

    return selectors.get_goods_receipt_by_id(shop=shop, receipt_id=receipt.id)


@transaction.atomic
def validate_goods_receipt(*, shop: Shop, receipt_id: int) -> GoodsReceipt:
    """Validate a goods receipt: enter stock + update PO received qtys."""
    receipt = selectors.get_goods_receipt_by_id(shop=shop, receipt_id=receipt_id)

    if receipt.status != GoodsReceipt.Status.DRAFT:
        raise ValidationError("Only draft goods receipts can be validated.")

    if not receipt.location:
        raise ValidationError("A location must be set before validating.")

    if not receipt.supplier_bl_number.strip():
        raise ValidationError(
            "Le N° BL fournisseur est obligatoire pour valider un bon de réception."
        )

    # Enter stock for each line
    for gr_item in receipt.items.select_related("product", "po_item").all():
        product = gr_item.product

        if product.is_serialized and gr_item.serial_numbers:
            # Create serial units
            inventory_services.bulk_add_serial_units(
                shop=shop,
                data=SerialUnitBulkIn(
                    product_id=product.id,
                    location_id=receipt.location.id,
                    serial_numbers=gr_item.serial_numbers,
                ),
            )
        else:
            # Add standard stock
            inventory_services.purchase_stock(
                shop=shop,
                product_id=product.id,
                location_id=receipt.location.id,
                quantity=gr_item.quantity,
                reference=receipt.reference,
                notes=f"Réception {receipt.reference}",
            )

        # Update PO item received_qty
        po_item = gr_item.po_item
        po_item.received_qty += gr_item.quantity
        po_item.save(update_fields=["received_qty"])

    # Mark receipt validated
    receipt.status = GoodsReceipt.Status.VALIDATED
    receipt.validated_at = timezone.now()
    receipt.save(update_fields=["status", "validated_at", "updated_at"])

    # Update PO status based on all items
    order = receipt.purchase_order
    all_items = order.items.all()
    all_received = all(i.received_qty >= i.quantity for i in all_items)
    any_received = any(i.received_qty > 0 for i in all_items)

    if all_received:
        order.status = PurchaseOrder.Status.FULLY_RECEIVED
    elif any_received:
        order.status = PurchaseOrder.Status.PARTIALLY_RECEIVED
    order.save(update_fields=["status", "updated_at"])

    return selectors.get_goods_receipt_by_id(shop=shop, receipt_id=receipt.id)


@transaction.atomic
def delete_goods_receipt(*, shop: Shop, receipt_id: int) -> None:
    receipt = selectors.get_goods_receipt_by_id(shop=shop, receipt_id=receipt_id)

    if receipt.status != GoodsReceipt.Status.DRAFT:
        raise ValidationError("Only draft goods receipts can be deleted.")

    receipt.delete()


# ===========================================================================
# Classic Workflow — Purchase Invoice (Facture Fournisseur)
# ===========================================================================

def _generate_inv_reference(*, shop: Shop) -> str:
    last = (
        PurchaseInvoice.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("reference", flat=True)
        .first()
    )
    if last and last.startswith("FA-"):
        try:
            seq = int(last.split("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"FA-{seq:05d}"


@transaction.atomic
def create_purchase_invoice(
    *, shop: Shop, data: PurchaseInvoiceIn, created_by: User
) -> PurchaseInvoice:
    """
    Create an invoice from one or more *validated* goods receipts.

    The supplier is determined from the receipts' purchase order.
    Items carry the final real price (which may differ from PO estimates).
    """
    if not data.goods_receipt_ids:
        raise ValidationError("At least one goods receipt is required.")

    if not data.items:
        raise ValidationError("An invoice must have at least one item.")

    # Validate all referenced goods receipts
    receipts: list[GoodsReceipt] = []
    supplier = None
    for gr_id in data.goods_receipt_ids:
        gr = selectors.get_goods_receipt_by_id(shop=shop, receipt_id=gr_id)
        if gr.status != GoodsReceipt.Status.VALIDATED:
            raise ValidationError(
                f"Goods receipt {gr.reference} is not validated."
            )
        # Ensure all receipts belong to the same supplier
        gr_supplier = gr.purchase_order.supplier
        if supplier is None:
            supplier = gr_supplier
        elif gr_supplier and supplier and gr_supplier.id != supplier.id:
            raise ValidationError(
                "All goods receipts must belong to the same supplier."
            )
        receipts.append(gr)

    invoice = PurchaseInvoice.objects.create(
        shop=shop,
        reference=_generate_inv_reference(shop=shop),
        supplier=supplier,
        supplier_invoice_number=data.supplier_invoice_number.strip(),
        status=PurchaseInvoice.Status.DRAFT,
        notes=data.notes.strip(),
        timbre_fiscal=data.timbre_fiscal,
        created_by=created_by,
    )
    # Link goods receipts via M2M
    invoice.goods_receipts.set(receipts)

    total_ht = Decimal("0")
    total_tva = Decimal("0")
    for item_data in data.items:
        from src.modules.catalog.selectors import get_product_by_id

        product = get_product_by_id(shop=shop, product_id=item_data.product_id)
        if item_data.unit_cost < 0:
            raise ValidationError("Unit cost must be non-negative.")

        # Optionally link to a GoodsReceiptItem for lineage
        gr_item = None
        if item_data.gr_item_id is not None:
            try:
                gr_item = GoodsReceiptItem.objects.get(
                    shop=shop, id=item_data.gr_item_id,
                )
            except GoodsReceiptItem.DoesNotExist:
                raise ValidationError(
                    f"Goods receipt item #{item_data.gr_item_id} not found."
                )

        item_total = item_data.unit_cost * item_data.quantity

        # Resolve TVA rate: explicit > product.purchase_tax > 0
        if item_data.tva_rate is not None:
            item_tva_rate = item_data.tva_rate
        elif product.purchase_tax:
            item_tva_rate = product.purchase_tax.rate
        else:
            item_tva_rate = Decimal("0")

        item_tva_amount = (item_total * item_tva_rate / Decimal("100")).quantize(Decimal("0.001"))

        PurchaseInvoiceItem.objects.create(
            shop=shop,
            invoice=invoice,
            gr_item=gr_item,
            product=product,
            quantity=item_data.quantity,
            unit_cost=item_data.unit_cost,
            total_cost=item_total,
            tva_rate=item_tva_rate,
            tva_amount=item_tva_amount,
        )
        total_ht += item_total
        total_tva += item_tva_amount

    # Calculate tax breakdown + RS
    tva_amount = total_tva
    total_ttc = total_ht + tva_amount + data.timbre_fiscal
    rs_rate = data.rs_rate
    rs_amount = (total_ht * rs_rate / Decimal("100")).quantize(Decimal("0.001")) if rs_rate > 0 else Decimal("0")
    net_a_payer = total_ttc - rs_amount

    invoice.total_ht = total_ht
    invoice.tva_amount = tva_amount
    invoice.total_amount = total_ttc
    invoice.rs_rate = rs_rate
    invoice.rs_amount = rs_amount
    invoice.net_a_payer = net_a_payer
    invoice.save(update_fields=[
        "total_ht", "tva_amount", "total_amount",
        "rs_rate", "rs_amount", "net_a_payer", "updated_at",
    ])

    return selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice.id)


@transaction.atomic
def confirm_purchase_invoice(*, shop: Shop, invoice_id: int) -> PurchaseInvoice:
    """
    Confirm an invoice → supplier debt increases.
    Creates a DEBIT ledger entry.
    """
    invoice = selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice_id)

    if invoice.status != PurchaseInvoice.Status.DRAFT:
        raise ValidationError("Only draft invoices can be confirmed.")

    if not invoice.supplier_invoice_number.strip():
        raise ValidationError(
            "Le N° de facture fournisseur est obligatoire pour confirmer une facture. "
            "Saisissez la référence figurant sur le document du fournisseur."
        )

    invoice.status = PurchaseInvoice.Status.CONFIRMED
    invoice.confirmed_at = timezone.now()
    invoice.save(update_fields=["status", "confirmed_at", "updated_at"])

    # Create DEBIT ledger entry — we owe the supplier
    if invoice.supplier:
        SupplierLedgerEntry.objects.create(
            shop=shop,
            supplier=invoice.supplier,
            invoice=invoice,
            entry_type=SupplierLedgerEntry.EntryType.DEBIT,
            amount=invoice.net_a_payer,
            description=f"Facture {invoice.reference} confirmée",
        )

    # ---- Comptabilité integration: generate achat entry in ACH journal ----
    if shop.comptabilite_enabled:
        try:
            from src.modules.comptabilite.services import generate_ecriture_achat

            # Build per-rate TVA breakdown from invoice items
            tva_by_rate: dict[Decimal, dict] = {}
            for item in invoice.items.select_related("product__purchase_tax__compte").all():
                rate = item.tva_rate
                if rate not in tva_by_rate:
                    # Use the product's purchase_tax compte if available
                    compte_id = None
                    if item.product.purchase_tax and item.product.purchase_tax.compte_id:
                        compte_id = item.product.purchase_tax.compte_id
                    tva_by_rate[rate] = {"rate": rate, "amount": Decimal("0"), "compte_id": compte_id}
                tva_by_rate[rate]["amount"] += item.tva_amount

            tva_details = sorted(tva_by_rate.values(), key=lambda d: d["rate"], reverse=True)

            generate_ecriture_achat(
                shop=shop,
                purchase_id=invoice.id,
                total_ht=invoice.total_ht,
                tva_amount=invoice.tva_amount,
                total_ttc=invoice.total_amount,
                timbre_fiscal=invoice.timbre_fiscal,
                rs_amount=invoice.rs_amount,
                numero_piece=invoice.reference,
                supplier_id=invoice.supplier_id,
                supplier_name=invoice.supplier.name if invoice.supplier else "Fournisseur divers",
                date_ecriture=invoice.confirmed_at.date() if invoice.confirmed_at else None,
                tva_details=tva_details,
            )
        except Exception:
            # Don't block the invoice confirmation if comptabilité fails
            import logging
            logging.getLogger(__name__).exception(
                "Failed to generate accounting entry for invoice %s", invoice.reference
            )

    return selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice.id)


@transaction.atomic
def pay_purchase_invoice(*, shop: Shop, invoice_id: int, data: InvoicePayIn) -> PurchaseInvoice:
    """
    Record a payment against an invoice. Supports partial payments.

    * If amount_paid >= total_amount → status = PAID
    * If amount_paid > 0 but < total_amount → status = PARTIALLY_PAID
    * Creates a CREDIT ledger entry for each payment.
    """
    invoice = selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice_id)

    if invoice.status not in (PurchaseInvoice.Status.CONFIRMED, PurchaseInvoice.Status.PARTIALLY_PAID):
        raise ValidationError("Seules les factures confirmées ou partiellement payées peuvent recevoir un paiement.")

    if data.amount <= 0:
        raise ValidationError("Le montant du paiement doit être positif.")

    remaining = invoice.net_a_payer - invoice.amount_paid
    if data.amount > remaining:
        raise ValidationError(
            f"Le montant ({data.amount} DT) dépasse le reste à payer ({remaining} DT)."
        )

    # Create PurchasePayment record
    from datetime import date as date_type
    PurchasePayment.objects.create(
        shop=shop,
        invoice=invoice,
        amount=data.amount,
        payment_method=data.payment_method,
        cheque_number=data.cheque_number.strip() if data.payment_method == "cheque" else "",
        cheque_due_date=data.cheque_due_date if data.payment_method == "cheque" else None,
        reference=data.reference.strip(),
        payment_date=data.payment_date or date_type.today(),
        notes=data.notes.strip(),
    )

    # Update invoice totals
    new_amount_paid = invoice.amount_paid + data.amount
    invoice.amount_paid = new_amount_paid

    if new_amount_paid >= invoice.net_a_payer:
        invoice.status = PurchaseInvoice.Status.PAID
        invoice.paid_at = timezone.now()
        invoice.payment_method = data.payment_method
        invoice.cheque_number = data.cheque_number.strip() if data.payment_method == "cheque" else ""
        invoice.cheque_due_date = data.cheque_due_date if data.payment_method == "cheque" else None
        invoice.save(update_fields=[
            "amount_paid", "status", "paid_at", "payment_method",
            "cheque_number", "cheque_due_date", "updated_at",
        ])
    else:
        invoice.status = PurchaseInvoice.Status.PARTIALLY_PAID
        invoice.save(update_fields=["amount_paid", "status", "updated_at"])

    # Create CREDIT ledger entry — we paid the supplier
    if invoice.supplier:
        SupplierLedgerEntry.objects.create(
            shop=shop,
            supplier=invoice.supplier,
            invoice=invoice,
            entry_type=SupplierLedgerEntry.EntryType.CREDIT,
            amount=data.amount,
            description=f"Paiement facture {invoice.reference} — {data.amount} DT ({data.payment_method})",
        )

    # ---- Comptabilité integration: generate payment entry in CA/BQ journal ----
    if shop.comptabilite_enabled:
        try:
            from src.modules.comptabilite.services import generate_ecriture_paiement_fournisseur
            generate_ecriture_paiement_fournisseur(
                shop=shop,
                purchase_id=invoice.id,
                amount=data.amount,
                payment_method=data.payment_method,
                supplier_id=invoice.supplier_id,
                supplier_name=invoice.supplier.name if invoice.supplier else "Fournisseur divers",
                date_ecriture=(data.payment_date or timezone.now().date()),
            )
        except Exception:
            import logging
            logging.getLogger(__name__).exception(
                "Failed to generate payment accounting entry for invoice %s", invoice.reference
            )

    return selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice.id)


@transaction.atomic
def delete_purchase_invoice(*, shop: Shop, invoice_id: int) -> None:
    invoice = selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice_id)

    if invoice.status != PurchaseInvoice.Status.DRAFT:
        raise ValidationError("Only draft invoices can be deleted.")

    invoice.delete()


# ===========================================================================
# Avoir Fournisseur (Supplier Credit Note) Services
# ===========================================================================

def _generate_cn_reference(*, shop: Shop) -> str:
    """Generate the next credit note reference (AV-00001, …)."""
    last = (
        SupplierCreditNote.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("reference", flat=True)
        .first()
    )
    if last and last.startswith("AV-"):
        try:
            seq = int(last.split("-", 1)[1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"AV-{seq:05d}"


@transaction.atomic
def create_supplier_credit_note(
    *, shop: Shop, invoice_id: int, data: CreditNoteIn, created_by: User
) -> SupplierCreditNote:
    """
    Create a supplier credit note (avoir) as a *draft* against a confirmed
    or paid purchase invoice.

    Validates:
    * Invoice must be ``confirmed`` or ``paid``.
    * Each requested item must belong to that invoice.
    * Quantity returned must be <= original item quantity.
    * For serialized items, serial_numbers list must equal the requested quantity.
    """
    invoice = selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice_id)

    if invoice.status not in (
        PurchaseInvoice.Status.CONFIRMED,
        PurchaseInvoice.Status.PARTIALLY_PAID,
        PurchaseInvoice.Status.PAID,
    ):
        raise ValidationError(
            "Un avoir ne peut être créé que pour une facture confirmée ou payée."
        )

    if not data.items:
        raise ValidationError("L'avoir doit avoir au moins une ligne.")

    credit_note = SupplierCreditNote.objects.create(
        shop=shop,
        reference=_generate_cn_reference(shop=shop),
        invoice=invoice,
        supplier=invoice.supplier,
        status=SupplierCreditNote.Status.DRAFT,
        notes=data.notes.strip(),
        created_by=created_by,
    )

    total_ht = Decimal("0")
    total_tva = Decimal("0")

    for item_data in data.items:
        # Retrieve the original invoice item
        try:
            inv_item = PurchaseInvoiceItem.objects.select_related("product").get(
                shop=shop,
                invoice=invoice,
                id=item_data.invoice_item_id,
            )
        except PurchaseInvoiceItem.DoesNotExist:
            raise ValidationError(
                f"Ligne de facture #{item_data.invoice_item_id} introuvable sur cette facture."
            )

        product = inv_item.product

        if item_data.quantity <= 0:
            raise ValidationError("La quantité doit être positive.")

        if item_data.quantity > inv_item.quantity:
            raise ValidationError(
                f"Quantité demandée ({item_data.quantity}) supérieure à "
                f"la quantité facturée ({inv_item.quantity}) pour '{product.name}'."
            )

        if product.is_serialized:
            if not item_data.serial_numbers:
                raise ValidationError(
                    f"'{product.name}' est un produit sérialisé — "
                    "veuillez fournir les numéros de série à retourner."
                )
            if len(item_data.serial_numbers) != item_data.quantity:
                raise ValidationError(
                    f"Nombre de numéros de série ({len(item_data.serial_numbers)}) "
                    f"différent de la quantité ({item_data.quantity})."
                )
        else:
            if item_data.serial_numbers:
                raise ValidationError(
                    f"'{product.name}' n'est pas sérialisé — ne fournissez pas de numéros de série."
                )

        item_total = inv_item.unit_cost * item_data.quantity
        item_tva = (item_total * inv_item.tva_rate / Decimal("100")).quantize(
            Decimal("0.001")
        )

        SupplierCreditNoteItem.objects.create(
            shop=shop,
            credit_note=credit_note,
            invoice_item=inv_item,
            product=product,
            quantity=item_data.quantity,
            unit_cost=inv_item.unit_cost,
            total_cost=item_total,
            tva_rate=inv_item.tva_rate,
            tva_amount=item_tva,
            serial_numbers=item_data.serial_numbers if product.is_serialized else [],
        )

        total_ht += item_total
        total_tva += item_tva

    net = total_ht + total_tva
    credit_note.total_ht = total_ht
    credit_note.tva_amount = total_tva
    credit_note.total_amount = net
    credit_note.net_credit = net
    credit_note.save(update_fields=[
        "total_ht", "tva_amount", "total_amount", "net_credit", "updated_at",
    ])

    return selectors.get_credit_note_by_id(shop=shop, credit_note_id=credit_note.id)


@transaction.atomic
def validate_supplier_credit_note(
    *, shop: Shop, credit_note_id: int
) -> SupplierCreditNote:
    """
    Validate a draft credit note.

    Triggers 3 automatic impacts:
    A. **Stock** — removes returned units from inventory.
       - Serialized: deletes each SerialUnit (IMEI) that must be IN_STOCK.
       - Standard: decreases Stock.quantity, logs StockMovement.
    B. **Accounting** — creates a mirror/reverse journal entry in ACH:
       Débit  401 (Fournisseur) | Crédit 607 (Achats) | Crédit 44566 (TVA)
    C. **Ledger** — creates a CREDIT SupplierLedgerEntry for the supplier
       (reduces outstanding debt for lettrage).
    """
    credit_note = selectors.get_credit_note_by_id(
        shop=shop, credit_note_id=credit_note_id
    )

    if credit_note.status != SupplierCreditNote.Status.DRAFT:
        raise ValidationError("Seuls les avoirs en brouillon peuvent être validés.")

    if not credit_note.items.exists():
        raise ValidationError("L'avoir n'a aucune ligne.")

    # --- A. Stock Impact -------------------------------------------------
    from src.modules.inventory.models import SerialUnit, StockMovement, Stock

    for item in credit_note.items.select_related("product").all():
        product = item.product

        if product.is_serialized:
            for sn in item.serial_numbers:
                try:
                    unit = SerialUnit.objects.get(shop=shop, serial_number=sn)
                except SerialUnit.DoesNotExist:
                    raise ValidationError(
                        f"Le numéro de série '{sn}' est introuvable en stock. "
                        "Impossible de valider cet avoir."
                    )
                if unit.status != SerialUnit.Status.IN_STOCK:
                    raise ValidationError(
                        f"Le numéro de série '{sn}' n'est plus en stock "
                        f"(statut: {unit.status}). Impossible de le retourner."
                    )
                location_id = unit.location_id
                unit.delete()
                StockMovement.objects.create(
                    shop=shop,
                    product=product,
                    movement_type=StockMovement.MovementType.ADJUSTMENT,
                    quantity=-1,
                    from_location_id=location_id,
                    reference=credit_note.reference,
                    notes=f"Avoir fournisseur {credit_note.reference} — retour IMEI {sn}",
                )
        else:
            # Find the stock record: look for the most logical location
            # (The item's original receipt location or the first available stock)
            stock_qs = Stock.objects.filter(
                shop=shop, product=product, quantity__gt=0
            ).order_by("-quantity")
            remaining_qty = item.quantity

            for stock_record in stock_qs:
                if remaining_qty <= 0:
                    break
                deduct = min(stock_record.quantity, remaining_qty)
                stock_record.quantity -= deduct
                stock_record.save(update_fields=["quantity"])
                remaining_qty -= deduct

                StockMovement.objects.create(
                    shop=shop,
                    product=product,
                    movement_type=StockMovement.MovementType.ADJUSTMENT,
                    quantity=-deduct,
                    from_location_id=stock_record.location_id,
                    reference=credit_note.reference,
                    notes=f"Avoir fournisseur {credit_note.reference} — retour {product.name}",
                )

            if remaining_qty > 0:
                raise ValidationError(
                    f"Stock insuffisant pour '{product.name}': "
                    f"{item.quantity - remaining_qty} en stock, {item.quantity} demandé."
                )

    # --- B. Accounting Impact --------------------------------------------
    if shop.comptabilite_enabled and credit_note.net_credit > 0:
        try:
            from src.modules.comptabilite.services import (
                generate_ecriture_avoir_fournisseur,
            )
            # Build per-rate TVA breakdown from CN items
            tva_by_rate: dict[Decimal, dict] = {}
            for item in credit_note.items.select_related(
                "product__purchase_tax__compte"
            ).all():
                rate = item.tva_rate
                if rate not in tva_by_rate:
                    compte_id = None
                    if (
                        item.product.purchase_tax
                        and item.product.purchase_tax.compte_id
                    ):
                        compte_id = item.product.purchase_tax.compte_id
                    tva_by_rate[rate] = {
                        "rate": rate,
                        "amount": Decimal("0"),
                        "compte_id": compte_id,
                    }
                tva_by_rate[rate]["amount"] += item.tva_amount

            tva_details = sorted(
                tva_by_rate.values(), key=lambda d: d["rate"], reverse=True
            )

            generate_ecriture_avoir_fournisseur(
                shop=shop,
                credit_note_id=credit_note.id,
                total_ht=credit_note.total_ht,
                tva_amount=credit_note.tva_amount,
                net_credit=credit_note.net_credit,
                supplier_id=credit_note.supplier_id,
                supplier_name=(
                    credit_note.supplier.name
                    if credit_note.supplier
                    else "Fournisseur divers"
                ),
                numero_piece=credit_note.reference,
                date_ecriture=(
                    credit_note.validated_at.date()
                    if credit_note.validated_at
                    else None
                ),
                tva_details=tva_details,
            )
        except Exception:
            import logging
            logging.getLogger(__name__).exception(
                "Failed to generate accounting entry for credit note %s",
                credit_note.reference,
            )

    # --- C. Supplier Ledger Impact ---------------------------------------
    if credit_note.supplier:
        SupplierLedgerEntry.objects.create(
            shop=shop,
            supplier=credit_note.supplier,
            invoice=credit_note.invoice,
            entry_type=SupplierLedgerEntry.EntryType.CREDIT,
            amount=credit_note.net_credit,
            description=(
                f"Avoir {credit_note.reference} — retour sur facture {credit_note.invoice.reference}"
            ),
        )

    # Mark as validated
    credit_note.status = SupplierCreditNote.Status.VALIDATED
    credit_note.validated_at = timezone.now()
    credit_note.save(update_fields=["status", "validated_at", "updated_at"])

    return selectors.get_credit_note_by_id(
        shop=shop, credit_note_id=credit_note.id
    )


@transaction.atomic
def delete_supplier_credit_note(*, shop: Shop, credit_note_id: int) -> None:
    """Delete a draft credit note. Validated credit notes cannot be deleted."""
    credit_note = selectors.get_credit_note_by_id(
        shop=shop, credit_note_id=credit_note_id
    )
    if credit_note.status != SupplierCreditNote.Status.DRAFT:
        raise ValidationError(
            "Seuls les avoirs en brouillon peuvent être supprimés."
        )
    credit_note.delete()
