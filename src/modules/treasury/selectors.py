from datetime import date
from decimal import Decimal

from django.db.models import Q, QuerySet, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone

from src.modules.core.models import Shop
from src.modules.treasury.models import (
    CashMovement,
    CashSession,
    Expense,
    ExpenseCategory,
    FinancialAccount,
    FundTransfer,
)


# ===========================================================================
# FinancialAccount Selectors
# ===========================================================================
def get_accounts(*, shop: Shop, account_type: str | None = None, is_active: bool | None = None) -> QuerySet[FinancialAccount]:
    qs = FinancialAccount.objects.filter(shop=shop)
    if account_type is not None:
        qs = qs.filter(account_type=account_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    return qs


def get_account_by_id(*, shop: Shop, account_id: int) -> FinancialAccount:
    return get_object_or_404(FinancialAccount, shop=shop, id=account_id)


def get_default_cash_account(*, shop: Shop) -> FinancialAccount | None:
    return FinancialAccount.objects.filter(
        shop=shop, account_type="cash", is_default=True, is_active=True
    ).first()


# ===========================================================================
# CashSession Selectors
# ===========================================================================
def get_sessions(
    *,
    shop: Shop,
    account_id: int | None = None,
    status: str | None = None,
) -> QuerySet[CashSession]:
    qs = CashSession.objects.filter(shop=shop).select_related(
        "account", "opened_by", "closed_by"
    )
    if account_id is not None:
        qs = qs.filter(account_id=account_id)
    if status is not None:
        qs = qs.filter(status=status)
    return qs


def get_session_by_id(*, shop: Shop, session_id: int) -> CashSession:
    session = get_object_or_404(
        CashSession.objects.select_related(
            "account", "opened_by", "closed_by"
        ).prefetch_related("movements__performed_by"),
        shop=shop,
        id=session_id,
    )
    # Annotate aggregated data
    movements = session.movements.all()
    session._total_movements_in = sum(
        m.amount for m in movements if m.movement_type == "in"
    )
    session._total_movements_out = sum(
        m.amount for m in movements if m.movement_type == "out"
    )
    # Cash sales during this session (between opened_at and closed_at or now)
    session._total_sales_cash = _calc_session_sales_cash(session)
    return session


def get_open_session(*, shop: Shop, account_id: int) -> CashSession | None:
    """Return the currently open session for an account, or None."""
    return CashSession.objects.filter(
        shop=shop, account_id=account_id, status=CashSession.Status.OPEN
    ).select_related("account", "opened_by").first()


def _calc_session_sales_cash(session: CashSession) -> Decimal:
    """
    Calculate total cash payments from sales during this session's time window.
    """
    from src.modules.sales.models import Payment

    end = session.closed_at or timezone.now()
    total = Payment.objects.filter(
        shop=session.shop,
        method="cash",
        created_at__gte=session.opened_at,
        created_at__lte=end,
    ).aggregate(total=Sum("amount"))["total"]
    return total or Decimal("0")


# ===========================================================================
# CashMovement Selectors
# ===========================================================================
def get_movements(
    *, shop: Shop, session_id: int | None = None
) -> QuerySet[CashMovement]:
    qs = CashMovement.objects.filter(shop=shop).select_related("performed_by")
    if session_id is not None:
        qs = qs.filter(session_id=session_id)
    return qs


# ===========================================================================
# FundTransfer Selectors
# ===========================================================================
def get_transfers(*, shop: Shop) -> QuerySet[FundTransfer]:
    return FundTransfer.objects.filter(shop=shop).select_related(
        "source", "destination", "performed_by"
    )


def get_transfer_by_id(*, shop: Shop, transfer_id: int) -> FundTransfer:
    return get_object_or_404(
        FundTransfer.objects.select_related("source", "destination", "performed_by"),
        shop=shop,
        id=transfer_id,
    )


# ===========================================================================
# ExpenseCategory Selectors
# ===========================================================================
def get_expense_categories(*, shop: Shop) -> QuerySet[ExpenseCategory]:
    return ExpenseCategory.objects.filter(shop=shop)


def get_expense_category_by_id(*, shop: Shop, category_id: int) -> ExpenseCategory:
    return get_object_or_404(ExpenseCategory, shop=shop, id=category_id)


# ===========================================================================
# Expense Selectors
# ===========================================================================
def get_expenses(
    *,
    shop: Shop,
    category_id: int | None = None,
    source_id: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = None,
) -> QuerySet[Expense]:
    qs = Expense.objects.filter(shop=shop).select_related(
        "category", "payment_source", "created_by"
    )
    if category_id is not None:
        qs = qs.filter(category_id=category_id)
    if source_id is not None:
        qs = qs.filter(payment_source_id=source_id)
    if date_from is not None:
        qs = qs.filter(date__gte=date_from)
    if date_to is not None:
        qs = qs.filter(date__lte=date_to)
    if search:
        qs = qs.filter(
            Q(description__icontains=search)
            | Q(reference__icontains=search)
            | Q(category__name__icontains=search)
        )
    return qs


def get_expense_by_id(*, shop: Shop, expense_id: int) -> Expense:
    return get_object_or_404(
        Expense.objects.select_related("category", "payment_source", "created_by"),
        shop=shop,
        id=expense_id,
    )


# ===========================================================================
# Treasury Overview
# ===========================================================================
def get_treasury_overview(*, shop: Shop) -> dict:
    """
    Returns aggregated treasury summary for the shop.
    """
    accounts = FinancialAccount.objects.filter(shop=shop, is_active=True)

    total_cash = accounts.filter(account_type="cash").aggregate(
        t=Sum("balance")
    )["t"] or Decimal("0")
    total_bank = accounts.filter(account_type="bank").aggregate(
        t=Sum("balance")
    )["t"] or Decimal("0")
    total_intermediate = accounts.filter(account_type="intermediate").aggregate(
        t=Sum("balance")
    )["t"] or Decimal("0")

    # Expenses this month
    today = timezone.now().date()
    first_of_month = today.replace(day=1)
    total_expenses_month = Expense.objects.filter(
        shop=shop, date__gte=first_of_month, date__lte=today
    ).aggregate(t=Sum("total_amount"))["t"] or Decimal("0")

    open_sessions = CashSession.objects.filter(
        shop=shop, status=CashSession.Status.OPEN
    ).count()

    return {
        "total_cash": total_cash,
        "total_bank": total_bank,
        "total_intermediate": total_intermediate,
        "grand_total": total_cash + total_bank + total_intermediate,
        "total_expenses_month": total_expenses_month,
        "open_sessions_count": open_sessions,
        "accounts": list(accounts),
    }
