from django.contrib import admin

from src.modules.core.models import Shop, ShopMembership, User


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "subscription_status", "is_active", "trial_end", "created_at")
    list_filter = ("is_active", "subscription_status")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}
    readonly_fields = ("trial_start", "trial_end", "subscription_activated_at", "frozen_at", "created_at")
    actions = ["activate_subscription", "freeze_shops"]

    @admin.action(description="Activer l'abonnement (marquer comme payé)")
    def activate_subscription(self, request, queryset):
        from src.modules.core.services import activate_subscription
        count = 0
        for shop in queryset:
            activate_subscription(shop=shop)
            count += 1
        self.message_user(request, f"{count} boutique(s) activée(s).")

    @admin.action(description="Geler les boutiques sélectionnées")
    def freeze_shops(self, request, queryset):
        from src.modules.core.services import freeze_shop
        count = 0
        for shop in queryset:
            freeze_shop(shop=shop)
            count += 1
        self.message_user(request, f"{count} boutique(s) gelée(s).")


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("username", "email", "shop", "is_active")
    list_filter = ("is_active", "shop")
    search_fields = ("username", "email")


@admin.register(ShopMembership)
class ShopMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "shop", "role", "joined_at")
    list_filter = ("role", "shop")
    search_fields = ("user__username", "shop__name")
