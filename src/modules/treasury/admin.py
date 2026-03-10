from django.contrib import admin

from src.modules.treasury.models import (
    CashMovement,
    CashSession,
    Expense,
    ExpenseCategory,
    FinancialAccount,
    FundTransfer,
)


@admin.register(FinancialAccount)
class FinancialAccountAdmin(admin.ModelAdmin):
    list_display = ("name", "account_type", "balance", "is_default", "is_active", "shop")
    list_filter = ("shop", "account_type", "is_active")
    search_fields = ("name",)


@admin.register(CashSession)
class CashSessionAdmin(admin.ModelAdmin):
    list_display = (
        "id", "account", "status", "opening_amount", "expected_amount",
        "counted_amount", "discrepancy", "opened_by", "opened_at", "closed_at",
    )
    list_filter = ("shop", "status", "account")
    search_fields = ("notes",)
    readonly_fields = ("expected_amount", "discrepancy")


@admin.register(CashMovement)
class CashMovementAdmin(admin.ModelAdmin):
    list_display = ("id", "session", "movement_type", "amount", "reason", "performed_by", "created_at")
    list_filter = ("shop", "movement_type")
    search_fields = ("reason",)


@admin.register(FundTransfer)
class FundTransferAdmin(admin.ModelAdmin):
    list_display = ("id", "source", "destination", "amount", "performed_by", "created_at")
    list_filter = ("shop",)
    search_fields = ("reference", "notes")


@admin.register(ExpenseCategory)
class ExpenseCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "shop", "created_at")
    list_filter = ("shop",)
    search_fields = ("name",)


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = (
        "id", "date", "category", "description", "total_amount",
        "payment_source", "created_by", "shop",
    )
    list_filter = ("shop", "category", "payment_source", "date")
    search_fields = ("description", "reference")
