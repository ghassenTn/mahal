from django.db import transaction
from django.utils.text import slugify
from ninja import Router, File, UploadedFile
from ninja.errors import HttpError

from src.modules.core.auth import create_token_pair, refresh_access_token, JWTAuth
from src.modules.core.models import Shop, ShopMembership, User
from src.modules.core.schemas import (
    AccessOut,
    CreateUserIn,
    LoginIn,
    RefreshIn,
    RegisterIn,
    RegisterTokenOut,
    ShopCreateIn,
    ShopMemberOut,
    ShopOut,
    ShopSettingsIn,
    ShopSettingsOut,
    ShopSwitchOut,
    SubscriptionOut,
    TokenOut,
    UpdateUserIn,
    UserOut,
)
from src.modules.core import selectors as core_selectors
from src.modules.core import services as core_services

router = Router(tags=["Auth"])


@router.post("/login", response=TokenOut, auth=None)
def login(request, payload: LoginIn):
    """
    Authenticate with shop_code + username + password (3-field login).
    No authentication required (public endpoint).
    """
    # 1. Find shop by code
    shop = Shop.objects.filter(code=payload.shop_code.strip().upper()).first()
    if shop is None:
        raise HttpError(401, "Code boutique invalide.")

    # 2. Find user by username within that shop (via membership)
    user = (
        User.objects
        .filter(
            memberships__shop=shop,
            username=payload.username.strip(),
        )
        .first()
    )
    if user is None or not user.check_password(payload.password):
        raise HttpError(401, "Identifiants invalides.")

    if not user.is_active:
        raise HttpError(401, "Compte d\u00e9sactiv\u00e9.")

    # 3. Issue tokens scoped to this shop (no DB write needed —
    #    tenant context lives in the JWT, not on the User row).
    membership = ShopMembership.objects.filter(user=user, shop=shop).first()
    tokens = create_token_pair(user, shop_id=shop.id)
    return tokens


@router.post("/refresh", response=AccessOut, auth=None)
def refresh(request, payload: RefreshIn):
    """
    Exchange a valid refresh token for a new access token.

    No authentication required (public endpoint).
    """
    try:
        access = refresh_access_token(payload.refresh)
    except ValueError as e:
        raise HttpError(401, str(e))
    return {"access": access}


@router.post("/register", response={201: RegisterTokenOut}, auth=None)
def register(request, payload: RegisterIn):
    """
    Register a new owner: creates a Shop + User, returns JWT tokens + shop code.

    No authentication required (public endpoint).
    """
    slug = slugify(payload.shop_name)
    if not slug:
        raise HttpError(400, "Invalid shop name.")

    # Ensure unique slug
    base_slug = slug
    counter = 1
    while Shop.objects.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1

    with transaction.atomic():
        shop = Shop.objects.create(name=payload.shop_name.strip(), slug=slug)
        # Start the 14-day free trial
        shop.start_trial()

        # Check username uniqueness within this new shop (trivially unique)
        user = User.objects.create_user(
            username=payload.username.strip(),
            password=payload.password,
            shop=shop,
        )
        # Create membership so the user appears in shop listings
        ShopMembership.objects.create(user=user, shop=shop, role="owner")

    tokens = create_token_pair(user, shop_id=shop.id)
    return 201, {
        "access": tokens["access"],
        "refresh": tokens["refresh"],
        "shop_code": shop.code,
    }


@router.get("/me", response=UserOut, auth=JWTAuth())
def me(request):
    """Return the current authenticated user's info."""
    # Auto-expire trial if needed
    shop = request.user.shop
    if shop:
        core_services.expire_trial_if_needed(shop=shop)
    return request.user


# ---------------------------------------------------------------------------
# Subscription endpoints
# ---------------------------------------------------------------------------
@router.get("/subscription", response=SubscriptionOut)
def get_subscription(request):
    """Return subscription/trial info for the current shop."""
    shop = request.user.shop
    core_services.expire_trial_if_needed(shop=shop)
    return core_selectors.get_subscription_info(shop=shop)


@router.post("/subscription/activate", response=SubscriptionOut)
def activate_subscription(request):
    """
    Activate the shop's subscription (admin-triggered after payment).
    Only owners can do this.
    """
    if request.user.role != "owner":
        raise HttpError(403, "Seul le propriétaire peut activer l'abonnement.")
    shop = core_services.activate_subscription(shop=request.user.shop)
    return core_selectors.get_subscription_info(shop=shop)


# ---------------------------------------------------------------------------
# Settings endpoints
# ---------------------------------------------------------------------------
@router.get("/settings", response=ShopSettingsOut)
def get_settings(request):
    """Return the current shop settings."""
    shop = request.user.shop
    return shop


@router.put("/settings", response=ShopSettingsOut)
def update_settings(request, payload: ShopSettingsIn):
    """Update shop settings."""
    shop = request.user.shop
    update_fields = []

    if payload.purchase_workflow is not None:
        valid_workflows = [c[0] for c in Shop.PurchaseWorkflow.choices]
        if payload.purchase_workflow not in valid_workflows:
            from ninja.errors import HttpError
            raise HttpError(400, f"Invalid workflow. Must be one of: {valid_workflows}")
        shop.purchase_workflow = payload.purchase_workflow
        update_fields.append("purchase_workflow")

    if payload.active_payment_methods is not None:
        from src.modules.core.models import ALL_PAYMENT_METHODS
        invalid = [m for m in payload.active_payment_methods if m not in ALL_PAYMENT_METHODS]
        if invalid:
            from ninja.errors import HttpError
            raise HttpError(400, f"Invalid payment methods: {invalid}")
        # "cash" is always active
        methods = payload.active_payment_methods
        if "cash" not in methods:
            methods = ["cash"] + methods
        shop.active_payment_methods = methods
        update_fields.append("active_payment_methods")

    if payload.trash_enabled is not None:
        shop.trash_enabled = payload.trash_enabled
        update_fields.append("trash_enabled")

    if payload.tabs_enabled is not None:
        shop.tabs_enabled = payload.tabs_enabled
        update_fields.append("tabs_enabled")

    if payload.rs_enabled is not None:
        shop.rs_enabled = payload.rs_enabled
        update_fields.append("rs_enabled")

    if payload.rs_default_rate is not None:
        shop.rs_default_rate = payload.rs_default_rate
        update_fields.append("rs_default_rate")

    if payload.comptabilite_enabled is not None:
        shop.comptabilite_enabled = payload.comptabilite_enabled
        update_fields.append("comptabilite_enabled")

    if payload.sav_enabled is not None:
        shop.sav_enabled = payload.sav_enabled
        update_fields.append("sav_enabled")

    if payload.tva_enabled is not None:
        shop.tva_enabled = payload.tva_enabled
        update_fields.append("tva_enabled")

    if payload.tva_rates is not None:
        # Validate: every rate must be a number >= 0
        for r in payload.tva_rates:
            if r < 0:
                from ninja.errors import HttpError
                raise HttpError(400, "Les taux TVA doivent être >= 0.")
        shop.tva_rates = payload.tva_rates
        update_fields.append("tva_rates")

    if payload.tva_default_rate is not None:
        shop.tva_default_rate = payload.tva_default_rate
        update_fields.append("tva_default_rate")

    if payload.timbre_fiscal_enabled is not None:
        shop.timbre_fiscal_enabled = payload.timbre_fiscal_enabled
        update_fields.append("timbre_fiscal_enabled")

    if payload.timbre_fiscal_amount is not None:
        shop.timbre_fiscal_amount = payload.timbre_fiscal_amount
        update_fields.append("timbre_fiscal_amount")

    if payload.currency is not None:
        allowed = ["TND", "EUR", "USD", "DZD", "SAR", "AED", "MAD", "LYD", "EGP", "QAR", "BHD", "KWD", "OMR", "GBP"]
        if payload.currency not in allowed:
            from ninja.errors import HttpError
            raise HttpError(400, f"Devise invalide. Choix possibles : {allowed}")
        shop.currency = payload.currency
        update_fields.append("currency")

    # Company identity fields
    for field in ("company_address", "company_phone", "matricule_fiscal", "rc_number", "rib"):
        val = getattr(payload, field, None)
        if val is not None:
            setattr(shop, field, val)
            update_fields.append(field)

    if update_fields:
        shop.save(update_fields=update_fields)
    return shop


@router.post("/settings/icon", response=ShopSettingsOut)
def upload_icon(request, icon: UploadedFile = File(...)):
    """Upload or replace the shop icon."""
    shop = request.user.shop

    # Validate file type
    allowed_types = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"]
    if icon.content_type not in allowed_types:
        raise HttpError(400, f"Type de fichier non supporté. Utilisez: PNG, JPG, WEBP ou SVG.")

    # Validate file size (max 2MB)
    if icon.size > 2 * 1024 * 1024:
        raise HttpError(400, "L'image ne doit pas dépasser 2 Mo.")

    # Delete old icon if exists
    if shop.icon:
        shop.icon.delete(save=False)

    shop.icon = icon
    shop.save(update_fields=["icon"])
    return shop


@router.delete("/settings/icon", response={204: None})
def delete_icon(request):
    """Remove the shop icon."""
    shop = request.user.shop
    if shop.icon:
        shop.icon.delete(save=False)
        shop.icon = None
        shop.save(update_fields=["icon"])
    return 204, None


# ---------------------------------------------------------------------------
# Shop management endpoints
# ---------------------------------------------------------------------------
@router.get("/shops", response=list[ShopOut])
def list_shops(request):
    """Return all shops the authenticated user is a member of."""
    return core_selectors.get_user_shops(user=request.user)


@router.post("/shops", response={201: ShopSwitchOut})
def create_shop(request, payload: ShopCreateIn):
    """
    Create a new shop, add the user as owner, and switch to it.
    Returns new JWT tokens scoped to the new shop.
    """
    result = core_services.create_shop(user=request.user, name=payload.name)
    return 201, result


@router.post("/shops/{shop_id}/switch", response=ShopSwitchOut)
def switch_shop(request, shop_id: int):
    """
    Switch the user's active shop.
    The user must be a member of the target shop.
    Returns new JWT tokens scoped to the new shop.
    """
    result = core_services.switch_shop(user=request.user, shop_id=shop_id)
    return result


# ---------------------------------------------------------------------------
# User management endpoints (scoped to the caller's active shop)
# ---------------------------------------------------------------------------
@router.get("/users", response=list[ShopMemberOut])
def list_users(request, search: str = ""):
    """List all users in the caller's active shop."""
    shop = request.user.shop
    members = core_selectors.get_shop_members(shop=shop, search=search)
    return members


@router.post("/users", response={201: ShopMemberOut})
def create_user(request, payload: CreateUserIn):
    """
    Create a new user and assign them to the caller's shop.
    Only owners/managers can do this.
    """
    if request.user.role not in ("owner", "manager"):
        raise HttpError(403, "Seuls les propriétaires et gérants peuvent créer des utilisateurs.")

    user = core_services.create_user_for_shop(
        shop=request.user.shop,
        username=payload.username,
        password=payload.password,
        email=payload.email,
        role=payload.role,
    )
    return 201, user


@router.put("/users/{user_id}", response=ShopMemberOut)
def update_user(request, user_id: int, payload: UpdateUserIn):
    """
    Update a user's role, email, or active status.
    Only owners/managers can do this.
    """
    if request.user.role not in ("owner", "manager"):
        raise HttpError(403, "Seuls les propriétaires et gérants peuvent modifier des utilisateurs.")

    user = core_services.update_shop_user(
        shop=request.user.shop,
        user_id=user_id,
        email=payload.email,
        role=payload.role,
        is_active=payload.is_active,
    )
    return user


@router.delete("/users/{user_id}", response={204: None})
def delete_user(request, user_id: int):
    """
    Remove a user from the shop.
    Only owners can delete users.
    """
    if request.user.role != "owner":
        raise HttpError(403, "Seul le propriétaire peut supprimer des utilisateurs.")

    core_services.delete_shop_user(
        shop=request.user.shop,
        user_id=user_id,
    )
    return 204, None
