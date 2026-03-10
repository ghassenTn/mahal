"""
Subscription middleware — blocks write operations when the shop's trial/subscription
has expired or is frozen.

Read operations (GET, HEAD, OPTIONS) are always allowed so the user can still
view their existing data and download PDFs.

NOTE: Django Ninja's JWTAuth sets request.user AFTER middleware runs, so we
decode the JWT token directly from the Authorization header here.
"""

from django.http import JsonResponse

from src.modules.core.models import SubscriptionStatus, User


# Paths that are always allowed regardless of subscription status.
EXEMPT_PREFIXES = (
    "/api/auth/login",
    "/api/auth/refresh",
    "/api/auth/register",
    "/api/auth/me",
    "/api/auth/subscription",
    "/api/auth/shops",
    "/api/auth/settings",
    "/api/auth/users",
    "/admin/",
)

# HTTP methods considered "read-only"
READ_METHODS = {"GET", "HEAD", "OPTIONS"}


class SubscriptionGuardMiddleware:
    """
    Django middleware that checks subscription status on every write request.
    Decodes the JWT token directly to find the user/shop before Ninja auth runs.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Let read-only methods pass through
        if request.method in READ_METHODS:
            return self.get_response(request)

        # Let non-API requests pass
        if not request.path.startswith("/api/"):
            return self.get_response(request)

        # Let exempt paths pass
        if any(request.path.startswith(prefix) for prefix in EXEMPT_PREFIXES):
            return self.get_response(request)

        # Extract JWT token from Authorization header
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if not auth_header.startswith("Bearer "):
            # No token = unauthenticated, let Ninja handle the 401
            return self.get_response(request)

        token = auth_header[7:]  # Strip "Bearer "

        try:
            from src.modules.core.auth import _decode
            payload = _decode(token)
        except Exception:
            # Invalid token, let Ninja handle it
            return self.get_response(request)

        if payload.get("type") != "access":
            return self.get_response(request)

        user_id = payload.get("user_id")
        if not user_id:
            return self.get_response(request)

        try:
            user = User.objects.select_related("shop").get(id=user_id, is_active=True)
        except User.DoesNotExist:
            return self.get_response(request)

        shop = user.shop
        if shop is None:
            return self.get_response(request)

        # Auto-transition: trial → expired
        if (
            shop.subscription_status == SubscriptionStatus.TRIAL
            and shop.is_trial_expired
        ):
            shop.subscription_status = SubscriptionStatus.EXPIRED
            shop.save(update_fields=["subscription_status"])

        # Block writes for expired/frozen shops
        if shop.subscription_status in (
            SubscriptionStatus.EXPIRED,
            SubscriptionStatus.FROZEN,
        ):
            return JsonResponse(
                {
                    "detail": (
                        "Votre essai gratuit est terminé. "
                        "Veuillez activer votre abonnement pour continuer."
                    ),
                    "code": "subscription_required",
                    "subscription_status": shop.subscription_status,
                },
                status=402,  # Payment Required
            )

        return self.get_response(request)
