from django.contrib import admin

from src.modules.sav.models import Reparation, ReparationStatusHistory


@admin.register(Reparation)
class ReparationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "client_name",
        "device_brand",
        "device_model",
        "status",
        "priority",
        "technician",
        "estimated_cost",
        "final_cost",
        "is_paid",
        "shop",
        "created_at",
    )
    list_filter = ("status", "priority", "is_paid", "shop")
    search_fields = (
        "client_name",
        "client_phone",
        "device_brand",
        "device_model",
        "device_serial",
        "issue_description",
        "technician",
    )
    readonly_fields = ("created_at", "updated_at")
    raw_id_fields = ("customer", "shop")


@admin.register(ReparationStatusHistory)
class ReparationStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ("reparation", "old_status", "new_status", "changed_by", "changed_at")
    list_filter = ("new_status",)
    readonly_fields = ("changed_at",)
    raw_id_fields = ("reparation", "shop")
