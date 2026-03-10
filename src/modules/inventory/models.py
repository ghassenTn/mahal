from django.db import models

from src.modules.core.models import TenantAwareModel


# ---------------------------------------------------------------------------
# Emplacement
# ---------------------------------------------------------------------------
class Emplacement(TenantAwareModel):
    """
    A physical storage location (emplacement) within a shop.

    Every shop has at least two default emplacements: Dépôt (warehouse)
    and Magasin (storefront). Shops can create additional emplacements.
    """

    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, default="")
    is_default = models.BooleanField(
        default=False,
        help_text="Default emplacement for incoming stock.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_emplacement_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# Stock  (quantity-based — for standard products)
# ---------------------------------------------------------------------------
class Stock(TenantAwareModel):
    """
    Tracks the quantity of a **standard** product at a specific location.

    There is one Stock row per (shop, product, location) combination.
    For serialized products, use SerialUnit instead.
    """

    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="stock_entries",
    )
    location = models.ForeignKey(
        Emplacement,
        on_delete=models.CASCADE,
        related_name="stock_entries",
    )
    quantity = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name", "location__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "product", "location"],
                name="unique_stock_per_product_location",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.product.name} @ {self.location.name}: {self.quantity}"


# ---------------------------------------------------------------------------
# SerialUnit  (IMEI / serial-number tracking — for serialized products)
# ---------------------------------------------------------------------------
class SerialUnit(TenantAwareModel):
    """
    An individual unit of a **serialized** product, identified by a unique
    IMEI or serial number (e.g. a specific phone handset).
    """

    class Status(models.TextChoices):
        IN_STOCK = "in_stock", "In Stock"
        SOLD = "sold", "Sold"
        RETURNED = "returned", "Returned"
        RETURNED_SAV = "returned_sav", "Returned SAV"
        DEFECTIVE = "defective", "Defective"

    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="serial_units",
    )
    serial_number = models.CharField(max_length=100)
    location = models.ForeignKey(
        Emplacement,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="serial_units",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_STOCK,
    )
    cost_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Purchase cost for this individual unit.",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name", "serial_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "serial_number"],
                name="unique_serial_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["serial_number"], name="serial_number_idx"),
            models.Index(fields=["status"], name="serial_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.product.name} — SN: {self.serial_number}"


# ---------------------------------------------------------------------------
# StockMovement  (audit log for all stock changes)
# ---------------------------------------------------------------------------
class StockMovement(TenantAwareModel):
    """
    An immutable audit record of every stock change.

    Movement types:
    * ``purchase``    — stock received from a supplier
    * ``sale``        — stock sold to a customer
    * ``transfer``    — stock moved between locations
    * ``adjustment``  — manual correction (inventory count)
    * ``return``      — stock returned by a customer
    """

    class MovementType(models.TextChoices):
        PURCHASE = "purchase", "Purchase"
        SALE = "sale", "Sale"
        TRANSFER = "transfer", "Transfer"
        ADJUSTMENT = "adjustment", "Adjustment"
        RETURN = "return", "Return"

    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.CASCADE,
        related_name="stock_movements",
    )
    movement_type = models.CharField(
        max_length=20,
        choices=MovementType.choices,
    )
    quantity = models.IntegerField(
        help_text="Positive = stock in, Negative = stock out.",
    )
    from_location = models.ForeignKey(
        Emplacement,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements_out",
    )
    to_location = models.ForeignKey(
        Emplacement,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements_in",
    )
    serial_unit = models.ForeignKey(
        SerialUnit,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="movements",
        help_text="Linked serial unit (for serialized products).",
    )
    reference = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="External reference (e.g. invoice number, PO number).",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["movement_type"], name="movement_type_idx"),
            models.Index(fields=["product", "created_at"], name="movement_product_date_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.movement_type} — {self.product.name} x{self.quantity}"
