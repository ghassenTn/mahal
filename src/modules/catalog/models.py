from django.db import models

from src.modules.core.models import TenantAwareModel


# ---------------------------------------------------------------------------
# Category
# ---------------------------------------------------------------------------
class Category(TenantAwareModel):
    """Product category (e.g. Phones, Accessories, Tablets)."""

    class ProductType(models.TextChoices):
        STANDARD = "standard", "Standard"
        SERIALIZED = "serialized", "Serialized"

    name = models.CharField(max_length=100)
    description = models.TextField(blank=True, default="")
    product_type = models.CharField(
        max_length=20,
        choices=ProductType.choices,
        default=ProductType.STANDARD,
        help_text="Determines whether products in this category are tracked by quantity (standard) or by serial number / IMEI (serialized).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_category_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# Brand
# ---------------------------------------------------------------------------
class Brand(TenantAwareModel):
    """Product brand (e.g. Apple, Samsung, Xiaomi)."""

    name = models.CharField(max_length=100)
    categories = models.ManyToManyField(
        Category,
        related_name="brands",
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_brand_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# ProductModel
# ---------------------------------------------------------------------------
class ProductModel(TenantAwareModel):
    """A specific model of a brand (e.g. iPhone 15 Pro, Galaxy S24)."""

    name = models.CharField(max_length=100)
    brand = models.ForeignKey(
        Brand,
        on_delete=models.CASCADE,
        related_name="product_models",
    )
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["brand__name", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "brand", "name"],
                name="unique_model_per_brand_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.brand.name} {self.name}"


# ---------------------------------------------------------------------------
# Product
# ---------------------------------------------------------------------------
class Product(TenantAwareModel):
    """
    The sellable product variant.

    A Product represents a distinct sellable item in the catalog, e.g.
    "iPhone 15 Pro 256 GB Black".

    * ``product_type = standard``  → quantity-based stock (accessories, cables …)
    * ``product_type = serialized`` → each unit tracked by IMEI/serial number
      (phones, tablets). Individual units live in the **inventory** module.
    """

    class ProductType(models.TextChoices):
        STANDARD = "standard", "Standard"
        SERIALIZED = "serialized", "Serialized"

    # --- identifiers ---
    barcode = models.CharField(max_length=50, blank=True, default="")
    name = models.CharField(max_length=255, blank=True, default="")

    # --- classification ---
    product_type = models.CharField(
        max_length=20,
        choices=ProductType.choices,
        default=ProductType.STANDARD,
    )
    product_model = models.ForeignKey(
        ProductModel,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )

    # --- pricing ---
    price = models.DecimalField(max_digits=10, decimal_places=2)
    cost_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Purchase / cost price (used to calculate margin).",
    )

    # --- tax codes ---
    sale_tax = models.ForeignKey(
        "comptabilite.Tax",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products_sale",
        help_text="TVA à la vente (Collectée). Utilisée pour les factures de vente / POS.",
    )
    purchase_tax = models.ForeignKey(
        "comptabilite.Tax",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products_purchase",
        help_text="TVA à l'achat (Déductible). Utilisée pour les factures fournisseur.",
    )

    # --- attributes ---
    color = models.CharField(max_length=50, blank=True, default="")
    ram = models.CharField(max_length=20, blank=True, default="")
    storage = models.CharField(max_length=20, blank=True, default="")

    # --- media ---
    image = models.ImageField(
        upload_to="products/images/",
        blank=True,
        null=True,
    )

    # --- soft delete (trash) ---
    trashed_at = models.DateTimeField(
        null=True,
        blank=True,
        default=None,
        help_text="When set, the product is in the trash bin.",
    )

    # --- timestamps ---
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["barcode"], name="product_barcode_idx"),
            models.Index(fields=["name"], name="product_name_idx"),
            models.Index(fields=["product_type"], name="product_type_idx"),
            models.Index(fields=["product_model", "name"], name="product_model_name_idx"),
            models.Index(fields=["category", "name"], name="product_cat_name_idx"),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "barcode"],
                name="unique_barcode_per_shop",
                condition=models.Q(barcode__gt=""),
            ),
        ]

    def __str__(self) -> str:
        return self.name or self.barcode

    @property
    def is_serialized(self) -> bool:
        """Whether this product requires IMEI / serial-number tracking."""
        return self.product_type == self.ProductType.SERIALIZED
