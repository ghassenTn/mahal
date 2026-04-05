from django.db import models

from src.modules.core.models import TenantAwareModel


# ---------------------------------------------------------------------------
# Supplier (Fournisseur)
# ---------------------------------------------------------------------------
class Supplier(TenantAwareModel):
    """
    A vendor / supplier from whom the shop purchases products.
    """

    name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30, blank=True, default="")
    email = models.EmailField(blank=True, default="")
    address = models.TextField(blank=True, default="")
    matricule_fiscal = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Matricule fiscal du fournisseur.",
    )
    rc_number = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Numéro du Registre de Commerce du fournisseur.",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_supplier_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["name"], name="supplier_name_idx"),
        ]

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# Purchase (Bon d'achat)
# ---------------------------------------------------------------------------
class Purchase(TenantAwareModel):
    """
    A purchase order / receipt from a supplier.

    Lifecycle:  ``draft`` → ``validated`` → ``paid``.

    * **draft**     — items being added / edited, nothing affects stock yet.
                      Can be modified and deleted.
    * **validated** — purchase confirmed: stock quantities increased for
                      standard products, serial units created for serialized
                      products, StockMovement audit records written.
                      Cannot be modified.
    * **paid**      — payment has been recorded for this purchase.
                      Cannot be modified.
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        VALIDATED = "validated", "Validated"
        PAID = "paid", "Paid"

    # --- header ---
    reference = models.CharField(
        max_length=50,
        help_text="Auto-generated per shop (e.g. PO-00001).",
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="purchases",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    location = models.ForeignKey(
        "inventory.Emplacement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="purchases",
        help_text="Destination emplacement for incoming stock.",
    )

    # --- totals ---
    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Sum of all item costs.",
    )

    # --- metadata ---
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="purchases",
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    payment_method = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Payment method key used when marking as paid.",
    )
    cheque_number = models.CharField(
        max_length=100, blank=True, default="",
        help_text="Cheque number (only when payment_method='cheque').",
    )
    cheque_due_date = models.DateField(
        null=True, blank=True,
        help_text="Cheque due date (only when payment_method='cheque').",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "reference"],
                name="unique_purchase_ref_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["reference"], name="purchase_ref_idx"),
            models.Index(fields=["status"], name="purchase_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.reference} — {self.total_cost}"


# ---------------------------------------------------------------------------
# PurchaseItem (ligne d'achat)
# ---------------------------------------------------------------------------
class PurchaseItem(TenantAwareModel):
    """
    A single line on a purchase order.

    * For **standard** products: ``quantity`` units at ``unit_cost`` each.
    * For **serialized** products: ``serial_numbers`` (JSON list of IMEIs)
      are provided. ``quantity`` is auto-set to ``len(serial_numbers)``.
    """

    purchase = models.ForeignKey(
        Purchase,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.PROTECT,
        related_name="purchase_items",
    )

    # --- pricing ---
    quantity = models.PositiveIntegerField(default=1)
    unit_cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Cost price per unit from the supplier.",
    )
    total_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="unit_cost × quantity.",
    )

    # --- serialized products ---
    serial_numbers = models.JSONField(
        default=list,
        blank=True,
        help_text="List of IMEI / serial numbers (for serialized products only).",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity} @ {self.unit_cost}"


# ===========================================================================
# Classic Workflow Models  (Bon commande → Bon réception → Facture)
# ===========================================================================


# ---------------------------------------------------------------------------
# PurchaseOrder (Bon de Commande)
# ---------------------------------------------------------------------------
class PurchaseOrder(TenantAwareModel):
    """
    Classic workflow: a purchase order (wish-list) sent to a supplier.

    Lifecycle: ``draft`` → ``sent`` → ``partially_received`` → ``fully_received``.

    * **Zero** stock impact.
    * **Zero** financial impact.
    * No serial numbers here (only estimated prices & quantities).
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        SENT = "sent", "Envoyé"
        PARTIALLY_RECEIVED = "partially_received", "Partiellement reçu"
        FULLY_RECEIVED = "fully_received", "Entièrement reçu"

    reference = models.CharField(
        max_length=50, help_text="Auto-generated per shop (e.g. BC-00001)."
    )
    supplier = models.ForeignKey(
        Supplier, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="purchase_orders",
    )
    status = models.CharField(
        max_length=25, choices=Status.choices, default=Status.DRAFT,
    )
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="purchase_orders",
    )
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "reference"], name="unique_po_ref_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.reference


class PurchaseOrderItem(TenantAwareModel):
    """A line on a purchase order."""

    order = models.ForeignKey(
        PurchaseOrder, on_delete=models.CASCADE, related_name="items",
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="po_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    received_qty = models.PositiveIntegerField(
        default=0, help_text="Quantity received so far across all goods receipts.",
    )
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity}"


# ---------------------------------------------------------------------------
# GoodsReceipt (Bon de Réception)
# ---------------------------------------------------------------------------
class GoodsReceipt(TenantAwareModel):
    """
    A goods receipt note linked to a purchase order.
    A PO can have multiple partial receipts.

    On validation:
    * Stock IS updated (quantities + serial units).
    * PO received_qty is updated → PO status auto-transitions.
    * Zero financial impact.
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        VALIDATED = "validated", "Validé"

    reference = models.CharField(
        max_length=50, help_text="Auto-generated (e.g. BR-00001).",
    )
    purchase_order = models.ForeignKey(
        PurchaseOrder, on_delete=models.CASCADE, related_name="goods_receipts",
    )
    location = models.ForeignKey(
        "inventory.Emplacement", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="goods_receipts",
        help_text="Destination emplacement for incoming stock.",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT,
    )
    supplier_bl_number = models.CharField(
        max_length=100, blank=True, default="",
        help_text="Numéro du bon de livraison fournisseur (traçabilité).",
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="goods_receipts",
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "reference"], name="unique_gr_ref_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.reference


class GoodsReceiptItem(TenantAwareModel):
    """A line on a goods receipt."""

    receipt = models.ForeignKey(
        GoodsReceipt, on_delete=models.CASCADE, related_name="items",
    )
    po_item = models.ForeignKey(
        PurchaseOrderItem, on_delete=models.CASCADE, related_name="receipt_items",
        help_text="The purchase order line being received.",
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="gr_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    serial_numbers = models.JSONField(
        default=list, blank=True,
        help_text="IMEI / serial numbers for serialized products.",
    )

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity}"


# ---------------------------------------------------------------------------
# PurchaseInvoice (Facture Fournisseur)
# ---------------------------------------------------------------------------
class PurchaseInvoice(TenantAwareModel):
    """
    A supplier invoice linked to one or more goods receipts.

    * **Zero** stock impact (stock was handled by the receipt).
    * On **confirm**: supplier debt increases (ledger entry).
    * On **pay**: supplier debt decreases, cash/treasury affected.
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        CONFIRMED = "confirmed", "Confirmée"
        PARTIALLY_PAID = "partially_paid", "Partiellement payée"
        PAID = "paid", "Payée"

    reference = models.CharField(
        max_length=50, help_text="Auto-generated (e.g. FA-00001).",
    )
    supplier_invoice_number = models.CharField(
        max_length=100, blank=True, default="",
        help_text="N° facture fournisseur (référence externe pour comptabilité).",
    )
    supplier = models.ForeignKey(
        Supplier, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="purchase_invoices",
    )
    goods_receipts = models.ManyToManyField(
        GoodsReceipt, blank=True, related_name="invoices",
        help_text="The validated goods receipts this invoice covers.",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT,
    )

    # --- Tax / accounting fields (Tunisian standard) ---
    total_ht = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Total Hors Taxe.",
    )
    tva_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Somme TVA de toutes les lignes.",
    )
    timbre_fiscal = models.DecimalField(
        max_digits=6, decimal_places=3, default=1,
        help_text="Timbre fiscal (défaut 1.000 DT en Tunisie).",
    )
    rs_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=0,
        help_text="Taux Retenue à la Source en % (ex: 1, 1.5, 3). 0 = pas de RS.",
    )
    rs_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Montant RS calculé (total_ht * rs_rate / 100).",
    )
    total_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Total TTC (HT + TVA + Timbre).",
    )
    net_a_payer = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Net à payer au fournisseur (TTC - RS).",
    )
    amount_paid = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Montant total payé (somme des paiements).",
    )

    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="purchase_invoices",
    )
    confirmed_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    # Legacy single-payment fields kept for backward compat
    payment_method = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Payment method key (legacy, use PurchasePayment for partial).",
    )
    cheque_number = models.CharField(
        max_length=100, blank=True, default="",
    )
    cheque_due_date = models.DateField(
        null=True, blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "reference"], name="unique_inv_ref_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.reference


class PurchaseInvoiceItem(TenantAwareModel):
    """
    A line on a purchase invoice.

    Optionally links to a GoodsReceiptItem to trace lineage
    (what was physically received → what is being financially validated).
    The unit_cost here is the supplier's **final real price** which may
    differ from the estimated price on the PO.
    """

    invoice = models.ForeignKey(
        PurchaseInvoice, on_delete=models.CASCADE, related_name="items",
    )
    gr_item = models.ForeignKey(
        GoodsReceiptItem, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="invoice_items",
        help_text="The goods receipt line this invoice line covers.",
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="invoice_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tva_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=0,
        help_text="Taux TVA de cette ligne (ex: 19, 7, 0).",
    )
    tva_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Montant TVA de cette ligne (total_cost * tva_rate / 100).",
    )

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity} @ {self.unit_cost}"


# ---------------------------------------------------------------------------
# SupplierLedgerEntry (Suivi financier fournisseur)
# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
# PurchasePayment (Paiement partiel / multiple)
# ---------------------------------------------------------------------------
class PurchasePayment(TenantAwareModel):
    """
    Individual payment against a PurchaseInvoice.
    Supports partial payments and different methods per payment.
    """

    invoice = models.ForeignKey(
        PurchaseInvoice, on_delete=models.CASCADE, related_name="payments",
    )
    amount = models.DecimalField(
        max_digits=12, decimal_places=3,
        help_text="Montant de ce paiement.",
    )
    payment_method = models.CharField(
        max_length=30, default="cash",
        help_text="Mode de paiement (cash, cheque, card, virement).",
    )
    cheque_number = models.CharField(
        max_length=100, blank=True, default="",
    )
    cheque_due_date = models.DateField(null=True, blank=True)
    reference = models.CharField(
        max_length=200, blank=True, default="",
        help_text="Référence externe du paiement (n° virement, n° ticket TPE, etc.).",
    )
    payment_date = models.DateField(
        null=True, blank=True,
        help_text="Date effective du paiement (par défaut = date du jour).",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.amount} DT — {self.payment_method}"


class SupplierLedgerEntry(TenantAwareModel):
    """
    Tracks supplier debt movements.

    * ``DEBIT``  → we owe more to the supplier (invoice confirmed).
    * ``CREDIT`` → we paid the supplier (invoice paid).

    The supplier's current balance (total debt) can be derived by
    aggregating all ledger entries:
        balance = SUM(debit amounts) - SUM(credit amounts)
    """

    class EntryType(models.TextChoices):
        DEBIT = "debit", "Débit (dette)"
        CREDIT = "credit", "Crédit (paiement)"

    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE, related_name="ledger_entries",
    )
    invoice = models.ForeignKey(
        PurchaseInvoice, on_delete=models.CASCADE, related_name="ledger_entries",
        help_text="The invoice that triggered this ledger entry.",
    )
    entry_type = models.CharField(
        max_length=10, choices=EntryType.choices,
    )
    amount = models.DecimalField(
        max_digits=12, decimal_places=2,
        help_text="Always positive. Direction is determined by entry_type.",
    )
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        sign = "+" if self.entry_type == self.EntryType.DEBIT else "-"
        return f"{sign}{self.amount} — {self.supplier.name}"


# ---------------------------------------------------------------------------
# SupplierCreditNote (Avoir Fournisseur / Retour Achat)
# ---------------------------------------------------------------------------
class SupplierCreditNote(TenantAwareModel):
    """
    A credit note issued against a PurchaseInvoice.

    Lifecycle:  ``draft`` → ``validated``.

    On **validate**:
    * Stock quantities are decreased (or serial units are deleted for IMEI products).
    * A reverse accounting entry is created (mirror of the purchase invoice entry).
    * A CREDIT ledger entry is created for the supplier to reduce their debt.
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        VALIDATED = "validated", "Validé"

    reference = models.CharField(
        max_length=50,
        help_text="Auto-generated per shop (e.g. AV-00001).",
    )
    invoice = models.ForeignKey(
        PurchaseInvoice,
        on_delete=models.PROTECT,
        related_name="credit_notes",
        help_text="The original invoice this credit note is against.",
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="credit_notes",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )

    # --- Totals (copied / derived from selected lines) ---
    total_ht = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Total HT des lignes retournées.",
    )
    tva_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Total TVA des lignes retournées.",
    )
    total_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Total TTC du retour (HT + TVA).",
    )
    # net_credit = total_amount (no timbre / RS on credit notes)
    net_credit = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
        help_text="Montant net du crédit accordé par le fournisseur.",
    )

    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="credit_notes",
    )
    validated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "reference"],
                name="unique_cn_ref_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.reference


class SupplierCreditNoteItem(TenantAwareModel):
    """
    A line on a supplier credit note.

    Links back to the original PurchaseInvoiceItem.
    For serialized products, ``serial_numbers`` holds the specific IMEIs being returned.
    """

    credit_note = models.ForeignKey(
        SupplierCreditNote,
        on_delete=models.CASCADE,
        related_name="items",
    )
    invoice_item = models.ForeignKey(
        PurchaseInvoiceItem,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="credit_note_items",
        help_text="The original invoice line being credited.",
    )
    product = models.ForeignKey(
        "catalog.Product",
        on_delete=models.PROTECT,
        related_name="credit_note_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    total_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tva_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=0,
        help_text="Taux TVA de cette ligne.",
    )
    tva_amount = models.DecimalField(
        max_digits=12, decimal_places=3, default=0,
    )
    serial_numbers = models.JSONField(
        default=list,
        blank=True,
        help_text="Specific IMEIs being returned (for serialized products only).",
    )

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.product.name} ×{self.quantity} @ {self.unit_cost}"
