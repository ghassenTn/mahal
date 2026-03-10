"""
Business logic (write operations) for the core module.
"""
from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils.text import slugify

from django.utils import timezone

from src.modules.core.auth import create_token_pair
from src.modules.core.models import Shop, ShopMembership, SubscriptionStatus, User
from src.modules.core.schemas import VALID_ROLES
from src.modules.core.selectors import get_membership, get_shop_member_by_id


def create_shop(*, user: User, name: str) -> dict:
    """
    Create a new shop, add the user as owner, and switch to it.
    Returns {"access", "refresh", "shop": {...}}.
    """
    name = name.strip()
    if not name:
        raise ValidationError("Le nom de la boutique est requis.")

    slug = slugify(name)
    if not slug:
        raise ValidationError("Nom de boutique invalide.")

    # Ensure unique slug
    base_slug = slug
    counter = 1
    while Shop.objects.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1

    with transaction.atomic():
        shop = Shop.objects.create(name=name, slug=slug)
        # Start the 14-day free trial for the new shop
        shop.start_trial()
        ShopMembership.objects.create(user=user, shop=shop, role="owner")

    tokens = create_token_pair(user, shop_id=shop.id)
    return {
        "access": tokens["access"],
        "refresh": tokens["refresh"],
        "shop": {
            "id": shop.id,
            "name": shop.name,
            "slug": shop.slug,
            "code": shop.code,
            "role": "owner",
        },
    }


def switch_shop(*, user: User, shop_id: int) -> dict:
    """
    Switch the user's active shop (must be a member).
    Returns {"access", "refresh", "shop": {...}}.
    """
    membership = get_membership(user=user, shop_id=shop_id)
    if membership is None:
        raise ValidationError("Vous n'avez pas accès à cette boutique.")

    if not membership.shop.is_active:
        raise ValidationError("Cette boutique est désactivée.")

    tokens = create_token_pair(user, shop_id=membership.shop.id)
    return {
        "access": tokens["access"],
        "refresh": tokens["refresh"],
        "shop": {
            "id": membership.shop.id,
            "name": membership.shop.name,
            "slug": membership.shop.slug,
            "code": membership.shop.code,
            "role": membership.role,
        },
    }


# ---------------------------------------------------------------------------
# User management services
# ---------------------------------------------------------------------------
def create_user_for_shop(
    *, shop: Shop, username: str, password: str, email: str = "", role: str = "cashier"
) -> User:
    """
    Create a new user and assign them to the given shop.
    """
    username = username.strip()
    if not username:
        raise ValidationError("Le nom d'utilisateur est requis.")

    if role not in VALID_ROLES:
        raise ValidationError(f"Rôle invalide. Choix: {VALID_ROLES}")

    if role == "owner":
        raise ValidationError("Impossible de créer un autre propriétaire.")

    # Check if username already exists within THIS shop (not globally)
    if User.objects.filter(memberships__shop=shop, username=username).exists():
        raise ValidationError(
            "Ce nom d'utilisateur est déjà utilisé dans cette boutique. "
            "Veuillez en choisir un autre."
        )

    # Brand-new user
    with transaction.atomic():
        user = User.objects.create_user(
            username=username,
            password=password,
            email=email.strip(),
            shop=shop,
        )
        ShopMembership.objects.create(user=user, shop=shop, role=role)

    return user


def update_shop_user(
    *, shop: Shop, user_id: int, email: str | None = None,
    role: str | None = None, is_active: bool | None = None
) -> User:
    """
    Update a user's role, email, or active status within the shop.
    """
    user = get_shop_member_by_id(shop=shop, user_id=user_id)
    if user is None:
        raise ValidationError("Utilisateur introuvable dans cette boutique.")

    # Fetch the canonical role from ShopMembership (single source of truth)
    membership = ShopMembership.objects.filter(user=user, shop=shop).first()
    if membership is None:
        raise ValidationError("Utilisateur introuvable dans cette boutique.")
    current_role = membership.role

    update_fields: list[str] = []

    if email is not None:
        user.email = email.strip()
        update_fields.append("email")

    if role is not None:
        if role not in VALID_ROLES:
            raise ValidationError(f"Rôle invalide. Choix: {VALID_ROLES}")
        if role == "owner":
            raise ValidationError("Impossible d'attribuer le rôle propriétaire.")
        # Don't allow demoting the only owner
        if current_role == "owner":
            raise ValidationError("Impossible de modifier le rôle du propriétaire.")
        # Update the membership (single source of truth for role)
        membership.role = role
        membership.save(update_fields=["role"])

    if is_active is not None:
        # Don't allow deactivating the owner
        if current_role == "owner" and not is_active:
            raise ValidationError("Impossible de désactiver le propriétaire.")
        user.is_active = is_active
        update_fields.append("is_active")

    if update_fields:
        user.save(update_fields=update_fields)

    # Attach the (possibly updated) role so the response serialiser sees it
    user.role = membership.role
    return user


def delete_shop_user(*, shop: Shop, user_id: int) -> None:
    """
    Remove a user from the shop. Deletes the membership and the user account.
    """
    user = get_shop_member_by_id(shop=shop, user_id=user_id)
    if user is None:
        raise ValidationError("Utilisateur introuvable dans cette boutique.")

    # Get role from membership (single source of truth)
    membership = ShopMembership.objects.filter(user=user, shop=shop).first()
    if membership and membership.role == "owner":
        raise ValidationError("Impossible de supprimer le propriétaire.")

    with transaction.atomic():
        ShopMembership.objects.filter(user=user, shop=shop).delete()
        # If user has no other memberships, delete the user entirely
        if not ShopMembership.objects.filter(user=user).exists():
            user.delete()


# ---------------------------------------------------------------------------
# Subscription services
# ---------------------------------------------------------------------------
def activate_subscription(*, shop: Shop) -> Shop:
    """
    Activate a shop's subscription (called after payment confirmation).
    """
    shop.subscription_status = SubscriptionStatus.ACTIVE
    shop.subscription_activated_at = timezone.now()
    shop.frozen_at = None
    shop.save(update_fields=["subscription_status", "subscription_activated_at", "frozen_at"])
    return shop


def freeze_shop(*, shop: Shop) -> Shop:
    """
    Freeze a shop whose trial has expired and hasn't paid.
    Data is kept for FROZEN_RETENTION_DAYS before deletion.
    """
    shop.subscription_status = SubscriptionStatus.FROZEN
    shop.frozen_at = timezone.now()
    shop.save(update_fields=["subscription_status", "frozen_at"])
    return shop


def expire_trial_if_needed(*, shop: Shop) -> Shop:
    """
    Check if the shop's trial has just expired and transition to expired.
    Called on each request via the subscription check.
    """
    if (
        shop.subscription_status == SubscriptionStatus.TRIAL
        and shop.is_trial_expired
    ):
        shop.subscription_status = SubscriptionStatus.EXPIRED
        shop.save(update_fields=["subscription_status"])
    return shop


def cleanup_frozen_shops() -> int:
    """
    Delete shops that have been frozen for longer than FROZEN_RETENTION_DAYS.
    Returns the number of deleted shops.
    Called by management command (cron job).
    """
    from src.modules.core.models import FROZEN_RETENTION_DAYS
    cutoff = timezone.now() - timedelta(days=FROZEN_RETENTION_DAYS)
    frozen_shops = Shop.objects.filter(
        subscription_status=SubscriptionStatus.FROZEN,
        frozen_at__lte=cutoff,
    )
    count = frozen_shops.count()
    # Delete cascades to all related data (products, sales, etc.)
    frozen_shops.delete()
    return count
