"""
Comptabilité (Accounting) models.

Implements a full double-entry accounting system:
  1. CompteGeneral   – Chart of accounts (Plan Comptable Général / PCG)
  2. Journal         – Accounting journals (ACH, VTE, BQ, CA, OD)
  3. CompteTiers     – Auxiliary accounts (per supplier / customer)
  4. EcritureComptable – Journal entry header
  5. LigneEcriture   – Debit / Credit lines
  6. Lettrage        – Invoice ↔ Payment matching
  7. RapprochementBancaire – Bank reconciliation sessions
  8. LigneRapprochement – Individual reconciled lines
"""

from django.db import models
from django.utils import timezone

from src.modules.core.models import TenantAwareModel


def _today():
    """Return today's date (not datetime) for use as DateField default."""
    return timezone.now().date()


# ===========================================================================
# 0. Tax  (Codes Taxes – TVA Déductible / Collectée)
# ===========================================================================
class Tax(TenantAwareModel):
    """
    Tax code linking a TVA rate to its direction (purchase / sale)
    and the corresponding general ledger account.

    Examples:
      - TVA 19% Achat   → rate=19, tax_type=deductible, compte=44566
      - TVA 19% Vente   → rate=19, tax_type=collectee,  compte=4457
      - TVA 7%  Vente   → rate=7,  tax_type=collectee,  compte=4457
    """

    class TaxType(models.TextChoices):
        DEDUCTIBLE = "deductible", "Déductible (Achat)"
        COLLECTEE = "collectee", "Collectée (Vente)"

    name = models.CharField(
        max_length=100,
        help_text="Nom de la taxe (ex: TVA 19% Achat).",
    )
    rate = models.DecimalField(
        max_digits=5, decimal_places=2,
        help_text="Taux en pourcentage (ex: 19, 13, 7, 0).",
    )
    tax_type = models.CharField(
        max_length=15,
        choices=TaxType.choices,
        help_text="Sens : Déductible (achat) ou Collectée (vente).",
    )
    compte = models.ForeignKey(
        "comptabilite.CompteGeneral",
        on_delete=models.PROTECT,
        related_name="taxes",
        help_text="Compte comptable lié (ex: 44566 TVA déductible, 4457 TVA collectée).",
    )
    is_active = models.BooleanField(default=True)
    is_default = models.BooleanField(
        default=False,
        help_text="Taxe par défaut pour ce type (achat ou vente).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["tax_type", "rate", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "name"],
                name="unique_tax_name_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.rate}%)"


# ===========================================================================
# 1. CompteGeneral  (Plan Comptable – Chart of Accounts)
# ===========================================================================
class CompteGeneral(TenantAwareModel):
    """
    A general ledger account from the Tunisian PCG.

    Standard root classes:
      1xx – Capitaux propres
      2xx – Immobilisations
      3xx – Stocks
      4xx – Tiers (fournisseurs 401, clients 411, TVA 44x)
      5xx – Trésorerie
      6xx – Charges (achats 60x, services 61x, …)
      7xx – Produits (ventes 70x, …)
    """

    class CompteType(models.TextChoices):
        ACTIF = "actif", "Actif"
        PASSIF = "passif", "Passif"
        CHARGE = "charge", "Charge"
        PRODUIT = "produit", "Produit"

    numero = models.CharField(
        max_length=10,
        help_text="Numéro du compte (ex: 607, 707, 401, 411, 44566).",
    )
    intitule = models.CharField(
        max_length=255,
        help_text="Libellé du compte.",
    )
    compte_type = models.CharField(
        max_length=10,
        choices=CompteType.choices,
        help_text="Nature du compte (actif, passif, charge, produit).",
    )
    classe = models.CharField(
        max_length=1,
        help_text="Classe racine (1-7).",
    )
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sous_comptes",
        help_text="Compte parent (pour hiérarchie).",
    )
    is_active = models.BooleanField(default=True)
    is_default = models.BooleanField(
        default=False,
        help_text="Compte créé par le système (non supprimable).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["numero"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "numero"],
                name="unique_compte_numero_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["numero"], name="compte_numero_idx"),
            models.Index(fields=["classe"], name="compte_classe_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.numero} — {self.intitule}"


# ===========================================================================
# 2. Journal  (Code Journal)
# ===========================================================================
class Journal(TenantAwareModel):
    """
    An accounting journal.

    Standard journals:
      ACH – Journal des Achats
      VTE – Journal des Ventes
      BQ  – Journal de Banque
      CA  – Journal de Caisse
      OD  – Journal des Opérations Diverses
    """

    class JournalType(models.TextChoices):
        ACHAT = "ACH", "Achats"
        VENTE = "VTE", "Ventes"
        BANQUE = "BQ", "Banque"
        CAISSE = "CA", "Caisse"
        OD = "OD", "Opérations Diverses"

    code = models.CharField(
        max_length=10,
        help_text="Code journal (ex: ACH, VTE, BQ, CA, OD).",
    )
    libelle = models.CharField(
        max_length=255,
        help_text="Libellé du journal.",
    )
    journal_type = models.CharField(
        max_length=10,
        choices=JournalType.choices,
    )
    compte_contrepartie = models.ForeignKey(
        CompteGeneral,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="journals_contrepartie",
        help_text="Compte de contrepartie par défaut pour ce journal.",
    )
    is_active = models.BooleanField(default=True)
    is_default = models.BooleanField(
        default=False,
        help_text="Journal créé par le système (non supprimable).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["code"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "code"],
                name="unique_journal_code_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.code} — {self.libelle}"


# ===========================================================================
# 3. CompteTiers  (Comptabilité Auxiliaire – Auxiliary / Sub-ledger)
# ===========================================================================
class CompteTiers(TenantAwareModel):
    """
    Auxiliary account linking a supplier or customer to a general account.

    - Suppliers → root 401 (Fournisseurs)
    - Customers → root 411 (Clients)

    The ``numero`` is auto-generated: 401{supplier_id} or 411{customer_id}.
    """

    class TiersType(models.TextChoices):
        FOURNISSEUR = "fournisseur", "Fournisseur"
        CLIENT = "client", "Client"

    tiers_type = models.CharField(
        max_length=15,
        choices=TiersType.choices,
    )
    numero = models.CharField(
        max_length=20,
        help_text="Numéro auxiliaire (ex: 401001, 411003).",
    )
    intitule = models.CharField(
        max_length=255,
        help_text="Nom du tiers (fournisseur ou client).",
    )
    compte_collectif = models.ForeignKey(
        CompteGeneral,
        on_delete=models.PROTECT,
        related_name="comptes_tiers",
        help_text="Compte collectif (401 ou 411).",
    )
    # Generic links — only one filled depending on tiers_type
    supplier = models.ForeignKey(
        "achat.Supplier",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="compte_tiers",
    )
    customer = models.ForeignKey(
        "sales.Customer",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="compte_tiers",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["numero"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "numero"],
                name="unique_tiers_numero_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.numero} — {self.intitule}"


# ===========================================================================
# 4. EcritureComptable  (Journal Entry header)
# ===========================================================================
class EcritureComptable(TenantAwareModel):
    """
    A journal entry (écriture comptable).

    Each entry has N lines (LigneEcriture) where:
      SUM(debit) == SUM(credit)  — enforced by business logic.

    An entry can be linked to a source document (sale, purchase, payment).
    """

    class Status(models.TextChoices):
        BROUILLON = "brouillon", "Brouillon"
        VALIDE = "valide", "Validé"

    journal = models.ForeignKey(
        Journal,
        on_delete=models.PROTECT,
        related_name="ecritures",
    )
    numero_piece = models.CharField(
        max_length=50,
        help_text="Numéro de pièce (auto-généré).",
    )
    date_ecriture = models.DateField(
        default=timezone.now,
        help_text="Date de l'écriture comptable.",
    )
    libelle = models.CharField(
        max_length=255,
        help_text="Description de l'écriture.",
    )
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.BROUILLON,
    )

    # Source document links (only one is set per entry)
    source_type = models.CharField(
        max_length=30,
        blank=True,
        default="",
        help_text="Type de document source (sale, purchase, payment, expense, etc.).",
    )
    source_id = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="ID du document source.",
    )
    session_id = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="ID de la session POS (pour le groupement).",
    )

    total_debit = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
    )
    total_credit = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
    )

    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ecritures_comptables",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_ecriture", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "journal", "numero_piece"],
                name="unique_piece_per_journal_per_shop",
            ),
        ]
        indexes = [
            models.Index(fields=["date_ecriture"], name="ecriture_date_idx"),
            models.Index(
                fields=["source_type", "source_id"],
                name="ecriture_source_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.journal.code}-{self.numero_piece} ({self.date_ecriture})"


# ===========================================================================
# 5. LigneEcriture  (Journal Entry line – Debit / Credit)
# ===========================================================================
class LigneEcriture(TenantAwareModel):
    """
    A single debit or credit line in a journal entry.
    """

    ecriture = models.ForeignKey(
        EcritureComptable,
        on_delete=models.CASCADE,
        related_name="lignes",
    )
    compte = models.ForeignKey(
        CompteGeneral,
        on_delete=models.PROTECT,
        related_name="lignes_ecriture",
    )
    compte_tiers = models.ForeignKey(
        CompteTiers,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lignes_ecriture",
        help_text="Compte auxiliaire (si applicable).",
    )
    libelle = models.CharField(max_length=255, blank=True, default="")
    debit = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
    )
    credit = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
    )

    # Lettrage (matching letter for invoice ↔ payment reconciliation)
    lettre = models.CharField(
        max_length=10,
        blank=True,
        default="",
        help_text="Lettre de rapprochement (ex: A, B, AA…).",
    )
    is_lettre = models.BooleanField(
        default=False,
        help_text="Ligne lettrée (rapprochée avec son paiement).",
    )

    date_echeance = models.DateField(
        null=True,
        blank=True,
        help_text="Date d'échéance (pour effets, chèques).",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
        indexes = [
            models.Index(fields=["lettre"], name="ligne_lettre_idx"),
        ]

    def __str__(self) -> str:
        direction = f"D:{self.debit}" if self.debit else f"C:{self.credit}"
        return f"{self.compte.numero} {direction}"


# ===========================================================================
# 6. Lettrage  (Invoice ↔ Payment matching)
# ===========================================================================
class Lettrage(TenantAwareModel):
    """
    Groups matched lines under one letter code.

    When a payment matches an invoice, both their LigneEcriture entries
    are assigned the same ``lettre``. This record tracks the match metadata.
    """

    lettre = models.CharField(
        max_length=10,
        help_text="Lettre de rapprochement (A, B, AA, AB…).",
    )
    compte = models.ForeignKey(
        CompteGeneral,
        on_delete=models.PROTECT,
        related_name="lettrages",
        help_text="Le compte sur lequel le lettrage est effectué.",
    )
    compte_tiers = models.ForeignKey(
        CompteTiers,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lettrages",
    )
    date_lettrage = models.DateField(default=_today)
    montant = models.DecimalField(
        max_digits=14, decimal_places=3,
        help_text="Montant lettré (débit = crédit pour un lettrage complet).",
    )
    is_partial = models.BooleanField(
        default=False,
        help_text="Lettrage partiel (solde non nul).",
    )
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date_lettrage"]
        constraints = [
            models.UniqueConstraint(
                fields=["shop", "lettre", "compte"],
                name="unique_lettre_per_compte_per_shop",
            ),
        ]

    def __str__(self) -> str:
        return f"Lettrage {self.lettre} — {self.compte.numero}"


# ===========================================================================
# 7. RapprochementBancaire  (Bank Reconciliation session)
# ===========================================================================
class RapprochementBancaire(TenantAwareModel):
    """
    A bank reconciliation session.

    The accountant imports or enters the bank statement balance and then
    checks off (pointe) each matching line in the accounting journal.
    """

    class Status(models.TextChoices):
        EN_COURS = "en_cours", "En cours"
        CLOTURE = "cloture", "Clôturé"

    compte_banque = models.ForeignKey(
        CompteGeneral,
        on_delete=models.PROTECT,
        related_name="rapprochements",
        help_text="Le compte bancaire concerné (ex: 512).",
    )
    date_debut = models.DateField(help_text="Début de la période.")
    date_fin = models.DateField(help_text="Fin de la période.")
    solde_releve = models.DecimalField(
        max_digits=14, decimal_places=3,
        help_text="Solde du relevé bancaire.",
    )
    solde_comptable = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
        help_text="Solde comptable calculé.",
    )
    ecart = models.DecimalField(
        max_digits=14, decimal_places=3, default=0,
        help_text="Écart (solde_releve - solde_comptable).",
    )
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.EN_COURS,
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        "core.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_fin"]

    def __str__(self) -> str:
        return f"Rapprochement {self.compte_banque.numero} ({self.date_debut} → {self.date_fin})"


# ===========================================================================
# 8. LigneRapprochement  (Individual reconciled line)
# ===========================================================================
class LigneRapprochement(TenantAwareModel):
    """
    A line that has been checked off (pointée) during bank reconciliation.
    """

    rapprochement = models.ForeignKey(
        RapprochementBancaire,
        on_delete=models.CASCADE,
        related_name="lignes",
    )
    ligne_ecriture = models.ForeignKey(
        LigneEcriture,
        on_delete=models.CASCADE,
        related_name="rapprochements",
    )
    is_pointe = models.BooleanField(
        default=False,
        help_text="Ligne pointée (rapprochée avec le relevé).",
    )
    date_pointage = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date/heure du pointage.",
    )

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["rapprochement", "ligne_ecriture"],
                name="unique_ligne_per_rapprochement",
            ),
        ]

    def __str__(self) -> str:
        status = "✓" if self.is_pointe else "○"
        return f"{status} {self.ligne_ecriture}"
