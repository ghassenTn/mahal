import pytest
from decimal import Decimal

from django.core.exceptions import ValidationError

from src.modules.treasury.models import (
    CashMovement,
    CashSession,
    Expense,
    ExpenseCategory,
    FinancialAccount,
    FundTransfer,
)
from src.modules.treasury import selectors, services
from src.modules.treasury.schemas import (
    CashMovementIn,
    CloseSessionIn,
    ExpenseCategoryIn,
    ExpenseIn,
    ExpenseUpdateIn,
    FinancialAccountIn,
    FinancialAccountUpdateIn,
    FundTransferIn,
    OpenSessionIn,
)


# ===========================================================================
# Fixtures
# ===========================================================================
@pytest.fixture
def cash_account(db, shop):
    return FinancialAccount.objects.create(
        shop=shop,
        name="Caisse Principale",
        account_type="cash",
        is_default=True,
        balance=Decimal("0"),
        initial_balance=Decimal("0"),
    )


@pytest.fixture
def bank_account(db, shop):
    return FinancialAccount.objects.create(
        shop=shop,
        name="BIAT",
        account_type="bank",
        balance=Decimal("5000"),
        initial_balance=Decimal("5000"),
    )


@pytest.fixture
def intermediate_account(db, shop):
    return FinancialAccount.objects.create(
        shop=shop,
        name="Attente TPE",
        account_type="intermediate",
        balance=Decimal("0"),
        initial_balance=Decimal("0"),
    )


@pytest.fixture
def open_session(db, shop, user, cash_account):
    return CashSession.objects.create(
        shop=shop,
        account=cash_account,
        opened_by=user,
        status=CashSession.Status.OPEN,
        opening_amount=Decimal("50"),
    )


@pytest.fixture
def expense_category(db, shop):
    return ExpenseCategory.objects.create(shop=shop, name="Loyer")


@pytest.fixture
def expense_category2(db, shop):
    return ExpenseCategory.objects.create(shop=shop, name="STEG")


# ===========================================================================
# FinancialAccount Tests
# ===========================================================================
class TestFinancialAccounts:
    def test_create_account(self, shop):
        data = FinancialAccountIn(
            name="Caisse Test",
            account_type="cash",
            initial_balance=Decimal("100"),
            is_default=True,
        )
        account = services.create_account(shop=shop, data=data)
        assert account.name == "Caisse Test"
        assert account.balance == Decimal("100")
        assert account.is_default is True

    def test_create_account_duplicate_name(self, shop, cash_account):
        data = FinancialAccountIn(name="Caisse Principale", account_type="cash")
        with pytest.raises(ValidationError, match="existe déjà"):
            services.create_account(shop=shop, data=data)

    def test_create_account_blank_name(self, shop):
        data = FinancialAccountIn(name="  ", account_type="cash")
        with pytest.raises(ValidationError, match="obligatoire"):
            services.create_account(shop=shop, data=data)

    def test_create_account_invalid_type(self, shop):
        data = FinancialAccountIn(name="Test", account_type="invalid")
        with pytest.raises(ValidationError, match="invalide"):
            services.create_account(shop=shop, data=data)

    def test_update_account(self, shop, cash_account):
        data = FinancialAccountUpdateIn(name="Caisse Secondaire")
        updated = services.update_account(
            shop=shop, account_id=cash_account.id, data=data
        )
        assert updated.name == "Caisse Secondaire"

    def test_update_account_duplicate_name(self, shop, cash_account, bank_account):
        data = FinancialAccountUpdateIn(name="BIAT")
        with pytest.raises(ValidationError, match="existe déjà"):
            services.update_account(
                shop=shop, account_id=cash_account.id, data=data
            )

    def test_deactivate_account_with_open_session(
        self, shop, cash_account, open_session
    ):
        data = FinancialAccountUpdateIn(is_active=False)
        with pytest.raises(ValidationError, match="session ouverte"):
            services.update_account(
                shop=shop, account_id=cash_account.id, data=data
            )

    def test_delete_default_account(self, shop, cash_account):
        with pytest.raises(ValidationError, match="par défaut"):
            services.delete_account(shop=shop, account_id=cash_account.id)

    def test_delete_account_with_sessions(self, shop, cash_account, open_session):
        cash_account.is_default = False
        cash_account.save()
        with pytest.raises(ValidationError, match="sessions"):
            services.delete_account(shop=shop, account_id=cash_account.id)

    def test_list_accounts(self, shop, cash_account, bank_account):
        accounts = selectors.get_accounts(shop=shop)
        assert accounts.count() == 2

    def test_list_accounts_by_type(self, shop, cash_account, bank_account):
        cash = selectors.get_accounts(shop=shop, account_type="cash")
        assert cash.count() == 1
        assert cash.first().name == "Caisse Principale"

    def test_tenant_isolation(self, shop, other_shop, cash_account):
        accounts = selectors.get_accounts(shop=other_shop)
        assert accounts.count() == 0

    def test_new_default_unsets_old(self, shop, cash_account):
        data = FinancialAccountIn(
            name="Caisse 2", account_type="cash", is_default=True
        )
        new_account = services.create_account(shop=shop, data=data)
        cash_account.refresh_from_db()
        assert new_account.is_default is True
        assert cash_account.is_default is False


# ===========================================================================
# CashSession Tests
# ===========================================================================
class TestCashSessions:
    def test_open_session(self, shop, user, cash_account):
        data = OpenSessionIn(
            account_id=cash_account.id, opening_amount=Decimal("50")
        )
        session = services.open_session(shop=shop, user=user, data=data)
        assert session.status == "open"
        assert session.opening_amount == Decimal("50")
        assert session.opened_by == user

    def test_cannot_open_two_sessions(self, shop, user, cash_account, open_session):
        data = OpenSessionIn(account_id=cash_account.id)
        with pytest.raises(ValidationError, match="déjà ouverte"):
            services.open_session(shop=shop, user=user, data=data)

    def test_cannot_open_on_bank(self, shop, user, bank_account):
        data = OpenSessionIn(account_id=bank_account.id)
        with pytest.raises(ValidationError, match="Caisse"):
            services.open_session(shop=shop, user=user, data=data)

    def test_negative_opening(self, shop, user, cash_account):
        data = OpenSessionIn(
            account_id=cash_account.id, opening_amount=Decimal("-10")
        )
        with pytest.raises(ValidationError, match="négatif"):
            services.open_session(shop=shop, user=user, data=data)

    def test_close_session(self, shop, user, open_session):
        data = CloseSessionIn(counted_amount=Decimal("50"))
        closed = services.close_session(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        assert closed.status == "closed"
        assert closed.counted_amount == Decimal("50")
        assert closed.closed_by == user
        assert closed.closed_at is not None

    def test_close_session_with_discrepancy(self, shop, user, open_session):
        data = CloseSessionIn(counted_amount=Decimal("45"))
        closed = services.close_session(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        # Expected = 50 (opening) + 0 (sales) + 0 (in) - 0 (out) = 50
        # Discrepancy = 45 - 50 = -5
        assert closed.discrepancy == Decimal("-5")

    def test_close_session_generates_accounting_discrepancy(self, shop, user, open_session):
        """Test that closing a session with a discrepancy generates an accounting entry."""
        from django.apps import apps
        if not apps.is_installed("src.modules.comptabilite"):
            return

        from src.modules.comptabilite.models import CompteGeneral, EcritureComptable
        from src.modules.comptabilite.services import seed_plan_comptable

        seed_plan_comptable(shop=shop)

        data = CloseSessionIn(
            counted_amount=Decimal("30"), # Opening is 50, missing 20
            notes="Missing 20 DT",
        )
        session = services.close_session(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        assert session.discrepancy == Decimal("-20")

        ecriture = EcritureComptable.objects.filter(
            shop=shop,
            source_type="cash_session_close",
            source_id=session.id
        ).first()

        assert ecriture is not None
        assert ecriture.total_debit == Decimal("20")
        assert ecriture.total_credit == Decimal("20")

        lignes = list(ecriture.lignes.all())
        assert len(lignes) == 2

        compte_658 = CompteGeneral.objects.get(shop=shop, numero="658")
        compte_531 = CompteGeneral.objects.get(shop=shop, numero="531")

        ligne_debit = next(l for l in lignes if l.debit == Decimal("20"))
        ligne_credit = next(l for l in lignes if l.credit == Decimal("20"))

        assert ligne_debit.compte == compte_658
        assert ligne_credit.compte == compte_531

    def test_close_already_closed(self, shop, user, open_session):
        data = CloseSessionIn(counted_amount=Decimal("50"))
        services.close_session(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        with pytest.raises(ValidationError, match="déjà clôturée"):
            services.close_session(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_close_negative_counted(self, shop, user, open_session):
        data = CloseSessionIn(counted_amount=Decimal("-10"))
        with pytest.raises(ValidationError, match="négatif"):
            services.close_session(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_list_sessions(self, shop, open_session):
        sessions = selectors.get_sessions(shop=shop)
        assert sessions.count() == 1

    def test_list_sessions_by_status(self, shop, open_session):
        assert selectors.get_sessions(shop=shop, status="open").count() == 1
        assert selectors.get_sessions(shop=shop, status="closed").count() == 0

    def test_get_open_session(self, shop, cash_account, open_session):
        session = selectors.get_open_session(
            shop=shop, account_id=cash_account.id
        )
        assert session is not None
        assert session.id == open_session.id

    def test_session_tenant_isolation(self, shop, other_shop, open_session):
        sessions = selectors.get_sessions(shop=other_shop)
        assert sessions.count() == 0


# ===========================================================================
# CashMovement Tests
# ===========================================================================
class TestCashMovements:
    def test_create_movement_out(self, shop, user, open_session, cash_account):
        # Set some initial balance
        cash_account.balance = Decimal("100")
        cash_account.save()

        data = CashMovementIn(
            movement_type="out", amount=Decimal("20"), reason="Ftour"
        )
        movement = services.create_cash_movement(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        assert movement.movement_type == "out"
        assert movement.amount == Decimal("20")
        assert movement.reason == "Ftour"

        cash_account.refresh_from_db()
        assert cash_account.balance == Decimal("80")

    def test_create_movement_in(self, shop, user, open_session, cash_account):
        data = CashMovementIn(
            movement_type="in", amount=Decimal("15"), reason="Remboursement client"
        )
        movement = services.create_cash_movement(
            shop=shop, user=user, session_id=open_session.id, data=data
        )
        assert movement.movement_type == "in"

        cash_account.refresh_from_db()
        assert cash_account.balance == Decimal("15")

    def test_movement_on_closed_session(self, shop, user, open_session):
        # Close the session first
        services.close_session(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CloseSessionIn(counted_amount=Decimal("50")),
        )
        data = CashMovementIn(
            movement_type="out", amount=Decimal("10"), reason="Test"
        )
        with pytest.raises(ValidationError, match="clôturée"):
            services.create_cash_movement(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_movement_zero_amount(self, shop, user, open_session):
        data = CashMovementIn(
            movement_type="out", amount=Decimal("0"), reason="Test"
        )
        with pytest.raises(ValidationError, match="supérieur à 0"):
            services.create_cash_movement(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_movement_no_reason(self, shop, user, open_session):
        data = CashMovementIn(
            movement_type="out", amount=Decimal("10"), reason="  "
        )
        with pytest.raises(ValidationError, match="motif"):
            services.create_cash_movement(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_movement_invalid_type(self, shop, user, open_session):
        data = CashMovementIn(
            movement_type="invalid", amount=Decimal("10"), reason="Test"
        )
        with pytest.raises(ValidationError, match="invalide"):
            services.create_cash_movement(
                shop=shop, user=user, session_id=open_session.id, data=data
            )

    def test_session_close_accounts_for_movements(
        self, shop, user, open_session, cash_account
    ):
        """Closing session after movements calculates correct expected amount."""
        # Manual in: +30
        services.create_cash_movement(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CashMovementIn(
                movement_type="in", amount=Decimal("30"), reason="Apport"
            ),
        )
        # Manual out: -10
        services.create_cash_movement(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CashMovementIn(
                movement_type="out", amount=Decimal("10"), reason="Ftour"
            ),
        )
        # Expected = 50 (opening) + 0 (sales) + 30 (in) - 10 (out) = 70
        closed = services.close_session(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CloseSessionIn(counted_amount=Decimal("65")),
        )
        assert closed.expected_amount == Decimal("70")
        assert closed.discrepancy == Decimal("-5")

    def test_list_movements(self, shop, user, open_session):
        services.create_cash_movement(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CashMovementIn(
                movement_type="in", amount=Decimal("10"), reason="R1"
            ),
        )
        services.create_cash_movement(
            shop=shop,
            user=user,
            session_id=open_session.id,
            data=CashMovementIn(
                movement_type="out", amount=Decimal("5"), reason="R2"
            ),
        )
        movements = selectors.get_movements(
            shop=shop, session_id=open_session.id
        )
        assert movements.count() == 2


# ===========================================================================
# FundTransfer Tests
# ===========================================================================
class TestFundTransfers:
    def test_create_transfer(self, shop, user, cash_account, bank_account):
        cash_account.balance = Decimal("1000")
        cash_account.save()

        data = FundTransferIn(
            source_id=cash_account.id,
            destination_id=bank_account.id,
            amount=Decimal("500"),
            reference="Versement hebdo",
        )
        transfer = services.create_transfer(
            shop=shop, user=user, data=data
        )
        assert transfer.amount == Decimal("500")

        cash_account.refresh_from_db()
        bank_account.refresh_from_db()
        assert cash_account.balance == Decimal("500")
        assert bank_account.balance == Decimal("5500")

    def test_transfer_same_account(self, shop, user, cash_account):
        data = FundTransferIn(
            source_id=cash_account.id,
            destination_id=cash_account.id,
            amount=Decimal("100"),
        )
        with pytest.raises(ValidationError, match="différentes"):
            services.create_transfer(shop=shop, user=user, data=data)

    def test_transfer_zero_amount(self, shop, user, cash_account, bank_account):
        data = FundTransferIn(
            source_id=cash_account.id,
            destination_id=bank_account.id,
            amount=Decimal("0"),
        )
        with pytest.raises(ValidationError, match="supérieur à 0"):
            services.create_transfer(shop=shop, user=user, data=data)

    def test_transfer_insufficient_balance(
        self, shop, user, cash_account, bank_account
    ):
        data = FundTransferIn(
            source_id=cash_account.id,
            destination_id=bank_account.id,
            amount=Decimal("9999"),
        )
        with pytest.raises(ValidationError, match="insuffisant"):
            services.create_transfer(shop=shop, user=user, data=data)

    def test_transfer_inactive_source(self, shop, user, cash_account, bank_account):
        cash_account.is_active = False
        cash_account.save()

        data = FundTransferIn(
            source_id=cash_account.id,
            destination_id=bank_account.id,
            amount=Decimal("10"),
        )
        with pytest.raises(ValidationError, match="désactivé"):
            services.create_transfer(shop=shop, user=user, data=data)

    def test_list_transfers(self, shop, user, cash_account, bank_account):
        cash_account.balance = Decimal("1000")
        cash_account.save()

        services.create_transfer(
            shop=shop,
            user=user,
            data=FundTransferIn(
                source_id=cash_account.id,
                destination_id=bank_account.id,
                amount=Decimal("100"),
            ),
        )
        transfers = selectors.get_transfers(shop=shop)
        assert transfers.count() == 1


# ===========================================================================
# ExpenseCategory Tests
# ===========================================================================
class TestExpenseCategories:
    def test_create_category(self, shop):
        data = ExpenseCategoryIn(name="Internet")
        cat = services.create_expense_category(shop=shop, data=data)
        assert cat.name == "Internet"

    def test_create_category_duplicate(self, shop, expense_category):
        data = ExpenseCategoryIn(name="Loyer")
        with pytest.raises(ValidationError, match="existe déjà"):
            services.create_expense_category(shop=shop, data=data)

    def test_create_category_blank(self, shop):
        data = ExpenseCategoryIn(name="  ")
        with pytest.raises(ValidationError, match="obligatoire"):
            services.create_expense_category(shop=shop, data=data)

    def test_update_category(self, shop, expense_category):
        data = ExpenseCategoryIn(name="Loyer Magasin")
        updated = services.update_expense_category(
            shop=shop, category_id=expense_category.id, data=data
        )
        assert updated.name == "Loyer Magasin"

    def test_delete_category(self, shop, expense_category):
        services.delete_expense_category(
            shop=shop, category_id=expense_category.id
        )
        assert ExpenseCategory.objects.filter(shop=shop).count() == 0

    def test_delete_category_with_expenses(
        self, shop, user, expense_category, cash_account
    ):
        from datetime import date

        Expense.objects.create(
            shop=shop,
            date=date.today(),
            category=expense_category,
            description="Test",
            amount=Decimal("100"),
            total_amount=Decimal("100"),
            payment_source=cash_account,
            created_by=user,
        )
        with pytest.raises(ValidationError, match="utilisée"):
            services.delete_expense_category(
                shop=shop, category_id=expense_category.id
            )

    def test_list_categories(self, shop, expense_category, expense_category2):
        cats = selectors.get_expense_categories(shop=shop)
        assert cats.count() == 2

    def test_tenant_isolation(self, shop, other_shop, expense_category):
        cats = selectors.get_expense_categories(shop=other_shop)
        assert cats.count() == 0


# ===========================================================================
# Expense Tests
# ===========================================================================
class TestExpenses:
    def test_create_expense(self, shop, user, cash_account, expense_category):
        from datetime import date

        cash_account.balance = Decimal("500")
        cash_account.save()

        data = ExpenseIn(
            date=date.today(),
            category_id=expense_category.id,
            description="Loyer janvier",
            amount=Decimal("300"),
            tva_amount=Decimal("57"),
            payment_source_id=cash_account.id,
        )
        expense = services.create_expense(shop=shop, user=user, data=data)
        assert expense.total_amount == Decimal("357")
        assert expense.created_by == user

        cash_account.refresh_from_db()
        assert cash_account.balance == Decimal("143")  # 500 - 357

    def test_create_expense_no_category(self, shop, user, cash_account):
        from datetime import date

        cash_account.balance = Decimal("500")
        cash_account.save()

        data = ExpenseIn(
            date=date.today(),
            description="Divers",
            amount=Decimal("50"),
            payment_source_id=cash_account.id,
        )
        expense = services.create_expense(shop=shop, user=user, data=data)
        assert expense.category is None
        assert expense.total_amount == Decimal("50")

    def test_create_expense_blank_description(self, shop, user, cash_account):
        from datetime import date

        data = ExpenseIn(
            date=date.today(),
            description="  ",
            amount=Decimal("50"),
            payment_source_id=cash_account.id,
        )
        with pytest.raises(ValidationError, match="obligatoire"):
            services.create_expense(shop=shop, user=user, data=data)

    def test_create_expense_zero_amount(self, shop, user, cash_account):
        from datetime import date

        data = ExpenseIn(
            date=date.today(),
            description="Test",
            amount=Decimal("0"),
            payment_source_id=cash_account.id,
        )
        with pytest.raises(ValidationError, match="supérieur à 0"):
            services.create_expense(shop=shop, user=user, data=data)

    def test_create_expense_negative_tva(self, shop, user, cash_account):
        from datetime import date

        data = ExpenseIn(
            date=date.today(),
            description="Test",
            amount=Decimal("50"),
            tva_amount=Decimal("-5"),
            payment_source_id=cash_account.id,
        )
        with pytest.raises(ValidationError, match="négatif"):
            services.create_expense(shop=shop, user=user, data=data)

    def test_create_expense_inactive_source(self, shop, user, cash_account):
        from datetime import date

        cash_account.is_active = False
        cash_account.save()

        data = ExpenseIn(
            date=date.today(),
            description="Test",
            amount=Decimal("50"),
            payment_source_id=cash_account.id,
        )
        with pytest.raises(ValidationError, match="désactivé"):
            services.create_expense(shop=shop, user=user, data=data)

    def test_update_expense(self, shop, user, cash_account, expense_category):
        from datetime import date

        cash_account.balance = Decimal("500")
        cash_account.save()

        expense = services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                category_id=expense_category.id,
                description="Loyer",
                amount=Decimal("200"),
                payment_source_id=cash_account.id,
            ),
        )
        # Balance = 500 - 200 = 300

        updated = services.update_expense(
            shop=shop,
            expense_id=expense.id,
            data=ExpenseUpdateIn(amount=Decimal("250")),
        )
        assert updated.total_amount == Decimal("250")

        cash_account.refresh_from_db()
        assert cash_account.balance == Decimal("250")  # 500 - 250

    def test_delete_expense_reverses_balance(
        self, shop, user, cash_account, expense_category
    ):
        from datetime import date

        cash_account.balance = Decimal("500")
        cash_account.save()

        expense = services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="Loyer",
                amount=Decimal("200"),
                payment_source_id=cash_account.id,
            ),
        )
        # Balance = 300

        services.delete_expense(shop=shop, expense_id=expense.id)
        cash_account.refresh_from_db()
        assert cash_account.balance == Decimal("500")  # Reversed

    def test_list_expenses(self, shop, user, cash_account):
        from datetime import date

        cash_account.balance = Decimal("1000")
        cash_account.save()

        services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="D1",
                amount=Decimal("50"),
                payment_source_id=cash_account.id,
            ),
        )
        services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="D2",
                amount=Decimal("75"),
                payment_source_id=cash_account.id,
            ),
        )
        expenses = selectors.get_expenses(shop=shop)
        assert expenses.count() == 2

    def test_search_expenses(self, shop, user, cash_account):
        from datetime import date

        cash_account.balance = Decimal("1000")
        cash_account.save()

        services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="Facture STEG",
                amount=Decimal("120"),
                payment_source_id=cash_account.id,
            ),
        )
        services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="Loyer magasin",
                amount=Decimal("800"),
                payment_source_id=cash_account.id,
            ),
        )
        found = selectors.get_expenses(shop=shop, search="STEG")
        assert found.count() == 1

    def test_tenant_isolation(self, shop, other_shop, user, cash_account):
        from datetime import date

        cash_account.balance = Decimal("1000")
        cash_account.save()

        services.create_expense(
            shop=shop,
            user=user,
            data=ExpenseIn(
                date=date.today(),
                description="Test",
                amount=Decimal("50"),
                payment_source_id=cash_account.id,
            ),
        )
        expenses = selectors.get_expenses(shop=other_shop)
        assert expenses.count() == 0


# ===========================================================================
# Treasury Overview Tests
# ===========================================================================
class TestTreasuryOverview:
    def test_overview(self, shop, cash_account, bank_account):
        overview = selectors.get_treasury_overview(shop=shop)
        assert overview["total_cash"] == Decimal("0")
        assert overview["total_bank"] == Decimal("5000")
        assert overview["grand_total"] == Decimal("5000")
        assert overview["open_sessions_count"] == 0
        assert len(overview["accounts"]) == 2

    def test_overview_empty_shop(self, other_shop):
        overview = selectors.get_treasury_overview(shop=other_shop)
        assert overview["grand_total"] == Decimal("0")
        assert len(overview["accounts"]) == 0


# ===========================================================================
# Default Setup Tests
# ===========================================================================
class TestSetupHelpers:
    def test_ensure_default_accounts(self, shop):
        services.ensure_default_accounts(shop=shop)
        accounts = FinancialAccount.objects.filter(shop=shop)
        assert accounts.count() == 1
        assert accounts.first().name == "Caisse Principale"
        assert accounts.first().is_default is True

    def test_ensure_default_accounts_idempotent(self, shop, cash_account):
        services.ensure_default_accounts(shop=shop)
        # Should not create another since one already exists
        accounts = FinancialAccount.objects.filter(shop=shop)
        assert accounts.count() == 1

    def test_ensure_default_expense_categories(self, shop):
        services.ensure_default_expense_categories(shop=shop)
        cats = ExpenseCategory.objects.filter(shop=shop)
        assert cats.count() == len(services.DEFAULT_EXPENSE_CATEGORIES)

    def test_ensure_default_categories_idempotent(self, shop, expense_category):
        services.ensure_default_expense_categories(shop=shop)
        # Should not create defaults since categories already exist
        cats = ExpenseCategory.objects.filter(shop=shop)
        assert cats.count() == 1
