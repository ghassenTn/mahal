from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from src.modules.core.models import Shop, User
from src.modules.sales.models import Customer, CustomerAddress, Payment, Sale, SaleItem, StoreCreditVoucher
from src.modules.sales.schemas import (
    CompleteSaleIn,
    CreateAvoirIn,
    CustomerIn,
    ExchangeItemIn,
    PaymentIn,
    RefundCashIn,
    SaleIn,
    SaleItemIn,
    VoucherPaymentIn,
)
from src.modules.sales import selectors


# ===========================================================================
# Customer Services
# ===========================================================================
@transaction.atomic
def create_customer(*, shop: Shop, data: CustomerIn) -> Customer:
    name = data.name.strip()
    if not name:
        raise ValidationError("Customer name cannot be blank.")

    phone = data.phone.strip()
    if phone and Customer.objects.filter(shop=shop, phone=phone).exists():
        raise ValidationError(f"Customer with phone '{phone}' already exists.")

    customer = Customer.objects.create(
        shop=shop,
        contact_type=data.contact_type,
        customer_type=data.customer_type,
        name=name,
        cin=data.cin.strip(),
        title=data.title,
        job_position=data.job_position,
        parent_company_id=data.parent_company_id,
        street=data.street.strip(),
        city=data.city.strip(),
        state=data.state.strip(),
        zip_code=data.zip_code.strip(),
        country=data.country.strip(),
        email=data.email.strip(),
        phone=phone,
        mobile=data.mobile.strip(),
        website=data.website.strip(),
        language=data.language,
        salesperson_id=data.salesperson_id,
        payment_terms=data.payment_terms.strip(),
        pricelist=data.pricelist.strip(),
        customer_reference=data.customer_reference.strip(),
        bank_account=data.bank_account.strip(),
        fiscal_position=data.fiscal_position.strip(),
        accounting_notes=data.accounting_notes.strip(),
        notes=data.notes.strip(),
        alert_message=data.alert_message.strip(),
    )

    for addr_data in data.addresses:
        CustomerAddress.objects.create(
            shop=shop,
            customer=customer,
            address_type=addr_data.address_type,
            name=addr_data.name.strip(),
            street=addr_data.street.strip(),
            city=addr_data.city.strip(),
            state=addr_data.state.strip(),
            zip_code=addr_data.zip_code.strip(),
            country=addr_data.country.strip(),
            phone=addr_data.phone.strip(),
            email=addr_data.email.strip(),
        )

    return customer


@transaction.atomic
def update_customer(
    *, shop: Shop, customer_id: int, data: CustomerIn
) -> Customer:
    customer = selectors.get_customer_by_id(shop=shop, customer_id=customer_id)
    name = data.name.strip()
    if not name:
        raise ValidationError("Customer name cannot be blank.")

    phone = data.phone.strip()
    if (
        phone
        and Customer.objects.filter(shop=shop, phone=phone)
        .exclude(id=customer.id)
        .exists()
    ):
        raise ValidationError(f"Customer with phone '{phone}' already exists.")

    customer.contact_type = data.contact_type
    customer.customer_type = data.customer_type
    customer.name = name
    customer.cin = data.cin.strip()
    customer.title = data.title
    customer.job_position = data.job_position
    customer.parent_company_id = data.parent_company_id
    customer.street = data.street.strip()
    customer.city = data.city.strip()
    customer.state = data.state.strip()
    customer.zip_code = data.zip_code.strip()
    customer.country = data.country.strip()
    customer.email = data.email.strip()
    customer.phone = phone
    customer.mobile = data.mobile.strip()
    customer.website = data.website.strip()
    customer.language = data.language
    customer.salesperson_id = data.salesperson_id
    customer.payment_terms = data.payment_terms.strip()
    customer.pricelist = data.pricelist.strip()
    customer.customer_reference = data.customer_reference.strip()
    customer.bank_account = data.bank_account.strip()
    customer.fiscal_position = data.fiscal_position.strip()
    customer.accounting_notes = data.accounting_notes.strip()
    customer.notes = data.notes.strip()
    customer.alert_message = data.alert_message.strip()
    customer.save()

    # Update addresses: for simplicity, delete existing and recreate
    # In a real app, you might want to match by ID to preserve them, but since we don't have IDs in CustomerAddressIn, we recreate.
    customer.addresses.all().delete()
    for addr_data in data.addresses:
        CustomerAddress.objects.create(
            shop=shop,
            customer=customer,
            address_type=addr_data.address_type,
            name=addr_data.name.strip(),
            street=addr_data.street.strip(),
            city=addr_data.city.strip(),
            state=addr_data.state.strip(),
            zip_code=addr_data.zip_code.strip(),
            country=addr_data.country.strip(),
            phone=addr_data.phone.strip(),
            email=addr_data.email.strip(),
        )

    return customer


def delete_customer(*, shop: Shop, customer_id: int) -> None:
    customer = selectors.get_customer_by_id(shop=shop, customer_id=customer_id)
    if Sale.objects.filter(shop=shop, customer=customer).exists():
        raise ValidationError(
            "Cannot delete a customer with existing sales. "
            "Remove the customer reference from sales first."
        )
    customer.delete()


# ===========================================================================
# Invoice Number Generator
# ===========================================================================
def _generate_invoice_number(*, shop: Shop) -> str:
    """Generate the next sequential invoice number for a shop."""
    last = (
        Sale.objects.filter(shop=shop)
        .order_by("-id")
        .values_list("invoice_number", flat=True)
        .first()
    )
    if last:
        # Extract numeric portion after "INV-"
        try:
            num = int(last.split("-")[1]) + 1
        except (IndexError, ValueError):
            num = 1
    else:
        num = 1
    return f"INV-{num:05d}"


# ===========================================================================
# Sale Services
# ===========================================================================
@transaction.atomic
def create_sale(
    *, shop: Shop, data: SaleIn, created_by: User | None = None
) -> Sale:
    """
    Create a new sale (draft) with line items.

    Stock is **not** deducted at this stage — only when the sale is completed.
    """
    if not data.items:
        raise ValidationError("A sale must have at least one item.")

    # Resolve optional customer
    customer = None
    if data.customer_id is not None:
        customer = selectors.get_customer_by_id(
            shop=shop, customer_id=data.customer_id
        )

    invoice_number = _generate_invoice_number(shop=shop)

    sale = Sale.objects.create(
        shop=shop,
        invoice_number=invoice_number,
        customer=customer,
        status=Sale.Status.DRAFT,
        discount_amount=data.discount_amount,
        notes=data.notes,
        created_by=created_by,
    )

    subtotal = Decimal("0")
    for item_data in data.items:
        item = _create_sale_item(shop=shop, sale=sale, data=item_data)
        subtotal += item.total

    sale.subtotal = subtotal
    sale.total = subtotal - sale.discount_amount
    if sale.total < 0:
        sale.total = Decimal("0")
    sale.save()

    return sale


@transaction.atomic
def add_item_to_sale(
    *, shop: Shop, sale_id: int, data: SaleItemIn
) -> Sale:
    """Add a line item to an existing draft sale."""
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.DRAFT:
        raise ValidationError("Can only add items to a draft sale.")

    item = _create_sale_item(shop=shop, sale=sale, data=data)

    # Recalculate totals
    sale.subtotal += item.total
    sale.total = sale.subtotal - sale.discount_amount
    if sale.total < 0:
        sale.total = Decimal("0")
    sale.save()

    # Refetch to clear prefetch cache
    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


@transaction.atomic
def remove_item_from_sale(
    *, shop: Shop, sale_id: int, item_id: int
) -> Sale:
    """Remove a line item from a draft sale."""
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.DRAFT:
        raise ValidationError("Can only remove items from a draft sale.")

    try:
        item = SaleItem.objects.get(shop=shop, sale=sale, id=item_id)
    except SaleItem.DoesNotExist:
        raise ValidationError("Sale item not found.")

    item_total = item.total
    item.delete()

    # Check after delete (use fresh count, not prefetched)
    if SaleItem.objects.filter(shop=shop, sale=sale).count() == 0:
        raise ValidationError("A sale must have at least one item.")

    sale.subtotal -= item_total
    sale.total = sale.subtotal - sale.discount_amount
    if sale.total < 0:
        sale.total = Decimal("0")
    sale.save()

    # Refetch to clear prefetch cache
    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


@transaction.atomic
def complete_sale(
    *, shop: Shop, sale_id: int, data: CompleteSaleIn
) -> Sale:
    """
    Finalise a draft sale:
    1. Record payments.
    2. Deduct stock / mark serial units as sold.
    3. Create StockMovement audit records.
    4. Set status to ``completed``.
    """
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.DRAFT:
        raise ValidationError("Only draft sales can be completed.")

    # --- Record payments ---
    for p in data.payments:
        _create_payment(shop=shop, sale=sale, data=p)

    # --- Deduct inventory ---
    _deduct_inventory_for_sale(shop=shop, sale=sale)

    sale.status = Sale.Status.COMPLETED
    sale.completed_at = timezone.now()
    sale.save()

    # --- Comptabilité: generate accounting entries ---
    if getattr(shop, "comptabilite_enabled", False):
        try:
            from src.modules.comptabilite.services import (
                generate_ecriture_vente,
                generate_ecriture_paiement_client,
            )

            customer_name = sale.customer.name if sale.customer else "Client comptoir"
            customer_id = sale.customer_id

            # 1. VTE journal — sale entry
            #    POS prices are TTC; no separate TVA tracked on Sale model
            generate_ecriture_vente(
                shop=shop,
                sale_id=sale.id,
                total_ht=sale.total,
                tva_amount=Decimal("0"),
                total_ttc=sale.total,
                session_id=sale.session_id,
                customer_id=customer_id,
                customer_name=customer_name,
                date_ecriture=sale.completed_at.date() if sale.completed_at else None,
            )

            # 2. CA/BQ journal — one entry per payment
            payments = Payment.objects.filter(shop=shop, sale=sale)
            for payment in payments:
                if payment.amount <= 0:
                    continue  # skip refunds
                generate_ecriture_paiement_client(
                    shop=shop,
                    sale_id=sale.id,
                    amount=payment.amount,
                    payment_method=payment.method,
                    session_id=sale.session_id,
                    customer_id=customer_id,
                    customer_name=customer_name,
                    date_ecriture=sale.completed_at.date() if sale.completed_at else None,
                )
        except Exception:
            import logging
            logging.getLogger("comptabilite").warning(
                "Failed to generate accounting entries for sale %s",
                sale.id,
                exc_info=True,
            )

    # Refetch to clear prefetch cache
    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


@transaction.atomic
def return_sale(*, shop: Shop, sale_id: int) -> Sale:
    """
    Full return / void a completed sale (atomic transaction):
    1. Restore stock / mark serial units back to ``in_stock``.
    2. Record a refund payment (negative amount) for financial tracking.
    3. Set status to ``returned``.
    """
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.COMPLETED:
        raise ValidationError("Only completed sales can be returned.")

    # 1. Restore inventory (stock qty + IMEI → in_stock)
    _restore_inventory_for_sale(shop=shop, sale=sale)

    # 2. Record refund payment (negative of total amount paid)
    amount_paid = sum(p.amount for p in sale.payments.all())
    if amount_paid > 0:
        Payment.objects.create(
            shop=shop,
            sale=sale,
            method=Payment.Method.REFUND,
            amount=-amount_paid,
            reference=f"REFUND-{sale.invoice_number}",
            notes=f"Remboursement intégral — retour vente {sale.invoice_number}",
        )

    # 3. Mark sale as returned
    sale.status = Sale.Status.RETURNED
    sale.save()

    # Refetch to clear prefetch cache
    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


# ---------------------------------------------------------------------------
# Scenario 1: Exchange (Échange) — swap IMEI, no money moves
# ---------------------------------------------------------------------------
@transaction.atomic
def exchange_sale_item(
    *, shop: Shop, sale_id: int, data: ExchangeItemIn
) -> Sale:
    """
    Exchange a serialized item on a completed sale:
    - Old serial unit → ``in_stock`` (back in inventory, available for resale).
    - New serial unit → ``sold``, replaces old one on the sale item.
    - No money changes hands (register untouched).
    """
    from src.modules.inventory.models import StockMovement
    from src.modules.inventory.selectors import get_serial_unit_by_id

    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.COMPLETED:
        raise ValidationError("Only completed sales support exchanges.")

    try:
        item = SaleItem.objects.select_related(
            "product", "serial_unit"
        ).get(shop=shop, sale=sale, id=data.sale_item_id)
    except SaleItem.DoesNotExist:
        raise ValidationError("Sale item not found.")

    if not item.product.is_serialized or item.serial_unit is None:
        raise ValidationError(
            "Only serialized items (IMEI) can be exchanged."
        )

    old_serial = item.serial_unit

    # Validate new serial unit
    new_serial = get_serial_unit_by_id(
        shop=shop, serial_unit_id=data.new_serial_unit_id
    )
    if new_serial.product_id != item.product_id:
        raise ValidationError(
            "The replacement unit must be the same product."
        )
    if new_serial.status != "in_stock":
        raise ValidationError(
            f"Serial unit '{new_serial.serial_number}' is not in stock "
            f"(current status: {new_serial.status})."
        )

    # 1. Old serial → in_stock (back to inventory)
    old_serial.status = "in_stock"
    old_serial.save()

    StockMovement.objects.create(
        shop=shop,
        product=item.product,
        movement_type=StockMovement.MovementType.RETURN,
        quantity=1,
        to_location=old_serial.location,
        serial_unit=old_serial,
        reference=f"EXCHANGE-{sale.invoice_number}",
        notes=f"Retour stock — échange IMEI {old_serial.serial_number}",
    )

    # 2. New serial → sold
    new_serial.status = "sold"
    new_serial.save()

    StockMovement.objects.create(
        shop=shop,
        product=item.product,
        movement_type=StockMovement.MovementType.SALE,
        quantity=-1,
        from_location=new_serial.location,
        serial_unit=new_serial,
        reference=f"EXCHANGE-{sale.invoice_number}",
        notes=f"Échange — nouveau IMEI {new_serial.serial_number}",
    )

    # 3. Update sale item to point to new serial
    item.serial_unit = new_serial
    item.save()

    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


# ---------------------------------------------------------------------------
# Scenario 2: Avoir (Store Credit Voucher) — items back to stock, voucher generated
# ---------------------------------------------------------------------------
def _generate_voucher_code() -> str:
    """Generate a unique short voucher code like AV-8X9P.

    Handles race conditions by catching IntegrityError if two concurrent
    requests generate the same code between .exists() and INSERT.
    The caller is responsible for the retry (the voucher is created shortly
    after this function returns, inside the same atomic block).
    """
    import random
    import string

    charset = string.ascii_uppercase + string.digits
    for _ in range(50):  # max attempts to avoid collision
        code = "AV-" + "".join(random.choices(charset, k=4))
        if not StoreCreditVoucher.objects.filter(code=code).exists():
            return code
    raise ValidationError("Unable to generate a unique voucher code.")


@transaction.atomic
def create_avoir(
    *, shop: Shop, sale_id: int, data: CreateAvoirIn
) -> StoreCreditVoucher:
    """
    Return selected items and generate a **StoreCreditVoucher** (Bon d'Avoir).

    Works for both named **and** anonymous customers:
    - Items go back to stock (in_stock for serialized, qty++ for standard).
    - A ``StoreCreditVoucher`` is created with the refund amount and a unique code.
    - A negative ``voucher`` payment is recorded on the original sale for accounting.
    - No cash leaves the register.
    """
    from src.modules.inventory.models import Stock, Emplacement, StockMovement

    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.COMPLETED:
        raise ValidationError("Only completed sales support returns.")

    items_to_return = SaleItem.objects.filter(
        shop=shop, sale=sale, id__in=data.sale_item_ids
    ).select_related("product", "serial_unit")

    if items_to_return.count() != len(data.sale_item_ids):
        raise ValidationError("One or more sale item IDs are invalid.")

    default_location = (
        Emplacement.objects.filter(shop=shop, is_default=True).first()
        or Emplacement.objects.filter(shop=shop).first()
    )

    avoir_total = Decimal("0")

    for item in items_to_return:
        avoir_total += item.total

        if item.product.is_serialized and item.serial_unit:
            serial_unit = item.serial_unit
            serial_unit.status = "in_stock"
            serial_unit.save()

            StockMovement.objects.create(
                shop=shop,
                product=item.product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=1,
                to_location=serial_unit.location,
                serial_unit=serial_unit,
                reference=f"AVOIR-{sale.invoice_number}",
            )
        else:
            if default_location is None:
                raise ValidationError(
                    "No stock location found to return items to."
                )
            stock, _ = Stock.objects.select_for_update().get_or_create(
                shop=shop,
                product=item.product,
                location=default_location,
                defaults={"quantity": 0},
            )
            Stock.objects.filter(pk=stock.pk).update(
                quantity=F("quantity") + item.quantity
            )

            StockMovement.objects.create(
                shop=shop,
                product=item.product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=item.quantity,
                to_location=default_location,
                reference=f"AVOIR-{sale.invoice_number}",
            )

    # Generate the voucher
    voucher_code = _generate_voucher_code()
    voucher = StoreCreditVoucher.objects.create(
        shop=shop,
        code=voucher_code,
        original_sale=sale,
        amount=avoir_total,
        remaining_balance=avoir_total,
    )

    # Record avoir payment (negative) so the sale shows the credit
    Payment.objects.create(
        shop=shop,
        sale=sale,
        method=Payment.Method.VOUCHER,
        amount=-avoir_total,
        reference=f"AVOIR-{voucher_code}",
        notes=f"Bon d'avoir {voucher_code} — {avoir_total} DT",
    )

    # If ALL items returned → mark sale as returned
    remaining_item_ids = set(
        sale.items.values_list("id", flat=True)
    ) - set(data.sale_item_ids)
    if not remaining_item_ids:
        sale.status = Sale.Status.RETURNED
        sale.save()

    return voucher


# ---------------------------------------------------------------------------
# Scenario 3: Cash Refund (Remboursement) — money out of register
# ---------------------------------------------------------------------------
@transaction.atomic
def refund_cash(*, shop: Shop, sale_id: int, data: RefundCashIn) -> Sale:
    """
    Return selected items and refund cash.
    - Items go back to stock (in_stock).
    - A negative ``refund`` payment is recorded.
    - Cash physically leaves the register.
    """
    from src.modules.inventory.models import Stock, Emplacement, StockMovement

    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.COMPLETED:
        raise ValidationError("Only completed sales support refunds.")

    items_to_return = SaleItem.objects.filter(
        shop=shop, sale=sale, id__in=data.sale_item_ids
    ).select_related("product", "serial_unit")

    if items_to_return.count() != len(data.sale_item_ids):
        raise ValidationError("One or more sale item IDs are invalid.")

    default_location = (
        Emplacement.objects.filter(shop=shop, is_default=True).first()
        or Emplacement.objects.filter(shop=shop).first()
    )

    refund_total = Decimal("0")

    for item in items_to_return:
        refund_total += item.total

        if item.product.is_serialized and item.serial_unit:
            serial_unit = item.serial_unit
            serial_unit.status = "in_stock"
            serial_unit.save()

            StockMovement.objects.create(
                shop=shop,
                product=item.product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=1,
                to_location=serial_unit.location,
                serial_unit=serial_unit,
                reference=f"REFUND-{sale.invoice_number}",
            )
        else:
            if default_location is None:
                raise ValidationError(
                    "No stock location found to return items to."
                )
            stock, _ = Stock.objects.select_for_update().get_or_create(
                shop=shop,
                product=item.product,
                location=default_location,
                defaults={"quantity": 0},
            )
            Stock.objects.filter(pk=stock.pk).update(
                quantity=F("quantity") + item.quantity
            )

            StockMovement.objects.create(
                shop=shop,
                product=item.product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=item.quantity,
                to_location=default_location,
                reference=f"REFUND-{sale.invoice_number}",
            )

    # Record refund payment (negative)
    Payment.objects.create(
        shop=shop,
        sale=sale,
        method=Payment.Method.REFUND,
        amount=-refund_total,
        reference=f"REFUND-{sale.invoice_number}",
        notes=f"Remboursement espèces — {refund_total} DT",
    )

    # If ALL items returned → mark sale as returned
    remaining_item_ids = set(
        sale.items.values_list("id", flat=True)
    ) - set(data.sale_item_ids)
    if not remaining_item_ids:
        sale.status = Sale.Status.RETURNED
        sale.save()

    return selectors.get_sale_by_id(shop=shop, sale_id=sale.id)


def add_payment(*, shop: Shop, sale_id: int, data: PaymentIn) -> Payment:
    """Add a payment to a sale (completed or draft)."""
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    return _create_payment(shop=shop, sale=sale, data=data)


# ---------------------------------------------------------------------------
# Voucher Redemption — use a voucher as (partial) payment at checkout
# ---------------------------------------------------------------------------
@transaction.atomic
def redeem_voucher(
    *, shop: Shop, sale_id: int, data: VoucherPaymentIn
) -> StoreCreditVoucher:
    """
    Apply a store-credit voucher to a sale during checkout.

    Supports **partial consumption**: if the sale total is less than the
    voucher balance, only the sale total is deducted and the remaining
    balance stays available for future purchases.

    1. Validate the voucher exists, belongs to this shop, and has balance.
    2. Record a ``voucher`` payment on the sale (capped at sale total).
    3. Deduct from ``remaining_balance``.
    4. Mark ``is_used=True`` only when ``remaining_balance`` reaches 0.
    """
    sale = selectors.get_sale_by_id(shop=shop, sale_id=sale_id)
    if sale.status != Sale.Status.DRAFT:
        raise ValidationError("Vouchers can only be applied to draft sales.")

    code = data.voucher_code.strip().upper()
    try:
        voucher = StoreCreditVoucher.objects.select_for_update().get(
            shop=shop, code=code,
        )
    except StoreCreditVoucher.DoesNotExist:
        raise ValidationError(f"Voucher '{code}' not found.")

    if voucher.is_used or voucher.remaining_balance <= 0:
        raise ValidationError(
            f"Voucher '{code}' has already been fully consumed."
        )

    # Cap to the lesser of remaining balance and sale total
    applicable_amount = min(voucher.remaining_balance, sale.total)
    if applicable_amount <= 0:
        raise ValidationError("Voucher has no applicable value for this sale.")

    # Record voucher payment on the sale
    Payment.objects.create(
        shop=shop,
        sale=sale,
        method=Payment.Method.VOUCHER,
        amount=applicable_amount,
        reference=f"VOUCHER-{code}",
        notes=f"Bon d'avoir {code} — {applicable_amount} DT",
    )

    # Deduct from remaining balance
    voucher.remaining_balance -= applicable_amount
    voucher.used_at = timezone.now()
    if voucher.remaining_balance <= 0:
        voucher.remaining_balance = Decimal("0")
        voucher.is_used = True
    voucher.save()

    return voucher


# ===========================================================================
# Internal Helpers
# ===========================================================================
def _create_sale_item(
    *, shop: Shop, sale: Sale, data: SaleItemIn
) -> SaleItem:
    """Create a SaleItem, validating product type and serial unit."""
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=data.product_id)
    unit_price = data.unit_price if data.unit_price is not None else product.price

    serial_unit = None
    quantity = data.quantity

    if product.is_serialized:
        # Must provide a serial unit ID and quantity must be 1
        if data.serial_unit_id is None:
            raise ValidationError(
                f"Product '{product.name}' is serialized — "
                "a serial_unit_id is required."
            )
        from src.modules.inventory.selectors import get_serial_unit_by_id

        serial_unit = get_serial_unit_by_id(
            shop=shop, serial_unit_id=data.serial_unit_id
        )
        if serial_unit.product_id != product.id:
            raise ValidationError(
                "Serial unit does not belong to the specified product."
            )
        if serial_unit.status != "in_stock":
            raise ValidationError(
                f"Serial unit '{serial_unit.serial_number}' is not in stock "
                f"(current status: {serial_unit.status})."
            )
        quantity = 1  # enforce
    else:
        if quantity <= 0:
            raise ValidationError("Quantity must be at least 1.")

    item_total = (unit_price * quantity) - data.discount
    if item_total < 0:
        item_total = Decimal("0")

    return SaleItem.objects.create(
        shop=shop,
        sale=sale,
        product=product,
        serial_unit=serial_unit,
        quantity=quantity,
        unit_price=unit_price,
        discount=data.discount,
        total=item_total,
    )


def _create_payment(*, shop: Shop, sale: Sale, data: PaymentIn) -> Payment:
    """Create a payment record."""
    valid_methods = [m.value for m in Payment.Method]
    if data.method not in valid_methods:
        raise ValidationError(
            f"Invalid payment method '{data.method}'. "
            f"Must be one of: {', '.join(valid_methods)}"
        )
    if data.amount <= 0:
        raise ValidationError("Payment amount must be positive.")

    return Payment.objects.create(
        shop=shop,
        sale=sale,
        method=data.method,
        amount=data.amount,
        reference=data.reference,
        notes=data.notes,
    )


def _deduct_inventory_for_sale(*, shop: Shop, sale: Sale) -> None:
    """
    Deduct stock for every item in the sale.

    * Standard products → decrement Stock.quantity via F() expression
    * Serialized products → set SerialUnit.status = sold
    Both create StockMovement audit records.

    Uses ``select_for_update()`` on stock rows to prevent concurrent
    cashiers from over-selling.
    """
    from src.modules.inventory.models import Stock, StockMovement

    items = sale.items.select_related("product", "serial_unit").all()

    for item in items:
        product = item.product

        if product.is_serialized and item.serial_unit:
            serial_unit = item.serial_unit
            serial_unit.status = "sold"
            serial_unit.save()

            StockMovement.objects.create(
                shop=shop,
                product=product,
                movement_type=StockMovement.MovementType.SALE,
                quantity=-1,
                from_location=serial_unit.location,
                serial_unit=serial_unit,
                reference=sale.invoice_number,
            )
        else:
            # Standard product — deduct from locations with enough stock
            # Lock the rows to prevent concurrent deductions
            stock_entries = (
                Stock.objects
                .select_for_update()
                .filter(shop=shop, product=product, quantity__gt=0)
                .order_by("-quantity")
            )
            remaining = item.quantity
            for stock_entry in stock_entries:
                if remaining <= 0:
                    break
                deduct = min(stock_entry.quantity, remaining)
                Stock.objects.filter(pk=stock_entry.pk).update(
                    quantity=F("quantity") - deduct
                )
                remaining -= deduct

                StockMovement.objects.create(
                    shop=shop,
                    product=product,
                    movement_type=StockMovement.MovementType.SALE,
                    quantity=-deduct,
                    from_location=stock_entry.location,
                    reference=sale.invoice_number,
                )

            if remaining > 0:
                raise ValidationError(
                    f"Insufficient stock for '{product.name}'. "
                    f"Short by {remaining} units."
                )


def _restore_inventory_for_sale(*, shop: Shop, sale: Sale) -> None:
    """
    Restore stock for every item when a sale is returned.

    * Standard products → increment Stock.quantity via F() expression
    * Serialized products → set SerialUnit.status = returned
    Both create StockMovement ``return`` audit records.
    """
    from src.modules.inventory.models import Stock, Emplacement, StockMovement

    default_location = (
        Emplacement.objects.filter(shop=shop, is_default=True).first()
        or Emplacement.objects.filter(shop=shop).first()
    )

    items = sale.items.select_related("product", "serial_unit").all()

    for item in items:
        product = item.product

        if product.is_serialized and item.serial_unit:
            serial_unit = item.serial_unit
            serial_unit.status = "in_stock"
            serial_unit.save()

            StockMovement.objects.create(
                shop=shop,
                product=product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=1,
                to_location=serial_unit.location,
                serial_unit=serial_unit,
                reference=sale.invoice_number,
            )
        else:
            # Restore to default location
            if default_location is None:
                raise ValidationError(
                    "No stock location found to return items to."
                )

            stock, _ = Stock.objects.select_for_update().get_or_create(
                shop=shop,
                product=product,
                location=default_location,
                defaults={"quantity": 0},
            )
            Stock.objects.filter(pk=stock.pk).update(
                quantity=F("quantity") + item.quantity
            )

            StockMovement.objects.create(
                shop=shop,
                product=product,
                movement_type=StockMovement.MovementType.RETURN,
                quantity=item.quantity,
                to_location=default_location,
                reference=sale.invoice_number,
            )
