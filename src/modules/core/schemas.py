from datetime import datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


class LoginIn(Schema):
    shop_code: str
    username: str
    password: str


class RegisterIn(Schema):
    username: str
    password: str
    shop_name: str


class TokenOut(Schema):
    access: str
    refresh: str


class RegisterTokenOut(Schema):
    """Returned on register — includes the shop code."""
    access: str
    refresh: str
    shop_code: str


class RefreshIn(Schema):
    refresh: str


class AccessOut(Schema):
    access: str


class UserOut(Schema):
    id: int
    username: str
    role: str
    shop_id: int | None
    shop_name: str | None
    shop_code: str | None
    subscription_status: str | None
    trial_days_remaining: int
    can_create_data: bool

    @staticmethod
    def resolve_role(obj) -> str:
        # role is set in-memory by JWTAuth from ShopMembership
        return getattr(obj, "role", "cashier")

    @staticmethod
    def resolve_shop_name(obj) -> str | None:
        return obj.shop.name if obj.shop else None

    @staticmethod
    def resolve_shop_code(obj) -> str | None:
        return obj.shop.code if obj.shop else None

    @staticmethod
    def resolve_subscription_status(obj) -> str | None:
        return obj.shop.subscription_status if obj.shop else None

    @staticmethod
    def resolve_trial_days_remaining(obj) -> int:
        return obj.shop.trial_days_remaining if obj.shop else 0

    @staticmethod
    def resolve_can_create_data(obj) -> bool:
        return obj.shop.can_create_data if obj.shop else False


# ---------------------------------------------------------------------------
# Shop schemas
# ---------------------------------------------------------------------------
class ShopOut(Schema):
    id: int
    name: str
    slug: str
    code: str
    role: str  # user's role in this shop (from membership)


class ShopCreateIn(Schema):
    name: str


class ShopSwitchOut(Schema):
    """Returned after switching shop — includes new tokens."""
    access: str
    refresh: str
    shop: ShopOut


# ---------------------------------------------------------------------------
# Settings schemas
# ---------------------------------------------------------------------------
class ShopSettingsOut(Schema):
    purchase_workflow: str  # "simplified" | "classic"
    active_payment_methods: list[str]
    icon: Optional[str] = None  # URL to the shop icon image
    trash_enabled: bool
    tabs_enabled: bool
    rs_enabled: bool
    rs_default_rate: Decimal
    comptabilite_enabled: bool
    sav_enabled: bool
    tva_enabled: bool
    tva_rates: list[float]
    tva_default_rate: Decimal
    timbre_fiscal_enabled: bool
    timbre_fiscal_amount: Decimal
    currency: str
    # Company identity (for invoices / PDF)
    shop_name: str = ""
    company_address: str = ""
    company_phone: str = ""
    matricule_fiscal: str = ""
    rc_number: str = ""
    rib: str = ""

    @staticmethod
    def resolve_shop_name(obj) -> str:
        return obj.name

    @staticmethod
    def resolve_icon(obj) -> Optional[str]:
        if obj.icon:
            return obj.icon.url
        return None


class ShopSettingsIn(Schema):
    purchase_workflow: Optional[str] = None
    active_payment_methods: Optional[list[str]] = None
    trash_enabled: Optional[bool] = None
    tabs_enabled: Optional[bool] = None
    rs_enabled: Optional[bool] = None
    rs_default_rate: Optional[Decimal] = None
    comptabilite_enabled: Optional[bool] = None
    sav_enabled: Optional[bool] = None
    tva_enabled: Optional[bool] = None
    tva_rates: Optional[list[float]] = None
    tva_default_rate: Optional[Decimal] = None
    timbre_fiscal_enabled: Optional[bool] = None
    timbre_fiscal_amount: Optional[Decimal] = None
    currency: Optional[str] = None
    # Company identity
    company_address: Optional[str] = None
    company_phone: Optional[str] = None
    matricule_fiscal: Optional[str] = None
    rc_number: Optional[str] = None
    rib: Optional[str] = None


# ---------------------------------------------------------------------------
# User management schemas
# ---------------------------------------------------------------------------
VALID_ROLES = ["owner", "manager", "cashier"]


class ShopMemberOut(Schema):
    """A user within the current shop context."""
    id: int
    username: str
    email: str
    role: str
    is_active: bool
    date_joined: datetime

    @staticmethod
    def resolve_email(obj) -> str:
        return obj.email or ""

    @staticmethod
    def resolve_role(obj) -> str:
        # Prefer the annotated membership_role (single source of truth)
        return getattr(obj, "membership_role", None) or getattr(obj, "role", "cashier")


class CreateUserIn(Schema):
    username: str
    password: str
    email: str = ""
    role: str = "cashier"


class UpdateUserIn(Schema):
    email: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None


# ---------------------------------------------------------------------------
# Subscription schemas
# ---------------------------------------------------------------------------
class SubscriptionOut(Schema):
    subscription_status: str  # "trial" | "active" | "expired" | "frozen"
    trial_days_remaining: int
    trial_end: Optional[str] = None
    trial_start: Optional[str] = None
    can_create_data: bool
    frozen_at: Optional[str] = None
