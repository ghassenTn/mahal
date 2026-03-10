from django.db.models import QuerySet, Q, Sum
from django.shortcuts import get_object_or_404
from typing import Any

from src.modules.core.models import Shop
from src.modules.inventory.models import (
    Emplacement,
    SerialUnit,
    Stock,
    StockMovement,
)


# ===========================================================================
# Emplacement Selectors
# ===========================================================================
def get_emplacements(*, shop: Shop) -> QuerySet[Emplacement]:
    return Emplacement.objects.filter(shop=shop)


def get_emplacement_by_id(*, shop: Shop, emplacement_id: int) -> Emplacement:
    return get_object_or_404(Emplacement, shop=shop, id=emplacement_id)


def get_default_emplacement(*, shop: Shop) -> Emplacement | None:
    return Emplacement.objects.filter(shop=shop, is_default=True).first()


# ===========================================================================
# Stock Selectors  (quantity-based)
# ===========================================================================
def get_stock_entries(
    *,
    shop: Shop,
    product_id: int | None = None,
    location_id: int | None = None,
) -> QuerySet[Stock]:
    qs = Stock.objects.filter(shop=shop).select_related("product", "location")
    if product_id is not None:
        qs = qs.filter(product_id=product_id)
    if location_id is not None:
        qs = qs.filter(location_id=location_id)
    return qs


def get_stock_entry(
    *, shop: Shop, product_id: int, location_id: int
) -> Stock | None:
    return (
        Stock.objects.filter(
            shop=shop, product_id=product_id, location_id=location_id
        )
        .select_related("product", "location")
        .first()
    )


def get_product_total_stock(*, shop: Shop, product_id: int) -> int:
    result = Stock.objects.filter(shop=shop, product_id=product_id).aggregate(
        total=Sum("quantity")
    )
    return result["total"] or 0


# ===========================================================================
# SerialUnit Selectors
# ===========================================================================
def get_serial_units(
    *,
    shop: Shop,
    product_id: int | None = None,
    location_id: int | None = None,
    status: str | None = None,
    search: str | None = None,
) -> QuerySet[SerialUnit]:
    qs = SerialUnit.objects.filter(shop=shop).select_related("product", "location")
    if product_id is not None:
        qs = qs.filter(product_id=product_id)
    if location_id is not None:
        qs = qs.filter(location_id=location_id)
    if status is not None:
        qs = qs.filter(status=status)
    if search:
        qs = qs.filter(
            Q(serial_number__icontains=search) | Q(product__name__icontains=search)
        )
    return qs


def get_serial_unit_by_id(*, shop: Shop, serial_unit_id: int) -> SerialUnit:
    return get_object_or_404(
        SerialUnit.objects.select_related("product", "location"),
        shop=shop,
        id=serial_unit_id,
    )


def get_serial_unit_by_sn(*, shop: Shop, serial_number: str) -> SerialUnit:
    return get_object_or_404(
        SerialUnit.objects.select_related("product", "location"),
        shop=shop,
        serial_number=serial_number,
    )


def get_serial_in_stock_count(*, shop: Shop, product_id: int) -> int:
    return SerialUnit.objects.filter(
        shop=shop, product_id=product_id, status=SerialUnit.Status.IN_STOCK
    ).count()


# ===========================================================================
# StockMovement Selectors
# ===========================================================================
def get_movements(
    *,
    shop: Shop,
    product_id: int | None = None,
    movement_type: str | None = None,
    location_id: int | None = None,
) -> QuerySet[StockMovement]:
    qs = StockMovement.objects.filter(shop=shop).select_related(
        "product", "from_location", "to_location", "serial_unit"
    )
    if product_id is not None:
        qs = qs.filter(product_id=product_id)
    if movement_type is not None:
        qs = qs.filter(movement_type=movement_type)
    if location_id is not None:
        qs = qs.filter(Q(from_location_id=location_id) | Q(to_location_id=location_id))
    return qs


# ===========================================================================
# Summary Selectors
# ===========================================================================
def get_product_stock_summary(*, shop: Shop, product_id: int) -> dict:
    """
    Build a summary dict for a single product's stock across all locations.
    Works for both standard (quantity) and serialized (serial units) products.
    """
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=product_id)

    # Standard stock
    stock_qs = Stock.objects.filter(shop=shop, product_id=product_id).select_related(
        "location"
    )
    total_qty = 0
    locations = []
    for s in stock_qs:
        total_qty += s.quantity
        locations.append(
            {"location_id": s.location_id, "location_name": s.location.name, "quantity": s.quantity}
        )

    # Serialized count
    serial_count = get_serial_in_stock_count(shop=shop, product_id=product_id)

    return {
        "product_id": product.id,
        "product_name": product.name,
        "product_type": product.product_type,
        "total_quantity": total_qty,
        "serial_in_stock": serial_count,
        "locations": locations,
    }


# ===========================================================================
# Stock Overview (unified view: standard + serialized)
# ===========================================================================
def get_stock_overview(
    *,
    shop: Shop,
    location_id: int | None = None,
    search: str | None = None,
    category_id: int | None = None,
    brand_id: int | None = None,
    model_id: int | None = None,
) -> list[dict[str, Any]]:
    """
    Return a unified list mixing standard stock rows and serialized units.

    Each row contains enriched product info: brand, model, color, image.
    Standard rows get quantity from Stock; serialized rows get qty=1 per unit.
    Handles **all emplacements** by default (or filters to one).
    """
    rows: list[dict[str, Any]] = []

    # ── Standard stock entries ─────────────────────────────────────────
    stock_qs = (
        Stock.objects.filter(shop=shop, quantity__gt=0)
        .select_related(
            "product",
            "product__product_model",
            "product__product_model__brand",
            "product__category",
            "location",
        )
    )
    if location_id is not None:
        stock_qs = stock_qs.filter(location_id=location_id)
    if category_id is not None:
        stock_qs = stock_qs.filter(product__category_id=category_id)
    if brand_id is not None:
        stock_qs = stock_qs.filter(product__product_model__brand_id=brand_id)
    if model_id is not None:
        stock_qs = stock_qs.filter(product__product_model_id=model_id)
    if search:
        stock_qs = stock_qs.filter(
            Q(product__name__icontains=search)
            | Q(product__barcode__icontains=search)
            | Q(product__product_model__brand__name__icontains=search)
            | Q(product__product_model__name__icontains=search)
        )

    for s in stock_qs:
        p = s.product
        pm = p.product_model
        rows.append({
            "id": f"stock-{s.id}",
            "kind": "standard",
            "product_id": p.id,
            "designation": p.name,
            "brand": pm.brand.name if pm and pm.brand else "",
            "model": pm.name if pm else "",
            "color": p.color,
            "image": p.image.url if p.image else None,
            "location_id": s.location_id,
            "location_name": s.location.name,
            "quantity": s.quantity,
            "status": "en_stock" if s.quantity > 0 else "rupture",
            "serial_number": None,
            "serial_unit_id": None,
            "serial_status": None,
        })

    # ── Serialized units ───────────────────────────────────────────────
    serial_qs = (
        SerialUnit.objects.filter(shop=shop)
        .select_related(
            "product",
            "product__product_model",
            "product__product_model__brand",
            "location",
        )
    )
    if location_id is not None:
        serial_qs = serial_qs.filter(location_id=location_id)
    if category_id is not None:
        serial_qs = serial_qs.filter(product__category_id=category_id)
    if brand_id is not None:
        serial_qs = serial_qs.filter(product__product_model__brand_id=brand_id)
    if model_id is not None:
        serial_qs = serial_qs.filter(product__product_model_id=model_id)
    if search:
        serial_qs = serial_qs.filter(
            Q(product__name__icontains=search)
            | Q(serial_number__icontains=search)
            | Q(product__barcode__icontains=search)
            | Q(product__product_model__brand__name__icontains=search)
            | Q(product__product_model__name__icontains=search)
        )

    for su in serial_qs:
        p = su.product
        pm = p.product_model
        rows.append({
            "id": f"serial-{su.id}",
            "kind": "serialized",
            "product_id": p.id,
            "designation": p.name,
            "brand": pm.brand.name if pm and pm.brand else "",
            "model": pm.name if pm else "",
            "color": p.color,
            "image": p.image.url if p.image else None,
            "location_id": su.location_id,
            "location_name": su.location.name if su.location else None,
            "quantity": 1,
            "status": su.status,
            "serial_number": su.serial_number,
            "serial_unit_id": su.id,
            "serial_status": su.status,
        })

    # Sort by designation then location
    rows.sort(key=lambda r: (r["designation"].lower(), r["location_name"] or ""))
    return rows
