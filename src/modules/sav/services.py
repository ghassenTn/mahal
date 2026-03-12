from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from src.modules.core.models import Shop
from src.modules.sav.models import Reparation, ReparationStatusHistory
from src.modules.sav.schemas import ReparationIn, ReparationUpdateIn


VALID_STATUSES = [s[0] for s in Reparation.Status.choices]
VALID_PRIORITIES = [p[0] for p in Reparation.Priority.choices]


def create_reparation(*, shop: Shop, data: ReparationIn, changed_by: str = "") -> Reparation:
    """Create a new repair ticket."""
    if data.priority and data.priority not in VALID_PRIORITIES:
        raise ValidationError(f"Priorité invalide: {data.priority}")

    customer = None
    if data.customer_id:
        from src.modules.sales.models import Customer
        customer = Customer.objects.filter(shop=shop, id=data.customer_id).first()
        if not customer:
            raise ValidationError("Client introuvable.")

    reparation = Reparation.objects.create(
        shop=shop,
        customer=customer,
        client_name=data.client_name.strip(),
        client_phone=data.client_phone.strip(),
        device_type=data.device_type.strip(),
        device_brand=data.device_brand.strip(),
        device_model=data.device_model.strip(),
        device_serial=data.device_serial.strip(),
        device_password=data.device_password,
        device_condition=data.device_condition.strip(),
        issue_description=data.issue_description.strip(),
        diagnostic=data.diagnostic.strip(),
        technician=data.technician.strip(),
        priority=data.priority or "normal",
        estimated_cost=data.estimated_cost,
        deposit_amount=data.deposit_amount,
        notes=data.notes.strip(),
    )
    return reparation


def update_reparation(
    *, shop: Shop, reparation_id: int, data: ReparationUpdateIn
) -> Reparation:
    """Update repair ticket fields (not status)."""
    reparation = Reparation.objects.filter(shop=shop, id=reparation_id).first()
    if not reparation:
        raise ValidationError("Réparation introuvable.")

    update_fields: list[str] = []

    if data.customer_id is not None:
        if data.customer_id == 0:
            reparation.customer = None
        else:
            from src.modules.sales.models import Customer
            customer = Customer.objects.filter(shop=shop, id=data.customer_id).first()
            if not customer:
                raise ValidationError("Client introuvable.")
            reparation.customer = customer
        update_fields.append("customer")

    simple_fields = [
        "client_name", "client_phone", "device_type", "device_brand",
        "device_model", "device_serial", "device_password", "device_condition",
        "issue_description", "diagnostic", "solution", "technician", "notes",
    ]
    for field in simple_fields:
        val = getattr(data, field, None)
        if val is not None:
            setattr(reparation, field, val.strip() if isinstance(val, str) else val)
            update_fields.append(field)

    decimal_fields = ["estimated_cost", "final_cost", "deposit_amount"]
    for field in decimal_fields:
        val = getattr(data, field, None)
        if val is not None:
            setattr(reparation, field, val)
            update_fields.append(field)

    if data.is_paid is not None:
        reparation.is_paid = data.is_paid
        update_fields.append("is_paid")

    if data.priority is not None:
        if data.priority not in VALID_PRIORITIES:
            raise ValidationError(f"Priorité invalide: {data.priority}")
        reparation.priority = data.priority
        update_fields.append("priority")

    if update_fields:
        reparation.save(update_fields=update_fields)

    return reparation


@transaction.atomic
def change_reparation_status(
    *,
    shop: Shop,
    reparation_id: int,
    new_status: str,
    note: str = "",
    changed_by: str = "",
) -> Reparation:
    """Change the status of a repair ticket + record history."""
    if new_status not in VALID_STATUSES:
        raise ValidationError(f"Statut invalide: {new_status}")

    reparation = Reparation.objects.select_for_update().filter(
        shop=shop, id=reparation_id
    ).first()
    if not reparation:
        raise ValidationError("Réparation introuvable.")

    old_status = reparation.status
    if old_status == new_status:
        raise ValidationError("Le statut est déjà identique.")

    # Record history
    ReparationStatusHistory.objects.create(
        shop=shop,
        reparation=reparation,
        old_status=old_status,
        new_status=new_status,
        changed_by=changed_by,
        note=note,
    )

    reparation.status = new_status

    # Auto-fill dates
    now = timezone.now()
    if new_status == "termine" and not reparation.completed_at:
        reparation.completed_at = now
    if new_status == "livre" and not reparation.delivered_at:
        reparation.delivered_at = now

    reparation.save(update_fields=["status", "completed_at", "delivered_at"])
    return reparation


def delete_reparation(*, shop: Shop, reparation_id: int) -> None:
    """Permanently delete a repair ticket."""
    reparation = Reparation.objects.filter(shop=shop, id=reparation_id).first()
    if not reparation:
        raise ValidationError("Réparation introuvable.")
    reparation.delete()
