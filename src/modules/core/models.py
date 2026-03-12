# src/modules/core/models.py
import random
import string

from django.db import models, IntegrityError
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from datetime import timedelta

# All payment method keys the system knows about.
ALL_PAYMENT_METHODS = [
    "cash",       # Espèces
    "tpe",        # Carte Bancaire (TPE)
    "virement",   # Virement / Versement
    "cheque",     # Chèque
    "mobile",     # Mobile Payment (D17, Flouci…)
    "troc",       # Troc / Reprise
    "credit",     # Facilité / Crédit (تقسيط)
]

def default_tva_rates():
    return [19, 13, 7, 0]

# Trial / subscription constants
TRIAL_DAYS = 14
FROZEN_RETENTION_DAYS = 90


class SubscriptionStatus(models.TextChoices):
    TRIAL = "trial", "Essai gratuit"
    ACTIVE = "active", "Actif"
    EXPIRED = "expired", "Expiré"
    FROZEN = "frozen", "Gelé"


def _generate_shop_code() -> str:
    """Generate a 6-char uppercase alphanumeric shop code."""
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


class Shop(models.Model):
    class PurchaseWorkflow(models.TextChoices):
        SIMPLIFIED = "simplified", "Simplified"   # Draft → Validated → Paid
        CLASSIC = "classic", "Classic"             # Bon cmd → Bon réception → Facture

    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True)
    code = models.CharField(
        max_length=10,
        unique=True,
        help_text="Unique shop code for 3-field login (e.g. A3K7B2).",
    )
    is_active = models.BooleanField(default=True)
    purchase_workflow = models.CharField(
        max_length=20,
        choices=PurchaseWorkflow.choices,
        default=PurchaseWorkflow.SIMPLIFIED,
        help_text="Purchase workflow mode: simplified (current) or classic ERP.",
    )
    active_payment_methods = models.JSONField(
        default=list,
        blank=True,
        help_text='List of active payment method keys, e.g. ["cash","tpe","cheque"].',
    )
    icon = models.ImageField(
        upload_to="shop_icons/",
        null=True,
        blank=True,
        help_text="Shop icon / logo image.",
    )
    trash_enabled = models.BooleanField(
        default=True,
        help_text="When enabled, deleting products moves them to trash instead of permanent deletion.",
    )
    tabs_enabled = models.BooleanField(
        default=False,
        help_text="When enabled, shows browser-like tabs in the POS interface.",
    )
    rs_enabled = models.BooleanField(
        default=False,
        help_text="Activer la Retenue à la Source sur les factures fournisseur.",
    )
    rs_default_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=1,
        help_text="Taux RS par défaut (ex: 1, 1.5, 3, 5, 10, 15, 25).",
    )
    # ── Comptabilité (Accounting) ──
    comptabilite_enabled = models.BooleanField(
        default=False,
        help_text="Activer le module Comptabilité (plan comptable, écritures, lettrage, rapprochement).",
    )
    # ── SAV (Service After-Sales / Repairs) ──
    sav_enabled = models.BooleanField(
        default=False,
        help_text="Activer le module SAV / Réparations (gestion des tickets de réparation).",
    )
    # ── Fiscal settings ──
    tva_enabled = models.BooleanField(
        default=True,
        help_text="Activer la TVA sur les factures.",
    )
    tva_rates = models.JSONField(
        default=default_tva_rates,
        blank=True,
        help_text='Taux de TVA configurés, ex: [19, 13, 7, 0].',
    )
    tva_default_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=19,
        help_text="Taux TVA appliqué par défaut.",
    )
    timbre_fiscal_enabled = models.BooleanField(
        default=True,
        help_text="Activer le timbre fiscal sur les factures.",
    )
    timbre_fiscal_amount = models.DecimalField(
        max_digits=10, decimal_places=3, default=1,
        help_text="Montant du timbre fiscal (ex: 1.000 DT).",
    )
    currency = models.CharField(
        max_length=5, default="TND",
        help_text="Devise principale (TND, EUR, USD, DZD, SAR, AED, MAD…).",
    )
    # ── Company identity (for invoices / PDF) ──
    company_address = models.TextField(
        blank=True, default="",
        help_text="Adresse de l'entreprise (affichée sur les factures).",
    )
    company_phone = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Téléphone de l'entreprise.",
    )
    matricule_fiscal = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Matricule fiscal (ex: 1234567/A/B/M/000).",
    )
    rc_number = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Numéro du Registre de Commerce.",
    )
    rib = models.CharField(
        max_length=30, blank=True, default="",
        help_text="Relevé d'Identité Bancaire (RIB) pour les paiements.",
    )
    # ── Subscription / Trial fields ──
    subscription_status = models.CharField(
        max_length=20,
        choices=SubscriptionStatus.choices,
        default=SubscriptionStatus.TRIAL,
        help_text="Current subscription status: trial, active, expired, frozen.",
    )
    trial_start = models.DateTimeField(
        null=True, blank=True,
        help_text="When the free trial started.",
    )
    trial_end = models.DateTimeField(
        null=True, blank=True,
        help_text="When the free trial ends (trial_start + 14 days).",
    )
    subscription_activated_at = models.DateTimeField(
        null=True, blank=True,
        help_text="When the subscription was activated (paid).",
    )
    frozen_at = models.DateTimeField(
        null=True, blank=True,
        help_text="When the shop was frozen (trial ended, no payment).",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.code:
            # Retry loop handles the race condition where two concurrent
            # requests generate the same code between the .exists() check
            # and the INSERT.
            for attempt in range(100):
                candidate = _generate_shop_code()
                if not Shop.objects.filter(code=candidate).exists():
                    self.code = candidate
                    try:
                        super().save(*args, **kwargs)
                        return
                    except IntegrityError:
                        # Another request grabbed this code — retry
                        self.code = ""
                        continue
            raise RuntimeError("Could not generate a unique shop code.")
        super().save(*args, **kwargs)

    def start_trial(self):
        """Initialize trial dates for a new shop."""
        now = timezone.now()
        self.trial_start = now
        self.trial_end = now + timedelta(days=TRIAL_DAYS)
        self.subscription_status = SubscriptionStatus.TRIAL
        self.save(update_fields=["trial_start", "trial_end", "subscription_status"])

    @property
    def trial_days_remaining(self) -> int:
        """Days remaining in trial, 0 if expired or not in trial."""
        if self.subscription_status != SubscriptionStatus.TRIAL or not self.trial_end:
            return 0
        remaining = (self.trial_end - timezone.now()).days
        return max(0, remaining)

    @property
    def is_trial_expired(self) -> bool:
        """True if trial has ended and shop hasn't subscribed."""
        if self.subscription_status == SubscriptionStatus.ACTIVE:
            return False
        if self.trial_end and timezone.now() >= self.trial_end:
            return True
        return False

    @property
    def can_create_data(self) -> bool:
        """True if the shop can create new invoices/items (active or in trial)."""
        if self.subscription_status == SubscriptionStatus.ACTIVE:
            return True
        if self.subscription_status == SubscriptionStatus.TRIAL and not self.is_trial_expired:
            return True
        return False

    def __str__(self):
        return f"{self.name} ({self.code})"

class User(AbstractUser):
    # Internal unique identifier — satisfies Django's USERNAME_FIELD constraint.
    # Auto-generated as "{shop_code}_{username}" on creation.
    uid = models.CharField(
        max_length=255, unique=True, editable=False,
        help_text="Internal unique identifier (auto-generated).",
    )
    # Override username to remove the global unique constraint.
    # Uniqueness is now enforced per-shop via ShopMembership.
    username = models.CharField(max_length=150)

    USERNAME_FIELD = "uid"
    REQUIRED_FIELDS = ["username"]

    # نربطو الـ User بالـ Shop متاعو
    # SET_NULL: if a shop is deleted, users keep their accounts (they still
    # have memberships to other shops).  CASCADE here would wipe out users.
    shop = models.ForeignKey(Shop, on_delete=models.SET_NULL, related_name='users', null=True, blank=True)

    # Role is NOT stored on the User model — it is per-shop and lives
    # exclusively in ShopMembership.role.  JWTAuth sets a transient
    # ``user.role`` attribute in-memory on every request.

    def save(self, *args, **kwargs):
        if not self.uid:
            shop_code = self.shop.code if self.shop else "SYSTEM"
            base_uid = f"{shop_code}_{self.username}"
            self.uid = base_uid
            counter = 1
            while True:
                try:
                    # Check first to avoid unnecessary DB round-trips
                    if not User.objects.filter(uid=self.uid).exists():
                        super().save(*args, **kwargs)
                        return
                except IntegrityError:
                    pass  # concurrent insert grabbed this uid — retry
                self.uid = f"{base_uid}_{counter}"
                counter += 1
                if counter > 100:
                    raise RuntimeError("Could not generate a unique user uid.")
        super().save(*args, **kwargs)

    class Meta:
        # No global unique on username — uniqueness is per-shop
        constraints = []
class TenantAwareModel(models.Model):
    """
    أي موديل يورث من الكلاس هذي، أوتوماتيكياً يولي تابع لـ Shop معين.
    """
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="%(class)s_set")

    class Meta:
        abstract = True  # ما تصنعش Table لهذي، أما ورّث الـ Champs لغيرها


class ShopMembership(models.Model):
    """
    Tracks which shops a user can access.
    User.shop remains the "currently active" shop for tenant queries.
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="memberships")
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="memberships")
    role = models.CharField(max_length=50, default="owner")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "shop")
        ordering = ["-joined_at"]

    def __str__(self):
        return f"{self.user.username} → {self.shop.name} ({self.role})"
