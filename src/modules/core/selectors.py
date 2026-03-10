"""
Read-only selectors for the core module.
"""
from django.db.models import QuerySet, Subquery, OuterRef

from src.modules.core.models import Shop, ShopMembership, User


def get_user_shops(*, user: User) -> list[dict]:
    """
    Return all shops the user is a member of, with their role.
    Returns a list of dicts ready for ShopOut serialization.
    """
    memberships = (
        ShopMembership.objects
        .filter(user=user)
        .select_related("shop")
        .order_by("-joined_at")
    )
    return [
        {
            "id": m.shop.id,
            "name": m.shop.name,
            "slug": m.shop.slug,
            "code": m.shop.code,
            "role": m.role,
        }
        for m in memberships
    ]


def get_membership(*, user: User, shop_id: int) -> ShopMembership | None:
    """
    Return the membership for a specific user+shop, or None.
    """
    return (
        ShopMembership.objects
        .filter(user=user, shop_id=shop_id)
        .select_related("shop")
        .first()
    )


# ---------------------------------------------------------------------------
# User management selectors
# ---------------------------------------------------------------------------
def get_shop_members(*, shop: Shop, search: str = "") -> QuerySet[User]:
    """
    Return all users belonging to a shop.
    Optionally filter by username or email.

    The ``role`` attribute on each User is annotated from ShopMembership
    (the single source of truth), so serialisers see the correct per-shop role.
    """
    role_subquery = Subquery(
        ShopMembership.objects
        .filter(user_id=OuterRef("pk"), shop=shop)
        .values("role")[:1]
    )

    qs = (
        User.objects
        .filter(memberships__shop=shop)
        .annotate(membership_role=role_subquery)
        .distinct()
        .order_by("-date_joined")
    )

    if search:
        from django.db.models import Q
        qs = qs.filter(
            Q(username__icontains=search) | Q(email__icontains=search)
        )

    return qs


def get_shop_member_by_id(*, shop: Shop, user_id: int) -> User | None:
    """
    Return a specific user if they are a member of the given shop.
    """
    return (
        User.objects
        .filter(id=user_id, memberships__shop=shop)
        .first()
    )


# ---------------------------------------------------------------------------
# Subscription selectors
# ---------------------------------------------------------------------------
def get_subscription_info(*, shop: Shop) -> dict:
    """
    Return subscription/trial info for the given shop.
    """
    return {
        "subscription_status": shop.subscription_status,
        "trial_days_remaining": shop.trial_days_remaining,
        "trial_end": shop.trial_end.isoformat() if shop.trial_end else None,
        "trial_start": shop.trial_start.isoformat() if shop.trial_start else None,
        "can_create_data": shop.can_create_data,
        "frozen_at": shop.frozen_at.isoformat() if shop.frozen_at else None,
    }
