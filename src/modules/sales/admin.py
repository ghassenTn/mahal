from django.contrib import admin

from src.modules.sales.models import Customer, Payment, Sale, SaleItem, StoreCreditVoucher


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "email", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name", "phone", "email")


class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 0
    readonly_fields = ("product", "serial_unit", "quantity", "unit_price", "discount", "total")


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ("method", "amount", "reference", "created_at")


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = (
        "invoice_number",
        "customer",
        "status",
        "total",
        "shop",
        "created_by",
        "created_at",
    )
    list_filter = ("shop", "status")
    search_fields = ("invoice_number", "customer__name")
    inlines = [SaleItemInline, PaymentInline]


@admin.register(SaleItem)
class SaleItemAdmin(admin.ModelAdmin):
    list_display = ("sale", "product", "serial_unit", "quantity", "unit_price", "total", "shop")
    list_filter = ("shop",)
    search_fields = ("product__name", "serial_unit__serial_number")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("sale", "method", "amount", "reference", "shop", "created_at")
    list_filter = ("shop", "method")
    search_fields = ("sale__invoice_number", "reference")


@admin.register(StoreCreditVoucher)
class StoreCreditVoucherAdmin(admin.ModelAdmin):
    list_display = ("code", "amount", "remaining_balance", "is_used", "original_sale", "shop", "created_at")
    list_filter = ("shop", "is_used")
    search_fields = ("code", "original_sale__invoice_number")
    readonly_fields = ("code", "original_sale", "amount", "remaining_balance", "created_at")
