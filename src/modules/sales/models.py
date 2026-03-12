from django.db import models

from src.modules.core.models import TenantAwareModel


# ---------------------------------------------------------------------------
# Customer
# ---------------------------------------------------------------------------
class Customer(TenantAwareModel):
    """
    An optional customer record.

    Walk-in sales can leave customer blank on the Sale. Named customers
    enable purchase history, credit tracking, and repair linking.
    """

    class ContactType(models.TextChoices):
        COMPANY = "company", "Société"
        INDIVIDUAL = "individual", "Particulier"

    class CustomerType(models.TextChoices):
        PASSAGER = "passager", "Passager"
        REGULIER = "regulier", "Régulier"
        REVENDEUR = "revendeur", "Revendeur"

    class Title(models.TextChoices):
        MR = "mr", "M."
        MRS = "mrs", "Mme"
        DR = "dr", "Dr."
        PROF = "prof", "Prof."

    class Language(models.TextChoices):
        FR = "fr", "Français"
        EN = "en", "English"
        AR = "ar", "العربية"

    # 1. Identification & Contact Info
    contact_type = models.CharField(max_length=20, choices=ContactType.choices, default=ContactType.INDIVIDUAL)
    customer_type = models.CharField(max_length=20, choices=CustomerType.choices, default=CustomerType.PASSAGER)
    name = models.CharField(max_length=200, help_text="Full name or Company name")
    cin = models.CharField(max_length=20, blank=True, default="", help_text="National ID (CIN)")
    title = models.CharField(max_length=10, choices=Title.choices, blank=True, default="")
    job_position = models.CharField(max_length=100, blank=True, default="")
    parent_company = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="employees"
    )

    # Address (Primary)
    street = models.CharField(max_length=255, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    state = models.CharField(max_length=100, blank=True, default="")
    zip_code = models.CharField(max_length=20, blank=True, default="")
    country = models.CharField(max_length=100, blank=True, default="")

    # Communication
    email = models.EmailField(blank=True, default="")
    phone = models.CharField(max_length=30, blank=True, default="", help_text="Landline or primary phone")
    mobile = models.CharField(max_length=30, blank=True, default="")
    website = models.URLField(blank=True, default="")
    language = models.CharField(max_length=10, choices=Language.choices, default=Language.FR)

    # 2. Sales & Purchases
    salesperson = models.ForeignKey(
        "core.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="managed_customers"
    )
    payment_terms = models.CharField(max_length=50, blank=True, default="", help_text="e.g., 30_days, immediate")
    pricelist = models.CharField(max_length=50, blank=True, default="", help_text="e.g., standard, vip, wholesale")
    customer_reference = models.CharField(max_length=100, blank=True, default="", help_text="Internal or external ID")

    # 3. Accounting
    bank_account = models.CharField(max_length=100, blank=True, default="", help_text="RIB/IBAN")
    fiscal_position = models.CharField(max_length=100, blank=True, default="", help_text="e.g., normal, exempt")
    accounting_notes = models.TextField(blank=True, default="")

    # 4. Internal Notes
    notes = models.TextField(blank=True, default="")
    alert_message = models.CharField(max_length=255, blank=True, default="", help_text="Warning or blocking message during sales")

    # Existing fields
    credit_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Store credit (Avoir) available for the customer.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "phone"],
                name="unique_customer_phone_per_shop",
                condition=models.Q(phone__gt=""),
            ),
        ]
        indexes = [
            models.Index(fields=["name"], name="customer_name_idx"),
            models.Index(fields=["phone"], name="customer_phone_idx"),
        ]

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# CustomerAddress
# ---------------------------------------------------------------------------
class CustomerAddress(TenantAwareModel):
    """
    Secondary addresses for a customer (Billing, Shipping, Other).
    """

    class AddressType(models.TextChoices):
        BILLING = "billing", "Facturation"
        SHIPPING = "shipping", "Livraison"
        OTHER = "other", "Autre"

    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="addresses")
    address_type = models.CharField(max_length=20, choices=AddressType.choices, default=AddressType.OTHER)
    name = models.CharField(max_length=200, help_text="Contact name for this address")
    
    street = models.CharField(max_length=255, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    state = models.CharField(max_length=100, blank=True, default="")
    zip_code = models.CharField(max_length=20, blank=True, default="")
    country = models.CharField(max_length=100, blank=True, default="")
    
    phone = models.CharField(max_length=30, blank=True, default="")
    email = models.EmailField(blank=True, default="")

    class Meta:
        ordering = ["-id"]

    def __str__(self) -> str:
        return f"{self.get_address_type_display()} - {self.name}"


# ---------------------------------------------------------------------------
# Sale  (Invoice / POS Transaction)
# ---------------------------------------------------------------------------
class Sale(TenantAwareModel):
    """
    A sales transaction (invoice).

    Lifecycle:  ``draft`` → ``completed`` → optionally ``returned``.

    * **draft** — the POS cart, items being added.
    * **completed** — sale finalised, stock deducted, payments recorded.
    * **returned** — fully returned / voided (stock restored).
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        COMPLETED = "completed", "Completed"
        RETURNED = "returned", "Returned"

    # --- header ---
    invoice_number = models.CharField(
        max_length=50,
        help_text="Auto-generated per shop (e.g. INV-00001).",
    )
    customer = models.ForeignKey(
        Customer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )

    # --- totals ---
    subtotal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Sum of item totals before discount.",
    )
    discount_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Flat discount on the whole sale.",
    )
    total = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="subtotal − discount_amount.",
    )

    # --- metadata ---
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales",
    )
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "invoice_number"],
                name="unique_invoice_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["invoice_number"], name="sale_invoice_idx"),
            models.Index(fields=["status"], name="sale_status_idx"),
            models.Index(fields=["created_at"], name="sale_created_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.invoice_number} — {self.total}"


# ---------------------------------------------------------------------------
# SaleItem  (line item)
# ---------------------------------------------------------------------------
class SaleItem(TenantAwareModel):
    """
    A single line on an invoice.

    * For **standard** products ``quantity`` can be > 1.
    * For **serialized** products ``quantity`` is always 1 and
      ``serial_unit`` links to the specific IMEI.
    """

    sale = models.ForeignKey(
        Sale,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.PROTECT,
        related_name="sale_items",
    )
    serial_unit = models.ForeignKey(
        "inventory.SerialUnit",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sale_items",
        help_text="Linked IMEI/SN (for serialized products).",
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Price at time of sale (snapshot).",
    )
    discount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Per-item discount.",
    )
    total = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="(unit_price × quantity) − discount.",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity}"


# ---------------------------------------------------------------------------
# Payment
# ---------------------------------------------------------------------------
class Payment(TenantAwareModel):
    """
    A payment against a Sale. Supports split payments
    (e.g. part cash + part card).
    """

    class Method(models.TextChoices):
        CASH = "cash", "Cash"
        CARD = "card", "Card"
        CHECK = "check", "Check"
        MOBILE = "mobile", "Mobile Payment"
        CREDIT = "credit", "Credit (Deferred)"
        REFUND = "refund", "Refund"
        VOUCHER = "voucher", "Voucher (Avoir)"

    sale = models.ForeignKey(
        Sale,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    method = models.CharField(
        max_length=20,
        choices=Method.choices,
        default=Method.CASH,
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reference = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Check number, transaction ID, etc.",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.method} — {self.amount}"


# ---------------------------------------------------------------------------
# StoreCreditVoucher  (Bon d'Avoir)
# ---------------------------------------------------------------------------
class StoreCreditVoucher(TenantAwareModel):
    """
    A printed/digital voucher generated when items are returned via
    "Créer un Avoir".  Works for **anonymous** and named customers alike.

    Lifecycle:
      1. Generated with a unique ``code``, ``amount``, and ``remaining_balance``.
      2. Customer (or cashier) presents the code at a future sale.
      3. The code is validated, the applicable amount (min of remaining and sale total)
         is deducted from ``remaining_balance``.  A ``voucher`` payment is recorded.
      4. When ``remaining_balance`` reaches 0, ``is_used`` is set to True.
    """

    code = models.CharField(
        max_length=20,
        unique=True,
        help_text="Unique voucher code, e.g. AV-8X9P.",
    )
    original_sale = models.ForeignKey(
        Sale,
        on_delete=models.PROTECT,
        related_name="vouchers_issued",
        help_text="The sale/invoice that was (partially) returned.",
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Original credit value of this voucher.",
    )
    remaining_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Current remaining balance (decreases with each partial redemption).",
    )
    is_used = models.BooleanField(
        default=False,
        help_text="Fully consumed (remaining_balance == 0).",
    )
    used_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp of the last (or final) redemption.",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["code"], name="voucher_code_idx"),
        ]

    def __str__(self) -> str:
        status = "ÉPUISÉ" if self.is_used else f"SOLDE {self.remaining_balance} DT"
        return f"{self.code} — {self.amount} DT ({status})"
