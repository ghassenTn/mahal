from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0001_initial"),
        ("achat", "0002_remove_purchase_received_at_purchase_paid_at_and_more"),
    ]

    operations = [
        # 1. Rename the model: StockLocation → Emplacement
        migrations.RenameModel(
            old_name="StockLocation",
            new_name="Emplacement",
        ),
        # 2. Rename the unique constraint
        migrations.RemoveConstraint(
            model_name="emplacement",
            name="unique_location_per_shop",
        ),
        migrations.AddConstraint(
            model_name="emplacement",
            constraint=models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_emplacement_per_shop",
            ),
        ),
    ]
