from django.contrib import admin

from src.modules.achat.models import Purchase, PurchaseItem, Supplier


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "email", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name", "phone", "email")


class PurchaseItemInline(admin.TabularInline):
    model = PurchaseItem
    extra = 0
    readonly_fields = ("total_cost",)


@admin.register(Purchase)
class PurchaseAdmin(admin.ModelAdmin):
    list_display = ("reference", "supplier", "status", "total_cost", "shop", "created_at")
    list_filter = ("shop", "status")
    search_fields = ("reference", "supplier__name")
    inlines = [PurchaseItemInline]
    readonly_fields = ("reference", "total_cost", "validated_at", "paid_at")


@admin.register(PurchaseItem)
class PurchaseItemAdmin(admin.ModelAdmin):
    list_display = ("purchase", "product", "quantity", "unit_cost", "total_cost")
    list_filter = ("shop",)
    search_fields = ("purchase__reference", "product__name")
