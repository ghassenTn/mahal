from datetime import datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ---------------------------------------------------------------------------
# Input schemas
# ---------------------------------------------------------------------------
class ReparationIn(Schema):
    """Create a new repair ticket."""
    customer_id: Optional[int] = None
    client_name: str
    client_phone: str = ""

    device_type: str = ""
    device_brand: str = ""
    device_model: str = ""
    device_serial: str = ""
    device_password: str = ""
    device_condition: str = ""

    issue_description: str
    diagnostic: str = ""
    technician: str = ""
    priority: str = "normal"

    estimated_cost: Decimal = Decimal("0")
    deposit_amount: Decimal = Decimal("0")
    notes: str = ""


class ReparationUpdateIn(Schema):
    """Update an existing repair ticket."""
    customer_id: Optional[int] = None
    client_name: Optional[str] = None
    client_phone: Optional[str] = None

    device_type: Optional[str] = None
    device_brand: Optional[str] = None
    device_model: Optional[str] = None
    device_serial: Optional[str] = None
    device_password: Optional[str] = None
    device_condition: Optional[str] = None

    issue_description: Optional[str] = None
    diagnostic: Optional[str] = None
    solution: Optional[str] = None
    technician: Optional[str] = None
    priority: Optional[str] = None

    estimated_cost: Optional[Decimal] = None
    final_cost: Optional[Decimal] = None
    deposit_amount: Optional[Decimal] = None
    is_paid: Optional[bool] = None
    notes: Optional[str] = None


class ReparationStatusIn(Schema):
    """Change the status of a repair ticket."""
    status: str
    note: str = ""


# ---------------------------------------------------------------------------
# Output schemas
# ---------------------------------------------------------------------------
class StatusHistoryOut(Schema):
    id: int
    old_status: str
    new_status: str
    changed_by: str
    note: str
    changed_at: datetime


class ReparationOut(Schema):
    id: int
    customer_id: Optional[int] = None
    client_name: str
    client_phone: str

    device_type: str
    device_brand: str
    device_model: str
    device_serial: str
    device_password: str
    device_condition: str

    issue_description: str
    diagnostic: str
    solution: str
    technician: str

    estimated_cost: Decimal
    final_cost: Decimal
    deposit_amount: Decimal
    is_paid: bool

    status: str
    priority: str

    received_at: datetime
    completed_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None
    notes: str

    created_at: datetime
    updated_at: datetime


class ReparationDetailOut(ReparationOut):
    """Includes status history."""
    status_history: list[StatusHistoryOut] = []

    @staticmethod
    def resolve_status_history(obj):
        return obj.status_history.all()


class ReparationStatsOut(Schema):
    total: int
    attente: int
    diagnostic: int
    en_attente_piece: int
    en_cours: int
    termine: int
    livre: int
    annule: int
