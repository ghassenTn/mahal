from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F

from src.modules.core.models import Shop
from src.modules.catalog.models import Product
from src.modules.inventory.models import (
    Emplacement,
    SerialUnit,
    Stock,
    StockMovement,
)
from src.modules.inventory.schemas import (
    BulkTransferIn,
    EmplacementIn,
    SerialUnitBulkIn,
    SerialUnitIn,
    SerialUnitUpdateIn,
    StockAdjustIn,
    TransferIn,
)
from src.modules.inventory import selectors


# ===========================================================================
# Emplacement Services
# ===========================================================================
def create_emplacement(*, shop: Shop, data: EmplacementIn) -> Emplacement:
    name = data.name.strip()
    if not name:
        raise ValidationError("Emplacement name cannot be blank.")

    if Emplacement.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"Emplacement '{name}' already exists.")

    # If setting as default, clear existing default
    if data.is_default:
        Emplacement.objects.filter(shop=shop, is_default=True).update(
            is_default=False
        )

    return Emplacement.objects.create(
        shop=shop,
        name=name,
        description=data.description,
        is_default=data.is_default,
    )


def update_emplacement(
    *, shop: Shop, emplacement_id: int, data: EmplacementIn
) -> Emplacement:
    emplacement = selectors.get_emplacement_by_id(shop=shop, emplacement_id=emplacement_id)
    name = data.name.strip()
    if not name:
        raise ValidationError("Emplacement name cannot be blank.")

    if (
        Emplacement.objects.filter(shop=shop, name=name)
        .exclude(id=emplacement.id)
        .exists()
    ):
        raise ValidationError(f"Emplacement '{name}' already exists.")

    if data.is_default and not emplacement.is_default:
        Emplacement.objects.filter(shop=shop, is_default=True).update(
            is_default=False
        )

    emplacement.name = name
    emplacement.description = data.description
    emplacement.is_default = data.is_default
    emplacement.save()
    return emplacement


def delete_emplacement(*, shop: Shop, emplacement_id: int) -> None:
    emplacement = selectors.get_emplacement_by_id(shop=shop, emplacement_id=emplacement_id)

    # Prevent deleting an emplacement that still has stock
    if Stock.objects.filter(shop=shop, location=emplacement, quantity__gt=0).exists():
        raise ValidationError(
            "Cannot delete an emplacement that still has stock. Move stock first."
        )
    if SerialUnit.objects.filter(
        shop=shop, location=emplacement, status=SerialUnit.Status.IN_STOCK
    ).exists():
        raise ValidationError(
            "Cannot delete an emplacement that still has serial units in stock."
        )

    emplacement.delete()


# ===========================================================================
# Stock Services  (quantity-based — for standard products)
# ===========================================================================
@transaction.atomic
def adjust_stock(*, shop: Shop, data: StockAdjustIn) -> Stock:
    """
    Set the stock quantity for a standard product at a location.

    Creates a StockMovement of type ``adjustment`` to keep the audit trail.
    """
    product = _get_validated_product(shop=shop, product_id=data.product_id)

    if product.product_type != Product.ProductType.STANDARD:
        raise ValidationError(
            "Cannot adjust quantity stock for a serialized product. "
            "Use serial unit endpoints instead."
        )

    location = selectors.get_emplacement_by_id(shop=shop, emplacement_id=data.location_id)

    stock, created = Stock.objects.select_for_update().get_or_create(
        shop=shop,
        product=product,
        location=location,
        defaults={"quantity": 0},
    )

    old_qty = stock.quantity
    delta = data.quantity - old_qty
    Stock.objects.filter(pk=stock.pk).update(quantity=data.quantity)
    stock.refresh_from_db()

    # Record the movement
    StockMovement.objects.create(
        shop=shop,
        product=product,
        movement_type=StockMovement.MovementType.ADJUSTMENT,
        quantity=delta,
        to_location=location if delta > 0 else None,
        from_location=location if delta < 0 else None,
        notes=data.notes or f"Adjusted from {old_qty} to {data.quantity}",
    )

    return stock


@transaction.atomic
def purchase_stock(
    *,
    shop: Shop,
    product_id: int,
    location_id: int,
    quantity: int,
    reference: str = "",
    notes: str = "",
) -> Stock:
    """Record incoming stock from a purchase (standard products only)."""
    if quantity <= 0:
        raise ValidationError("Purchase quantity must be positive.")

    product = _get_validated_product(shop=shop, product_id=product_id)
    if product.product_type != Product.ProductType.STANDARD:
        raise ValidationError(
            "Use serial unit endpoints for serialized products."
        )

    location = selectors.get_emplacement_by_id(shop=shop, emplacement_id=location_id)

    stock, _ = Stock.objects.select_for_update().get_or_create(
        shop=shop,
        product=product,
        location=location,
        defaults={"quantity": 0},
    )
    Stock.objects.filter(pk=stock.pk).update(quantity=F("quantity") + quantity)
    stock.refresh_from_db()

    StockMovement.objects.create(
        shop=shop,
        product=product,
        movement_type=StockMovement.MovementType.PURCHASE,
        quantity=quantity,
        to_location=location,
        reference=reference,
        notes=notes,
    )

    return stock


# ===========================================================================
# SerialUnit Services
# ===========================================================================
@transaction.atomic
def add_serial_unit(*, shop: Shop, data: SerialUnitIn) -> SerialUnit:
    """Add a single serial unit (e.g. receiving one phone)."""
    product = _get_validated_product(shop=shop, product_id=data.product_id)

    if product.product_type != Product.ProductType.SERIALIZED:
        raise ValidationError(
            "Cannot add serial units to a standard product."
        )

    sn = data.serial_number.strip()
    if not sn:
        raise ValidationError("Serial number cannot be blank.")

    if SerialUnit.objects.filter(shop=shop, serial_number=sn).exists():
        raise ValidationError(f"Serial number '{sn}' already exists.")

    location = None
    if data.location_id is not None:
        location = selectors.get_emplacement_by_id(
            shop=shop, emplacement_id=data.location_id
        )

    unit = SerialUnit.objects.create(
        shop=shop,
        product=product,
        serial_number=sn,
        location=location,
        status=SerialUnit.Status.IN_STOCK,
        cost_price=data.cost_price,
        notes=data.notes,
    )

    # Record the movement
    StockMovement.objects.create(
        shop=shop,
        product=product,
        movement_type=StockMovement.MovementType.PURCHASE,
        quantity=1,
        to_location=location,
        serial_unit=unit,
    )

    return unit


@transaction.atomic
def bulk_add_serial_units(
    *, shop: Shop, data: SerialUnitBulkIn
) -> list[SerialUnit]:
    """Add multiple serial units at once (e.g. receiving a shipment of phones)."""
    product = _get_validated_product(shop=shop, product_id=data.product_id)

    if product.product_type != Product.ProductType.SERIALIZED:
        raise ValidationError(
            "Cannot add serial units to a standard product."
        )

    serial_numbers = [sn.strip() for sn in data.serial_numbers if sn.strip()]
    if not serial_numbers:
        raise ValidationError("No valid serial numbers provided.")

    # Check for duplicates within the input
    if len(serial_numbers) != len(set(serial_numbers)):
        raise ValidationError("Duplicate serial numbers in the input.")

    # Check for existing serial numbers
    existing = set(
        SerialUnit.objects.filter(shop=shop, serial_number__in=serial_numbers)
        .values_list("serial_number", flat=True)
    )
    if existing:
        raise ValidationError(
            f"Serial numbers already exist: {', '.join(sorted(existing))}"
        )

    location = None
    if data.location_id is not None:
        location = selectors.get_emplacement_by_id(
            shop=shop, emplacement_id=data.location_id
        )

    units: list[SerialUnit] = []
    for sn in serial_numbers:
        unit = SerialUnit.objects.create(
            shop=shop,
            product=product,
            serial_number=sn,
            location=location,
            status=SerialUnit.Status.IN_STOCK,
            cost_price=data.cost_price,
        )
        units.append(unit)

        StockMovement.objects.create(
            shop=shop,
            product=product,
            movement_type=StockMovement.MovementType.PURCHASE,
            quantity=1,
            to_location=location,
            serial_unit=unit,
        )

    return units


def update_serial_unit(
    *, shop: Shop, serial_unit_id: int, data: SerialUnitUpdateIn
) -> SerialUnit:
    """Update metadata on an existing serial unit."""
    unit = selectors.get_serial_unit_by_id(
        shop=shop, serial_unit_id=serial_unit_id
    )

    if data.status is not None:
        valid_statuses = [s.value for s in SerialUnit.Status]
        if data.status not in valid_statuses:
            raise ValidationError(
                f"Invalid status '{data.status}'. "
                f"Must be one of: {', '.join(valid_statuses)}"
            )
        unit.status = data.status

    if data.location_id is not None:
        location = selectors.get_emplacement_by_id(
            shop=shop, emplacement_id=data.location_id
        )
        unit.location = location

    if data.cost_price is not None:
        unit.cost_price = data.cost_price

    if data.notes is not None:
        unit.notes = data.notes

    unit.save()
    return unit


# ===========================================================================
# Transfer Service
# ===========================================================================
@transaction.atomic
def transfer_stock(*, shop: Shop, data: TransferIn) -> StockMovement:
    """
    Move stock (standard qty or a serial unit) between two emplacements.
    """
    if data.from_location_id == data.to_location_id:
        raise ValidationError("Source and destination emplacements must differ.")

    product = _get_validated_product(shop=shop, product_id=data.product_id)
    from_loc = selectors.get_emplacement_by_id(
        shop=shop, emplacement_id=data.from_location_id
    )
    to_loc = selectors.get_emplacement_by_id(
        shop=shop, emplacement_id=data.to_location_id
    )

    serial_unit = None

    if data.serial_unit_id is not None:
        # ── Serialized transfer ──────────────────────────────────────
        serial_unit = selectors.get_serial_unit_by_id(
            shop=shop, serial_unit_id=data.serial_unit_id
        )
        if serial_unit.product_id != product.id:
            raise ValidationError(
                "Serial unit does not belong to the specified product."
            )
        if serial_unit.location_id != from_loc.id:
            raise ValidationError(
                f"Serial unit is not at location '{from_loc.name}'."
            )
        serial_unit.location = to_loc
        serial_unit.save()
        quantity = 1
    else:
        # ── Standard transfer ────────────────────────────────────────
        if data.quantity <= 0:
            raise ValidationError("Transfer quantity must be positive.")

        from_stock = (
            Stock.objects.select_for_update()
            .filter(shop=shop, product=product, location=from_loc)
            .first()
        )
        if from_stock is None or from_stock.quantity < data.quantity:
            available = from_stock.quantity if from_stock else 0
            raise ValidationError(
                f"Insufficient stock at '{from_loc.name}'. "
                f"Available: {available}, requested: {data.quantity}."
            )

        Stock.objects.filter(pk=from_stock.pk).update(
            quantity=F("quantity") - data.quantity
        )

        to_stock, _ = Stock.objects.select_for_update().get_or_create(
            shop=shop,
            product=product,
            location=to_loc,
            defaults={"quantity": 0},
        )
        Stock.objects.filter(pk=to_stock.pk).update(
            quantity=F("quantity") + data.quantity
        )
        quantity = data.quantity

    movement = StockMovement.objects.create(
        shop=shop,
        product=product,
        movement_type=StockMovement.MovementType.TRANSFER,
        quantity=quantity,
        from_location=from_loc,
        to_location=to_loc,
        serial_unit=serial_unit,
        notes=data.notes,
    )

    return movement


# ===========================================================================
# Bulk Transfer Service (multiple serial units)
# ===========================================================================
@transaction.atomic
def bulk_transfer_stock(
    *, shop: Shop, data: BulkTransferIn
) -> list[StockMovement]:
    """
    Transfer multiple serial units between two emplacements in a single
    atomic transaction.
    """
    if data.from_location_id == data.to_location_id:
        raise ValidationError("Source and destination emplacements must differ.")

    if not data.serial_unit_ids:
        raise ValidationError("At least one serial unit must be specified.")

    product = _get_validated_product(shop=shop, product_id=data.product_id)
    from_loc = selectors.get_emplacement_by_id(
        shop=shop, emplacement_id=data.from_location_id
    )
    to_loc = selectors.get_emplacement_by_id(
        shop=shop, emplacement_id=data.to_location_id
    )

    movements: list[StockMovement] = []

    for serial_unit_id in data.serial_unit_ids:
        serial_unit = selectors.get_serial_unit_by_id(
            shop=shop, serial_unit_id=serial_unit_id
        )
        if serial_unit.product_id != product.id:
            raise ValidationError(
                f"Serial unit #{serial_unit_id} does not belong to the specified product."
            )
        if serial_unit.location_id != from_loc.id:
            raise ValidationError(
                f"Serial unit '{serial_unit.serial_number}' is not at location '{from_loc.name}'."
            )

        serial_unit.location = to_loc
        serial_unit.save()

        movement = StockMovement.objects.create(
            shop=shop,
            product=product,
            movement_type=StockMovement.MovementType.TRANSFER,
            quantity=1,
            from_location=from_loc,
            to_location=to_loc,
            serial_unit=serial_unit,
            notes=data.notes,
        )
        movements.append(movement)

    return movements


# ===========================================================================
# Helpers
# ===========================================================================
def _get_validated_product(*, shop: Shop, product_id: int) -> Product:
    from src.modules.catalog.selectors import get_product_by_id

    return get_product_by_id(shop=shop, product_id=product_id)
