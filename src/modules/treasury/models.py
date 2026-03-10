from django.db import models
from django.utils import timezone

from src.modules.core.models import TenantAwareModel


# ===========================================================================
# FinancialAccount  (Caisse / Banque / Intermédiaire)
# ===========================================================================
class FinancialAccount(TenantAwareModel):
    """
    A financial account: cash register, bank account, or intermediate (TPE).

    Every shop gets at least one "Caisse Principale" (cash).
    Additional bank accounts can be created in settings.
    """

    class AccountType(models.TextChoices):
        CASH = "cash", "Caisse (Espèces)"
        BANK = "bank", "Banque"
        INTERMEDIATE = "intermediate", "Intermédiaire (TPE)"

    name = models.CharField(max_length=200)
    account_type = models.CharField(
        max_length=20,
        choices=AccountType.choices,
        default=AccountType.CASH,
    )
    balance = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Solde courant du compte.",
    )
    initial_balance = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Solde initial lors de la création du compte.",
    )
    is_default = models.BooleanField(
        default=False,
        help_text="Caisse principale (une seule par shop).",
    )
    is_active = models.BooleanField(default=True)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_account_name_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.get_account_type_display()}) — {self.balance}"


# ===========================================================================
# CashSession  (Ouverture / Fermeture de Caisse)
# ===========================================================================
class CashSession(TenantAwareModel):
    """
    A cash register session.

    Lifecycle:
      1. Cashier opens session → enters opening_amount (Fond de caisse).
      2. Sales happen → cash goes in.
      3. Manual entries/withdrawals are recorded as CashMovement.
      4. Cashier closes session → enters counted_amount (what's in the drawer).
      5. System calculates expected_amount and écart (discrepancy).

    Only ONE session can be open per account at a time.
    """

    class Status(models.TextChoices):
        OPEN = "open", "Ouverte"
        CLOSED = "closed", "Clôturée"

    account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.CASCADE,
        related_name="sessions",
        help_text="La caisse concernée.",
    )
    opened_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        related_name="opened_sessions",
    )
    closed_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="closed_sessions",
    )
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.OPEN,
    )
    opening_amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Fond de caisse à l'ouverture.",
    )
    expected_amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Montant théorique calculé à la clôture.",
    )
    counted_amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        null=True,
        blank=True,
        help_text="Montant réel compté par le caissier.",
    )
    discrepancy = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Écart (counted - expected). Négatif = manquant.",
    )
    notes = models.TextField(blank=True, default="")
    opened_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-opened_at"]
        indexes = [
            models.Index(fields=["status"], name="session_status_idx"),
            models.Index(fields=["opened_at"], name="session_opened_idx"),
        ]

    def __str__(self) -> str:
        return f"Session #{self.id} — {self.account.name} ({self.status})"


# ===========================================================================
# CashMovement  (Entrée / Sortie manuelle dans la caisse)
# ===========================================================================
class CashMovement(TenantAwareModel):
    """
    Manual cash movement (entry or withdrawal) during an open session.

    Examples:
      - "Sortie: patron a pris 20 DT pour le ftour"
      - "Entrée: remboursement client 15 DT"
    """

    class MovementType(models.TextChoices):
        IN = "in", "Entrée"
        OUT = "out", "Sortie"

    session = models.ForeignKey(
        CashSession,
        on_delete=models.CASCADE,
        related_name="movements",
    )
    movement_type = models.CharField(
        max_length=5,
        choices=MovementType.choices,
    )
    amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        help_text="Montant (toujours positif).",
    )
    reason = models.CharField(
        max_length=300,
        help_text="Motif du mouvement (ex: Ftour, Livraison, Remboursement…).",
    )
    performed_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        related_name="cash_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        sign = "+" if self.movement_type == "in" else "-"
        return f"{sign}{self.amount} — {self.reason}"


# ===========================================================================
# FundTransfer  (Transfert entre comptes : Caisse→Banque, etc.)
# ===========================================================================
class FundTransfer(TenantAwareModel):
    """
    Transfer between two financial accounts.

    Examples:
      - Caisse → BIAT (versement hebdomadaire)
      - TPE intermédiaire → Banque (rapprochement)
    """

    source = models.ForeignKey(
        FinancialAccount,
        on_delete=models.CASCADE,
        related_name="transfers_out",
    )
    destination = models.ForeignKey(
        FinancialAccount,
        on_delete=models.CASCADE,
        related_name="transfers_in",
    )
    amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
    )
    reference = models.CharField(max_length=100, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        related_name="fund_transfers",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.source.name} → {self.destination.name} : {self.amount}"


# ===========================================================================
# ExpenseCategory
# ===========================================================================
class ExpenseCategory(TenantAwareModel):
    """
    Predefined expense categories: Loyer, STEG, Internet, Salaires, Transport…
    """

    name = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Expense categories"
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_expense_category_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return self.name


# ===========================================================================
# Expense  (Dépense / Charge)
# ===========================================================================
class Expense(TenantAwareModel):
    """
    A business expense.

    Every expense must specify its payment source (caisse or banque)
    so the account balance is automatically decremented.
    """

    date = models.DateField(
        default=timezone.now,
        help_text="Date de la dépense.",
    )
    category = models.ForeignKey(
        ExpenseCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="expenses",
    )
    description = models.CharField(
        max_length=500,
        help_text="Description de la dépense.",
    )
    amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        help_text="Montant HT.",
    )
    tva_amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Montant TVA (si facture).",
    )
    total_amount = models.DecimalField(
        max_digits=14,
        decimal_places=3,
        default=0,
        help_text="Montant TTC (amount + tva_amount).",
    )
    payment_source = models.ForeignKey(
        FinancialAccount,
        on_delete=models.PROTECT,
        related_name="expenses",
        help_text="Compte débité (caisse ou banque).",
    )
    reference = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="N° facture, n° chèque…",
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        related_name="expenses_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        indexes = [
            models.Index(fields=["date"], name="expense_date_idx"),
        ]

    def __str__(self) -> str:
        cat = self.category.name if self.category else "Sans catégorie"
        return f"{cat} — {self.total_amount} ({self.date})"
