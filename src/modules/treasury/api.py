from datetime import date
from typing import Optional

from ninja import Router

from src.modules.treasury import selectors, services
from src.modules.treasury.schemas import (
    CashMovementIn,
    CashMovementOut,
    CashSessionListOut,
    CashSessionOut,
    CloseSessionIn,
    ExpenseCategoryIn,
    ExpenseCategoryOut,
    ExpenseIn,
    ExpenseOut,
    ExpenseUpdateIn,
    FinancialAccountIn,
    FinancialAccountOut,
    FinancialAccountUpdateIn,
    FundTransferIn,
    FundTransferOut,
    OpenSessionIn,
    TreasuryOverviewOut,
)

router = Router(tags=["Treasury"])


# ===========================================================================
# Setup — ensure defaults on first access
# ===========================================================================
def _ensure_setup(shop):
    services.ensure_default_accounts(shop=shop)
    services.ensure_default_expense_categories(shop=shop)


# ===========================================================================
# Treasury Overview
# ===========================================================================
@router.get("/overview", response=TreasuryOverviewOut)
def treasury_overview(request):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_treasury_overview(shop=shop)


# ===========================================================================
# Financial Accounts
# ===========================================================================
@router.get("/accounts", response=list[FinancialAccountOut])
def list_accounts(
    request,
    account_type: Optional[str] = None,
    is_active: Optional[bool] = None,
):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_accounts(
        shop=shop, account_type=account_type, is_active=is_active
    )


@router.post("/accounts", response={201: FinancialAccountOut})
def create_account(request, payload: FinancialAccountIn):
    shop = request.user.shop
    account = services.create_account(shop=shop, data=payload)
    return 201, account


@router.get("/accounts/{account_id}", response=FinancialAccountOut)
def get_account(request, account_id: int):
    shop = request.user.shop
    return selectors.get_account_by_id(shop=shop, account_id=account_id)


@router.put("/accounts/{account_id}", response=FinancialAccountOut)
def update_account(request, account_id: int, payload: FinancialAccountUpdateIn):
    shop = request.user.shop
    return services.update_account(
        shop=shop, account_id=account_id, data=payload
    )


@router.delete("/accounts/{account_id}", response={204: None})
def delete_account(request, account_id: int):
    shop = request.user.shop
    services.delete_account(shop=shop, account_id=account_id)
    return 204, None


# ===========================================================================
# Cash Sessions
# ===========================================================================
@router.get("/sessions", response=list[CashSessionListOut])
def list_sessions(
    request,
    account_id: Optional[int] = None,
    status: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_sessions(
        shop=shop, account_id=account_id, status=status
    )


@router.post("/sessions/open", response={201: CashSessionOut})
def open_session(request, payload: OpenSessionIn):
    shop = request.user.shop
    session = services.open_session(shop=shop, user=request.user, data=payload)
    # Re-fetch with annotations
    return 201, selectors.get_session_by_id(shop=shop, session_id=session.id)


@router.get("/sessions/{session_id}", response=CashSessionOut)
def get_session(request, session_id: int):
    shop = request.user.shop
    return selectors.get_session_by_id(shop=shop, session_id=session_id)


@router.post("/sessions/{session_id}/close", response=CashSessionOut)
def close_session(request, session_id: int, payload: CloseSessionIn):
    shop = request.user.shop
    session = services.close_session(
        shop=shop, user=request.user, session_id=session_id, data=payload
    )
    return selectors.get_session_by_id(shop=shop, session_id=session.id)


@router.get("/sessions/active/current", response={200: CashSessionOut, 204: None})
def get_active_session(request, account_id: Optional[int] = None):
    """Get the currently open session for a given cash account (or default)."""
    shop = request.user.shop
    if account_id is None:
        default = selectors.get_default_cash_account(shop=shop)
        if not default:
            return 204, None
        account_id = default.id
    session = selectors.get_open_session(shop=shop, account_id=account_id)
    if not session:
        return 204, None
    return 200, selectors.get_session_by_id(shop=shop, session_id=session.id)


# ===========================================================================
# Cash Movements
# ===========================================================================
@router.post(
    "/sessions/{session_id}/movements", response={201: CashMovementOut}
)
def create_movement(request, session_id: int, payload: CashMovementIn):
    shop = request.user.shop
    movement = services.create_cash_movement(
        shop=shop, user=request.user, session_id=session_id, data=payload
    )
    return 201, movement


@router.get(
    "/sessions/{session_id}/movements", response=list[CashMovementOut]
)
def list_movements(request, session_id: int):
    shop = request.user.shop
    return selectors.get_movements(shop=shop, session_id=session_id)


# ===========================================================================
# Fund Transfers
# ===========================================================================
@router.get("/transfers", response=list[FundTransferOut])
def list_transfers(request):
    shop = request.user.shop
    return selectors.get_transfers(shop=shop)


@router.post("/transfers", response={201: FundTransferOut})
def create_transfer(request, payload: FundTransferIn):
    shop = request.user.shop
    transfer = services.create_transfer(
        shop=shop, user=request.user, data=payload
    )
    return 201, transfer


@router.get("/transfers/{transfer_id}", response=FundTransferOut)
def get_transfer(request, transfer_id: int):
    shop = request.user.shop
    return selectors.get_transfer_by_id(
        shop=shop, transfer_id=transfer_id
    )


# ===========================================================================
# Expense Categories
# ===========================================================================
@router.get("/expense-categories", response=list[ExpenseCategoryOut])
def list_expense_categories(request):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_expense_categories(shop=shop)


@router.post("/expense-categories", response={201: ExpenseCategoryOut})
def create_expense_category(request, payload: ExpenseCategoryIn):
    shop = request.user.shop
    category = services.create_expense_category(shop=shop, data=payload)
    return 201, category


@router.put(
    "/expense-categories/{category_id}", response=ExpenseCategoryOut
)
def update_expense_category(
    request, category_id: int, payload: ExpenseCategoryIn
):
    shop = request.user.shop
    return services.update_expense_category(
        shop=shop, category_id=category_id, data=payload
    )


@router.delete(
    "/expense-categories/{category_id}", response={204: None}
)
def delete_expense_category(request, category_id: int):
    shop = request.user.shop
    services.delete_expense_category(shop=shop, category_id=category_id)
    return 204, None


# ===========================================================================
# Expenses
# ===========================================================================
@router.get("/expenses", response=list[ExpenseOut])
def list_expenses(
    request,
    category_id: Optional[int] = None,
    source_id: Optional[int] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_expenses(
        shop=shop,
        category_id=category_id,
        source_id=source_id,
        date_from=date_from,
        date_to=date_to,
        search=search,
    )


@router.post("/expenses", response={201: ExpenseOut})
def create_expense(request, payload: ExpenseIn):
    shop = request.user.shop
    expense = services.create_expense(
        shop=shop, user=request.user, data=payload
    )
    return 201, expense


@router.get("/expenses/{expense_id}", response=ExpenseOut)
def get_expense(request, expense_id: int):
    shop = request.user.shop
    return selectors.get_expense_by_id(shop=shop, expense_id=expense_id)


@router.put("/expenses/{expense_id}", response=ExpenseOut)
def update_expense(request, expense_id: int, payload: ExpenseUpdateIn):
    shop = request.user.shop
    return services.update_expense(
        shop=shop, expense_id=expense_id, data=payload
    )


@router.delete("/expenses/{expense_id}", response={204: None})
def delete_expense(request, expense_id: int):
    shop = request.user.shop
    services.delete_expense(shop=shop, expense_id=expense_id)
    return 204, None
