from django.contrib import admin

from src.modules.inventory.models import (
    Emplacement,
    SerialUnit,
    Stock,
    StockMovement,
)


@admin.register(Emplacement)
class EmplacementAdmin(admin.ModelAdmin):
    list_display = ("name", "shop", "is_default", "created_at")
    list_filter = ("shop", "is_default")
    search_fields = ("name",)


@admin.register(Stock)
class StockAdmin(admin.ModelAdmin):
    list_display = ("product", "location", "quantity", "shop", "updated_at")
    list_filter = ("shop", "location")
    search_fields = ("product__name",)


@admin.register(SerialUnit)
class SerialUnitAdmin(admin.ModelAdmin):
    list_display = (
        "serial_number",
        "product",
        "location",
        "status",
        "shop",
        "cost_price",
        "created_at",
    )
    list_filter = ("shop", "status", "location")
    search_fields = ("serial_number", "product__name")


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = (
        "product",
        "movement_type",
        "quantity",
        "from_location",
        "to_location",
        "shop",
        "created_at",
    )
    list_filter = ("shop", "movement_type")
    search_fields = ("product__name", "reference")
