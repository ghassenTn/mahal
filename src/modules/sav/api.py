from typing import Optional

from ninja import Router

from src.modules.sav import selectors, services
from src.modules.sav.schemas import (
    ReparationDetailOut,
    ReparationIn,
    ReparationOut,
    ReparationStatsOut,
    ReparationStatusIn,
    ReparationUpdateIn,
)

router = Router(tags=["SAV"])


@router.get("/reparations", response=list[ReparationOut])
def list_reparations(
    request,
    status: Optional[str] = None,
    search: Optional[str] = None,
    priority: Optional[str] = None,
):
    """List all repair tickets for the current shop."""
    shop = request.user.shop
    return selectors.get_reparations(
        shop=shop, status=status, search=search, priority=priority,
    )


@router.get("/reparations/stats", response=ReparationStatsOut)
def reparation_stats(request):
    """Get repair ticket counts per status."""
    shop = request.user.shop
    return selectors.get_reparation_stats(shop=shop)


@router.get("/reparations/{reparation_id}", response=ReparationDetailOut)
def get_reparation(request, reparation_id: int):
    """Get a single repair ticket with status history."""
    shop = request.user.shop
    return selectors.get_reparation_by_id(shop=shop, reparation_id=reparation_id)


@router.post("/reparations", response={201: ReparationOut})
def create_reparation(request, payload: ReparationIn):
    """Create a new repair ticket."""
    shop = request.user.shop
    rep = services.create_reparation(
        shop=shop, data=payload, changed_by=request.user.username,
    )
    return 201, rep


@router.put("/reparations/{reparation_id}", response=ReparationOut)
def update_reparation(request, reparation_id: int, payload: ReparationUpdateIn):
    """Update a repair ticket."""
    shop = request.user.shop
    return services.update_reparation(
        shop=shop, reparation_id=reparation_id, data=payload,
    )


@router.post("/reparations/{reparation_id}/status", response=ReparationOut)
def change_status(request, reparation_id: int, payload: ReparationStatusIn):
    """Change the status of a repair ticket."""
    shop = request.user.shop
    return services.change_reparation_status(
        shop=shop,
        reparation_id=reparation_id,
        new_status=payload.status,
        note=payload.note,
        changed_by=request.user.username,
    )


@router.delete("/reparations/{reparation_id}", response={204: None})
def delete_reparation(request, reparation_id: int):
    """Delete a repair ticket."""
    shop = request.user.shop
    services.delete_reparation(shop=shop, reparation_id=reparation_id)
    return 204, None
