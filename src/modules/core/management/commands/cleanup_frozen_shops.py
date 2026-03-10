"""
Management command to clean up frozen shops whose retention period has expired.

Usage:
    python manage.py cleanup_frozen_shops

Recommended to run as a daily cron job:
    0 3 * * * cd /path/to/project && python manage.py cleanup_frozen_shops

Also handles transitioning expired trials to frozen status.
"""
from django.core.management.base import BaseCommand
from django.utils import timezone

from src.modules.core.models import Shop, SubscriptionStatus, FROZEN_RETENTION_DAYS
from src.modules.core.services import cleanup_frozen_shops, freeze_shop


class Command(BaseCommand):
    help = "Clean up frozen shops past their retention period and freeze expired trials."

    def handle(self, *args, **options):
        # Step 1: Transition expired trials → frozen
        expired_trials = Shop.objects.filter(
            subscription_status=SubscriptionStatus.TRIAL,
            trial_end__lte=timezone.now(),
        )
        frozen_count = 0
        for shop in expired_trials:
            # First mark as expired, then freeze
            shop.subscription_status = SubscriptionStatus.EXPIRED
            shop.save(update_fields=["subscription_status"])
            freeze_shop(shop=shop)
            frozen_count += 1
            self.stdout.write(
                self.style.WARNING(f"  Frozen: {shop.name} (ID={shop.id})")
            )

        if frozen_count:
            self.stdout.write(
                self.style.WARNING(f"\n→ {frozen_count} shop(s) frozen (trial expired).")
            )

        # Step 2: Also freeze any shops that are "expired" but not yet frozen
        expired_shops = Shop.objects.filter(
            subscription_status=SubscriptionStatus.EXPIRED,
        )
        for shop in expired_shops:
            freeze_shop(shop=shop)
            frozen_count += 1
            self.stdout.write(
                self.style.WARNING(f"  Frozen: {shop.name} (ID={shop.id})")
            )

        # Step 3: Delete shops frozen for too long
        deleted_count = cleanup_frozen_shops()

        if deleted_count:
            self.stdout.write(
                self.style.ERROR(
                    f"\n→ {deleted_count} shop(s) deleted (frozen > {FROZEN_RETENTION_DAYS} days)."
                )
            )
        else:
            self.stdout.write(
                self.style.SUCCESS("No shops to delete.")
            )

        self.stdout.write(self.style.SUCCESS("Done."))
