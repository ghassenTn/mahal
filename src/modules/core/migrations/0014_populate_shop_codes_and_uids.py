"""
Data migration: populate Shop.code and User.uid for existing records.
"""
import random
import string

from django.db import migrations


def generate_shop_code():
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


def populate_codes_and_uids(apps, schema_editor):
    Shop = apps.get_model("core", "Shop")
    User = apps.get_model("core", "User")

    # 1. Generate unique codes for all shops that don't have one
    used_codes = set(Shop.objects.exclude(code__isnull=True).exclude(code="").values_list("code", flat=True))
    for shop in Shop.objects.filter(code__isnull=True):
        code = generate_shop_code()
        while code in used_codes:
            code = generate_shop_code()
        used_codes.add(code)
        shop.code = code
        shop.save(update_fields=["code"])

    # 2. Generate uid for all users that don't have one
    for user in User.objects.filter(uid__isnull=True):
        shop_code = user.shop.code if user.shop_id else "SYSTEM"
        uid = f"{shop_code}_{user.username}"
        # Ensure uniqueness
        base_uid = uid
        counter = 1
        while User.objects.filter(uid=uid).exists():
            uid = f"{base_uid}_{counter}"
            counter += 1
        user.uid = uid
        user.save(update_fields=["uid"])


def reverse(apps, schema_editor):
    pass  # No reverse needed


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0013_shop_code_and_user_uid"),
    ]

    operations = [
        migrations.RunPython(populate_codes_and_uids, reverse),
    ]
