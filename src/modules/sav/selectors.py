from typing import Optional

from django.db.models import QuerySet
from django.shortcuts import get_object_or_404

from src.modules.core.models import Shop
from src.modules.sav.models import Reparation


def get_reparations(
    *,
    shop: Shop,
    status: Optional[str] = None,
    search: Optional[str] = None,
    priority: Optional[str] = None,
) -> QuerySet[Reparation]:
    """Return all repairs for a shop, optionally filtered."""
    qs = Reparation.objects.filter(shop=shop).select_related("customer")

    if status:
        qs = qs.filter(status=status)
    if priority:
        qs = qs.filter(priority=priority)
    if search:
        from django.db.models import Q
        qs = qs.filter(
            Q(client_name__icontains=search)
            | Q(client_phone__icontains=search)
            | Q(device_brand__icontains=search)
            | Q(device_model__icontains=search)
            | Q(device_serial__icontains=search)
            | Q(issue_description__icontains=search)
            | Q(technician__icontains=search)
        )

    return qs


def get_reparation_by_id(*, shop: Shop, reparation_id: int) -> Reparation:
    """Return a single repair ticket."""
    return get_object_or_404(
        Reparation.objects.prefetch_related("status_history"),
        shop=shop,
        id=reparation_id,
    )


def get_reparation_stats(*, shop: Shop) -> dict:
    """Return counts per status."""
    qs = Reparation.objects.filter(shop=shop)
    stats = {
        "total": qs.count(),
        "attente": qs.filter(status="attente").count(),
        "diagnostic": qs.filter(status="diagnostic").count(),
        "en_attente_piece": qs.filter(status="en_attente_piece").count(),
        "en_cours": qs.filter(status="en_cours").count(),
        "termine": qs.filter(status="termine").count(),
        "livre": qs.filter(status="livre").count(),
        "annule": qs.filter(status="annule").count(),
    }
    return stats
