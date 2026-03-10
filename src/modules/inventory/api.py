from typing import Optional

from ninja import Router

from src.modules.inventory import selectors, services
from src.modules.inventory.schemas import (
    BulkTransferIn,
    BulkTransferOut,
    EmplacementIn,
    EmplacementOut,
    ProductStockSummary,
    SerialUnitOut,
    SerialUnitUpdateIn,
    StockMovementOut,
    StockOut,
    StockOverviewRow,
    TransferIn,
)

router = Router(tags=["Inventory"])


# ===========================================================================
# Emplacement Endpoints
# ===========================================================================
@router.get("/emplacements", response=list[EmplacementOut])
def list_emplacements(request):
    shop = request.user.shop
    return selectors.get_emplacements(shop=shop)


@router.post("/emplacements", response={201: EmplacementOut})
def create_emplacement(request, payload: EmplacementIn):
    shop = request.user.shop
    emplacement = services.create_emplacement(shop=shop, data=payload)
    return 201, emplacement


@router.get("/emplacements/{emplacement_id}", response=EmplacementOut)
def get_emplacement(request, emplacement_id: int):
    shop = request.user.shop
    return selectors.get_emplacement_by_id(shop=shop, emplacement_id=emplacement_id)


@router.put("/emplacements/{emplacement_id}", response=EmplacementOut)
def update_emplacement(request, emplacement_id: int, payload: EmplacementIn):
    shop = request.user.shop
    return services.update_emplacement(shop=shop, emplacement_id=emplacement_id, data=payload)


@router.delete("/emplacements/{emplacement_id}", response={204: None})
def delete_emplacement(request, emplacement_id: int):
    shop = request.user.shop
    services.delete_emplacement(shop=shop, emplacement_id=emplacement_id)
    return 204, None


# ===========================================================================
# Stock Endpoints (quantity-based)
# ===========================================================================
@router.get("/stock", response=list[StockOut])
def list_stock(
    request,
    product_id: Optional[int] = None,
    location_id: Optional[int] = None,
):
    shop = request.user.shop
    return selectors.get_stock_entries(
        shop=shop, product_id=product_id, location_id=location_id
    )


@router.get("/stock/summary/{product_id}", response=ProductStockSummary)
def product_stock_summary(request, product_id: int):
    shop = request.user.shop
    return selectors.get_product_stock_summary(shop=shop, product_id=product_id)


@router.get("/stock/overview", response=list[StockOverviewRow])
def stock_overview(
    request,
    location_id: Optional[int] = None,
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    brand_id: Optional[int] = None,
    model_id: Optional[int] = None,
):
    shop = request.user.shop
    return selectors.get_stock_overview(
        shop=shop,
        location_id=location_id,
        search=search,
        category_id=category_id,
        brand_id=brand_id,
        model_id=model_id,
    )


# ===========================================================================
# SerialUnit Endpoints
# ===========================================================================
@router.get("/serial-units", response=list[SerialUnitOut])
def list_serial_units(
    request,
    product_id: Optional[int] = None,
    location_id: Optional[int] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_serial_units(
        shop=shop,
        product_id=product_id,
        location_id=location_id,
        status=status,
        search=search,
    )


@router.get("/serial-units/{serial_unit_id}", response=SerialUnitOut)
def get_serial_unit(request, serial_unit_id: int):
    shop = request.user.shop
    return selectors.get_serial_unit_by_id(
        shop=shop, serial_unit_id=serial_unit_id
    )


@router.get("/serial-units/lookup/{serial_number}", response=SerialUnitOut)
def lookup_serial_unit(request, serial_number: str):
    shop = request.user.shop
    return selectors.get_serial_unit_by_sn(
        shop=shop, serial_number=serial_number
    )


@router.patch("/serial-units/{serial_unit_id}", response=SerialUnitOut)
def update_serial_unit(request, serial_unit_id: int, payload: SerialUnitUpdateIn):
    shop = request.user.shop
    return services.update_serial_unit(
        shop=shop, serial_unit_id=serial_unit_id, data=payload
    )


# ===========================================================================
# Transfer Endpoint
# ===========================================================================
@router.post("/transfers", response={201: StockMovementOut})
def transfer_stock(request, payload: TransferIn):
    shop = request.user.shop
    movement = services.transfer_stock(shop=shop, data=payload)
    return 201, movement


@router.post("/transfers/bulk", response={201: BulkTransferOut})
def bulk_transfer_stock(request, payload: BulkTransferIn):
    shop = request.user.shop
    movements = services.bulk_transfer_stock(shop=shop, data=payload)
    return 201, {
        "transferred": len(movements),
        "movements": [m.id for m in movements],
    }


# ===========================================================================
# StockMovement Endpoints (read-only)
# ===========================================================================
@router.get("/movements", response=list[StockMovementOut])
def list_movements(
    request,
    product_id: Optional[int] = None,
    movement_type: Optional[str] = None,
    location_id: Optional[int] = None,
):
    shop = request.user.shop
    return selectors.get_movements(
        shop=shop,
        product_id=product_id,
        movement_type=movement_type,
        location_id=location_id,
    )
