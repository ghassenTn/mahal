"""
URL configuration for a_main_app project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.core.exceptions import ValidationError as DjangoValidationError
from django.urls import path
from ninja import NinjaAPI
from ninja.errors import ValidationError as NinjaValidationError

from src.modules.core.auth import JWTAuth

api = NinjaAPI(
    title="GSM OS API",
    version="1.0.0",
    auth=JWTAuth(),  # JWT auth (all endpoints require Bearer token)
)


# ---------------------------------------------------------------------------
# Global exception handler: catch Django ValidationError → 400 JSON response
# ---------------------------------------------------------------------------
@api.exception_handler(DjangoValidationError)
def django_validation_error_handler(request, exc: DjangoValidationError):
    if hasattr(exc, "message_dict"):
        detail = exc.message_dict
    else:
        detail = exc.messages
    return api.create_response(request, {"detail": detail}, status=400)


# ---------------------------------------------------------------------------
# Register module routers
# ---------------------------------------------------------------------------
from src.modules.core.api import router as auth_router
from src.modules.catalog.api import router as catalog_router
from src.modules.inventory.api import router as inventory_router
from src.modules.sales.api import router as sales_router
from src.modules.achat.api import router as achat_router
from src.modules.dashboard.api import router as dashboard_router
from src.modules.treasury.api import router as treasury_router
from src.modules.comptabilite.api import router as comptabilite_router
from src.modules.sav.api import router as sav_router

api.add_router("/auth/", auth_router)
api.add_router("/catalog/", catalog_router)
api.add_router("/inventory/", inventory_router)
api.add_router("/sales/", sales_router)
api.add_router("/achat/", achat_router)
api.add_router("/dashboard/", dashboard_router)
api.add_router("/treasury/", treasury_router)
api.add_router("/comptabilite/", comptabilite_router)
api.add_router("/sav/", sav_router)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", api.urls),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
