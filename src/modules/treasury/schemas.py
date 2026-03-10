from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ===========================================================================
# FinancialAccount Schemas
# ===========================================================================
class FinancialAccountIn(Schema):
    name: str
    account_type: str = "cash"           # cash | bank | intermediate
    initial_balance: Decimal = Decimal("0")
    is_default: bool = False
    notes: str = ""


class FinancialAccountUpdateIn(Schema):
    name: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class FinancialAccountOut(Schema):
    id: int
    name: str
    account_type: str
    balance: Decimal
    initial_balance: Decimal
    is_default: bool
    is_active: bool
    notes: str
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# CashSession Schemas
# ===========================================================================
class OpenSessionIn(Schema):
    account_id: int
    opening_amount: Decimal = Decimal("0")
    notes: str = ""


class CloseSessionIn(Schema):
    counted_amount: Decimal
    notes: str = ""


class CashSessionOut(Schema):
    id: int
    account_id: int
    account_name: str
    opened_by_id: Optional[int] = None
    opened_by_name: Optional[str] = None
    closed_by_id: Optional[int] = None
    closed_by_name: Optional[str] = None
    status: str
    opening_amount: Decimal
    expected_amount: Decimal
    counted_amount: Optional[Decimal] = None
    discrepancy: Decimal
    notes: str
    opened_at: datetime
    closed_at: Optional[datetime] = None
    # Aggregated data
    total_sales_cash: Decimal = Decimal("0")
    total_movements_in: Decimal = Decimal("0")
    total_movements_out: Decimal = Decimal("0")
    movements: list["CashMovementOut"] = []

    @staticmethod
    def resolve_account_name(obj) -> str:
        return obj.account.name

    @staticmethod
    def resolve_opened_by_name(obj) -> Optional[str]:
        return obj.opened_by.username if obj.opened_by else None

    @staticmethod
    def resolve_closed_by_name(obj) -> Optional[str]:
        return obj.closed_by.username if obj.closed_by else None

    @staticmethod
    def resolve_total_sales_cash(obj) -> Decimal:
        return getattr(obj, "_total_sales_cash", Decimal("0"))

    @staticmethod
    def resolve_total_movements_in(obj) -> Decimal:
        return getattr(obj, "_total_movements_in", Decimal("0"))

    @staticmethod
    def resolve_total_movements_out(obj) -> Decimal:
        return getattr(obj, "_total_movements_out", Decimal("0"))

    @staticmethod
    def resolve_movements(obj) -> list:
        if hasattr(obj, "movements"):
            return list(obj.movements.all())
        return []


class CashSessionListOut(Schema):
    id: int
    account_id: int
    account_name: str
    opened_by_name: Optional[str] = None
    status: str
    opening_amount: Decimal
    expected_amount: Decimal
    counted_amount: Optional[Decimal] = None
    discrepancy: Decimal
    opened_at: datetime
    closed_at: Optional[datetime] = None

    @staticmethod
    def resolve_account_name(obj) -> str:
        return obj.account.name

    @staticmethod
    def resolve_opened_by_name(obj) -> Optional[str]:
        return obj.opened_by.username if obj.opened_by else None


# ===========================================================================
# CashMovement Schemas
# ===========================================================================
class CashMovementIn(Schema):
    movement_type: str    # "in" or "out"
    amount: Decimal
    reason: str


class CashMovementOut(Schema):
    id: int
    session_id: int
    movement_type: str
    amount: Decimal
    reason: str
    performed_by_id: Optional[int] = None
    performed_by_name: Optional[str] = None
    created_at: datetime

    @staticmethod
    def resolve_performed_by_name(obj) -> Optional[str]:
        return obj.performed_by.username if obj.performed_by else None


# ===========================================================================
# FundTransfer Schemas
# ===========================================================================
class FundTransferIn(Schema):
    source_id: int
    destination_id: int
    amount: Decimal
    reference: str = ""
    notes: str = ""


class FundTransferOut(Schema):
    id: int
    source_id: int
    source_name: str
    destination_id: int
    destination_name: str
    amount: Decimal
    reference: str
    notes: str
    performed_by_id: Optional[int] = None
    performed_by_name: Optional[str] = None
    created_at: datetime

    @staticmethod
    def resolve_source_name(obj) -> str:
        return obj.source.name

    @staticmethod
    def resolve_destination_name(obj) -> str:
        return obj.destination.name

    @staticmethod
    def resolve_performed_by_name(obj) -> Optional[str]:
        return obj.performed_by.username if obj.performed_by else None


# ===========================================================================
# ExpenseCategory Schemas
# ===========================================================================
class ExpenseCategoryIn(Schema):
    name: str
    description: str = ""


class ExpenseCategoryOut(Schema):
    id: int
    name: str
    description: str
    created_at: datetime


# ===========================================================================
# Expense Schemas
# ===========================================================================
class ExpenseIn(Schema):
    date: date
    category_id: Optional[int] = None
    description: str
    amount: Decimal
    tva_amount: Decimal = Decimal("0")
    payment_source_id: int
    reference: str = ""
    notes: str = ""


class ExpenseUpdateIn(Schema):
    date: Optional[date] = None
    category_id: Optional[int] = None
    description: Optional[str] = None
    amount: Optional[Decimal] = None
    tva_amount: Optional[Decimal] = None
    payment_source_id: Optional[int] = None
    reference: Optional[str] = None
    notes: Optional[str] = None


class ExpenseOut(Schema):
    id: int
    date: date
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    description: str
    amount: Decimal
    tva_amount: Decimal
    total_amount: Decimal
    payment_source_id: int
    payment_source_name: str
    reference: str
    notes: str
    created_by_id: Optional[int] = None
    created_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_category_name(obj) -> Optional[str]:
        return obj.category.name if obj.category else None

    @staticmethod
    def resolve_payment_source_name(obj) -> str:
        return obj.payment_source.name

    @staticmethod
    def resolve_created_by_name(obj) -> Optional[str]:
        return obj.created_by.username if obj.created_by else None


# ===========================================================================
# Treasury Overview (Dashboard-like summary)
# ===========================================================================
class TreasuryOverviewOut(Schema):
    total_cash: Decimal = Decimal("0")
    total_bank: Decimal = Decimal("0")
    total_intermediate: Decimal = Decimal("0")
    grand_total: Decimal = Decimal("0")
    total_expenses_month: Decimal = Decimal("0")
    open_sessions_count: int = 0
    accounts: list[FinancialAccountOut] = []
