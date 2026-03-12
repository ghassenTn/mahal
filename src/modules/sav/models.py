from django.db import models
from django.utils import timezone

from src.modules.core.models import TenantAwareModel


class Reparation(TenantAwareModel):
    """
    A repair / SAV ticket.

    Tracks a device brought in for repair through its full lifecycle:
    attente → diagnostic → en_attente_piece → en_cours → termine → livre.
    """

    class Status(models.TextChoices):
        ATTENTE = "attente", "En attente"
        DIAGNOSTIC = "diagnostic", "Diagnostic"
        EN_ATTENTE_PIECE = "en_attente_piece", "En attente pièce"
        EN_COURS = "en_cours", "En cours"
        TERMINE = "termine", "Terminé"
        LIVRE = "livre", "Livré"
        ANNULE = "annule", "Annulé"

    class Priority(models.TextChoices):
        LOW = "low", "Basse"
        NORMAL = "normal", "Normale"
        HIGH = "high", "Haute"
        URGENT = "urgent", "Urgente"

    # ── Client info ──
    customer = models.ForeignKey(
        "sales.Customer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reparations",
        help_text="Client enregistré (optionnel).",
    )
    client_name = models.CharField(
        max_length=200,
        help_text="Nom du client (utilisé si pas de fiche client).",
    )
    client_phone = models.CharField(
        max_length=50,
        blank=True,
        default="",
        help_text="Téléphone du client.",
    )

    # ── Device info ──
    device_type = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Type d'appareil (Smartphone, Tablette, PC, etc.).",
    )
    device_brand = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Marque de l'appareil.",
    )
    device_model = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Modèle de l'appareil.",
    )
    device_serial = models.CharField(
        max_length=200,
        blank=True,
        default="",
        help_text="IMEI / Numéro de série.",
    )
    device_password = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Code de déverrouillage (si nécessaire).",
    )
    device_condition = models.TextField(
        blank=True,
        default="",
        help_text="État de l'appareil à la réception (rayures, bosses…).",
    )

    # ── Repair info ──
    issue_description = models.TextField(
        help_text="Description de la panne / problème signalé par le client.",
    )
    diagnostic = models.TextField(
        blank=True,
        default="",
        help_text="Diagnostic du technicien.",
    )
    solution = models.TextField(
        blank=True,
        default="",
        help_text="Solution appliquée / travaux effectués.",
    )
    technician = models.CharField(
        max_length=100,
        blank=True,
        default="",
        help_text="Nom du technicien assigné.",
    )

    # ── Financial ──
    estimated_cost = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        default=0,
        help_text="Coût estimé de la réparation.",
    )
    final_cost = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        default=0,
        help_text="Coût final facturé.",
    )
    deposit_amount = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        default=0,
        help_text="Acompte versé par le client.",
    )
    is_paid = models.BooleanField(
        default=False,
        help_text="Indique si la réparation a été payée.",
    )

    # ── Status & workflow ──
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ATTENTE,
    )
    priority = models.CharField(
        max_length=10,
        choices=Priority.choices,
        default=Priority.NORMAL,
    )

    # ── Dates ──
    received_at = models.DateTimeField(
        default=timezone.now,
        help_text="Date de réception de l'appareil.",
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date de fin de réparation.",
    )
    delivered_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Date de livraison au client.",
    )

    notes = models.TextField(
        blank=True,
        default="",
        help_text="Notes internes.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"#{self.pk} — {self.client_name} — {self.device_brand} {self.device_model}"


class ReparationStatusHistory(TenantAwareModel):
    """
    Tracks every status change on a repair ticket for audit trail.
    """

    reparation = models.ForeignKey(
        Reparation,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    old_status = models.CharField(max_length=20, choices=Reparation.Status.choices)
    new_status = models.CharField(max_length=20, choices=Reparation.Status.choices)
    changed_by = models.CharField(max_length=100, blank=True, default="")
    note = models.TextField(blank=True, default="")
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-changed_at"]

    def __str__(self) -> str:
        return f"#{self.reparation_id}: {self.old_status} → {self.new_status}"
