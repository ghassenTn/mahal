"""
JWT authentication backend for GSM OS.

Provides:
* ``JWTAuth`` — a Ninja ``HttpBearer`` authenticator for protected endpoints.
* ``create_token_pair`` — generate access + refresh tokens for a user.
* ``refresh_access_token`` — exchange a refresh token for a new access token.

Tokens are signed with ``settings.SECRET_KEY`` (HS256).
"""

from datetime import datetime, timedelta, timezone

import jwt
from django.conf import settings

from src.modules.core.models import User

# ---------------------------------------------------------------------------
# Config  (override via settings.JWT_* if needed)
# ---------------------------------------------------------------------------
ACCESS_TOKEN_LIFETIME = getattr(
    settings, "JWT_ACCESS_TOKEN_LIFETIME", timedelta(minutes=15)
)
REFRESH_TOKEN_LIFETIME = getattr(
    settings, "JWT_REFRESH_TOKEN_LIFETIME", timedelta(days=7)
)
ALGORITHM = "HS256"
SECRET = settings.SECRET_KEY


# ---------------------------------------------------------------------------
# Token helpers
# ---------------------------------------------------------------------------
def _encode(payload: dict) -> str:
    return jwt.encode(payload, SECRET, algorithm=ALGORITHM)


def _decode(token: str) -> dict:
    return jwt.decode(token, SECRET, algorithms=[ALGORITHM])


def create_token_pair(user: User, *, shop_id: int | None = None) -> dict[str, str]:
    """Return ``{"access": "...", "refresh": "..."}`` for the given user.

    ``shop_id`` is embedded in the access token so that the active-shop
    context travels with the token instead of being persisted on the User
    row (which caused session-bleed between browser tabs).
    """
    now = datetime.now(timezone.utc)

    # Resolve shop_id: explicit arg > user.shop_id > None
    _shop_id = shop_id if shop_id is not None else getattr(user, "shop_id", None)

    access_payload = {
        "user_id": user.id,
        "shop_id": _shop_id,
        "type": "access",
        "iat": now,
        "exp": now + ACCESS_TOKEN_LIFETIME,
    }
    refresh_payload = {
        "user_id": user.id,
        "shop_id": _shop_id,
        "type": "refresh",
        "iat": now,
        "exp": now + REFRESH_TOKEN_LIFETIME,
    }

    return {
        "access": _encode(access_payload),
        "refresh": _encode(refresh_payload),
    }


def refresh_access_token(refresh_token: str) -> str:
    """Validate a refresh token and return a new access token."""
    try:
        payload = _decode(refresh_token)
    except jwt.ExpiredSignatureError:
        raise ValueError("Refresh token has expired.")
    except jwt.InvalidTokenError:
        raise ValueError("Invalid refresh token.")

    if payload.get("type") != "refresh":
        raise ValueError("Token is not a refresh token.")

    user_id = payload.get("user_id")
    shop_id = payload.get("shop_id")
    try:
        user = User.objects.get(id=user_id, is_active=True)
    except User.DoesNotExist:
        raise ValueError("User not found or inactive.")

    now = datetime.now(timezone.utc)
    access_payload = {
        "user_id": user.id,
        "shop_id": shop_id,
        "type": "access",
        "iat": now,
        "exp": now + ACCESS_TOKEN_LIFETIME,
    }
    return _encode(access_payload)


# ---------------------------------------------------------------------------
# Ninja Authenticator
# ---------------------------------------------------------------------------
from ninja.security import HttpBearer

from src.modules.core.models import Shop, ShopMembership


class JWTAuth(HttpBearer):
    """
    Authenticate requests via ``Authorization: Bearer <access_token>``.

    The JWT carries ``shop_id`` so that the active-shop context is
    per-token (no session bleed between browser tabs).  The user's role
    is resolved from ``ShopMembership`` — the single source of truth —
    rather than from the (deprecated) ``User.role`` column.
    """

    def authenticate(self, request, token: str):
        try:
            payload = _decode(token)
        except jwt.ExpiredSignatureError:
            return None
        except jwt.InvalidTokenError:
            return None

        if payload.get("type") != "access":
            return None

        user_id = payload.get("user_id")
        shop_id = payload.get("shop_id")

        try:
            user = User.objects.get(id=user_id, is_active=True)
        except User.DoesNotExist:
            return None

        # ── Resolve active shop & role from JWT + membership ──
        if shop_id:
            try:
                membership = (
                    ShopMembership.objects
                    .select_related("shop")
                    .get(user_id=user_id, shop_id=shop_id)
                )
            except ShopMembership.DoesNotExist:
                return None  # user lost access to this shop

            # Attach in-memory (never saved) — every endpoint that reads
            # request.user.shop / request.user.role gets JWT-derived values.
            user.shop = membership.shop
            user.role = membership.role
        else:
            user.shop = None
            user.role = "cashier"

        # Make user available as request.user for downstream code
        request.user = user
        return user
