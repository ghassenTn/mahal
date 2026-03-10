"""
Management command to seed the default plan comptable for all shops.

Usage:
    python manage.py seed_plan_comptable          # All shops
    python manage.py seed_plan_comptable --shop-id 1  # Specific shop
"""

from django.core.management.base import BaseCommand

from src.modules.core.models import Shop
from src.modules.comptabilite.services import seed_plan_comptable


class Command(BaseCommand):
    help = "Seed the default Plan Comptable Général (chart of accounts) for shops."

    def add_arguments(self, parser):
        parser.add_argument(
            "--shop-id",
            type=int,
            default=None,
            help="Seed only for a specific shop ID.",
        )

    def handle(self, *args, **options):
        shop_id = options["shop_id"]

        if shop_id:
            shops = Shop.objects.filter(id=shop_id)
            if not shops.exists():
                self.stderr.write(f"Shop with ID {shop_id} not found.")
                return
        else:
            shops = Shop.objects.filter(
                is_active=True, comptabilite_enabled=True
            )

        for shop in shops:
            self.stdout.write(f"Seeding plan comptable for: {shop.name} ...")
            seed_plan_comptable(shop=shop)
            self.stdout.write(self.style.SUCCESS(f"  ✓ Done ({shop.name})"))

        self.stdout.write(self.style.SUCCESS("Seeding complete."))
