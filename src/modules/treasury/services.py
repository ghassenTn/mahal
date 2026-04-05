from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from src.modules.core.models import Shop, User
from src.modules.treasury.models import (
    CashMovement,
    CashSession,
    Expense,
    ExpenseCategory,
    FinancialAccount,
    FundTransfer,
)
from src.modules.treasury.schemas import (
    CloseSessionIn,
    ExpenseCategoryIn,
    ExpenseIn,
    ExpenseUpdateIn,
    FinancialAccountIn,
    FinancialAccountUpdateIn,
    FundTransferIn,
    CashMovementIn,
    OpenSessionIn,
)
from src.modules.treasury import selectors


# ===========================================================================
# FinancialAccount Services
# ===========================================================================
@transaction.atomic
def create_account(*, shop: Shop, data: FinancialAccountIn) -> FinancialAccount:
    name = data.name.strip()
    if not name:
        raise ValidationError("Le nom du compte est obligatoire.")

    if FinancialAccount.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"Un compte '{name}' existe déjà.")

    valid_types = [c[0] for c in FinancialAccount.AccountType.choices]
    if data.account_type not in valid_types:
        raise ValidationError(f"Type de compte invalide. Choix: {valid_types}")

    # If setting as default, un-default others of same type
    if data.is_default:
        FinancialAccount.objects.filter(
            shop=shop, account_type=data.account_type, is_default=True
        ).update(is_default=False)

    account = FinancialAccount.objects.create(
        shop=shop,
        name=name,
        account_type=data.account_type,
        initial_balance=data.initial_balance,
        balance=data.initial_balance,
        is_default=data.is_default,
        notes=data.notes.strip(),
    )
    return account


@transaction.atomic
def update_account(
    *, shop: Shop, account_id: int, data: FinancialAccountUpdateIn
) -> FinancialAccount:
    account = selectors.get_account_by_id(shop=shop, account_id=account_id)

    if data.name is not None:
        name = data.name.strip()
        if not name:
            raise ValidationError("Le nom du compte est obligatoire.")
        if (
            FinancialAccount.objects.filter(shop=shop, name=name)
            .exclude(id=account.id)
            .exists()
        ):
            raise ValidationError(f"Un compte '{name}' existe déjà.")
        account.name = name

    if data.notes is not None:
        account.notes = data.notes.strip()

    if data.is_active is not None:
        # Cannot deactivate account with open sessions
        if not data.is_active:
            open_count = CashSession.objects.filter(
                shop=shop, account=account, status=CashSession.Status.OPEN
            ).count()
            if open_count > 0:
                raise ValidationError(
                    "Impossible de désactiver un compte avec une session ouverte."
                )
        account.is_active = data.is_active

    account.save()
    return account


def delete_account(*, shop: Shop, account_id: int) -> None:
    account = selectors.get_account_by_id(shop=shop, account_id=account_id)
    if account.is_default:
        raise ValidationError("Impossible de supprimer le compte par défaut.")
    # Check for linked data
    if CashSession.objects.filter(shop=shop, account=account).exists():
        raise ValidationError(
            "Ce compte a des sessions de caisse. Désactivez-le au lieu de le supprimer."
        )
    if Expense.objects.filter(shop=shop, payment_source=account).exists():
        raise ValidationError(
            "Ce compte est lié à des dépenses. Désactivez-le au lieu de le supprimer."
        )
    account.delete()


# ===========================================================================
# CashSession Services
# ===========================================================================
@transaction.atomic
def open_session(
    *, shop: Shop, user: User, data: OpenSessionIn
) -> CashSession:
    account = selectors.get_account_by_id(shop=shop, account_id=data.account_id)

    if account.account_type != FinancialAccount.AccountType.CASH:
        raise ValidationError("Les sessions de caisse ne sont possibles que sur les comptes Caisse.")

    if not account.is_active:
        raise ValidationError("Ce compte est désactivé.")

    # Check no open session exists for this account
    existing = selectors.get_open_session(shop=shop, account_id=account.id)
    if existing:
        raise ValidationError(
            f"Une session est déjà ouverte sur '{account.name}' "
            f"(ouverte par {existing.opened_by.username if existing.opened_by else '?'})."
        )

    if data.opening_amount < 0:
        raise ValidationError("Le fond de caisse ne peut pas être négatif.")

    session = CashSession.objects.create(
        shop=shop,
        account=account,
        opened_by=user,
        status=CashSession.Status.OPEN,
        opening_amount=data.opening_amount,
        notes=data.notes.strip(),
    )
    return session


@transaction.atomic
def close_session(
    *, shop: Shop, user: User, session_id: int, data: CloseSessionIn
) -> CashSession:
    session = selectors.get_session_by_id(shop=shop, session_id=session_id)

    if session.status == CashSession.Status.CLOSED:
        raise ValidationError("Cette session est déjà clôturée.")

    if data.counted_amount < 0:
        raise ValidationError("Le montant compté ne peut pas être négatif.")

    # Calculate expected amount:
    # opening + cash sales + manual IN - manual OUT
    movements_in = sum(
        m.amount for m in session.movements.all() if m.movement_type == "in"
    )
    movements_out = sum(
        m.amount for m in session.movements.all() if m.movement_type == "out"
    )
    sales_cash = selectors._calc_session_sales_cash(session)

    expected = session.opening_amount + sales_cash + movements_in - movements_out
    discrepancy = data.counted_amount - expected

    session.status = CashSession.Status.CLOSED
    session.closed_by = user
    session.closed_at = timezone.now()
    session.counted_amount = data.counted_amount
    session.expected_amount = expected
    session.discrepancy = discrepancy
    session.notes = (session.notes + "\n" + data.notes.strip()).strip()
    session.save()

    # Update account balance to reflect the counted amount
    # The account balance should be updated to match what's actually in the drawer
    account = session.account
    account.balance = data.counted_amount
    account.save(update_fields=["balance"])

    # Automatically generate an accounting entry for the discrepancy if installed
    if discrepancy != Decimal("0"):
        from django.apps import apps
        if apps.is_installed("src.modules.comptabilite"):
            from src.modules.comptabilite.services import generate_ecriture_ecart_caisse
            try:
                generate_ecriture_ecart_caisse(
                    shop=shop,
                    session_id=session.id,
                    discrepancy=discrepancy,
                    account_name=account.name,
                    user=user,
                    # generate_ecriture_ecart_caisse handles the session_id internally now if we update it, 
                    # but let's be explicit if we added it to the signature.
                )
            except Exception as e:
                # Log but don't blow up the session closing if accounting is misconfigured
                # (e.g. Plan comptable not synced)
                import logging
                logger = logging.getLogger(__name__)
                logger.error(
                    f"Failed to generate discrepancy accounting entry for session {session.id}: {str(e)}"
                )

    return session


# ===========================================================================
# CashMovement Services
# ===========================================================================
@transaction.atomic
def create_cash_movement(
    *, shop: Shop, user: User, session_id: int, data: CashMovementIn
) -> CashMovement:
    session = selectors.get_session_by_id(shop=shop, session_id=session_id)

    if session.status == CashSession.Status.CLOSED:
        raise ValidationError("Impossible d'ajouter un mouvement à une session clôturée.")

    if data.movement_type not in ("in", "out"):
        raise ValidationError("Type de mouvement invalide. Choix: in, out.")

    if data.amount <= 0:
        raise ValidationError("Le montant doit être supérieur à 0.")

    reason = data.reason.strip()
    if not reason:
        raise ValidationError("Le motif est obligatoire.")

    movement = CashMovement.objects.create(
        shop=shop,
        session=session,
        movement_type=data.movement_type,
        amount=data.amount,
        reason=reason,
        performed_by=user,
    )

    # Update account balance
    account = session.account
    if data.movement_type == "in":
        account.balance += data.amount
    else:
        account.balance -= data.amount
    account.save(update_fields=["balance"])

    return movement


# ===========================================================================
# FundTransfer Services
# ===========================================================================
@transaction.atomic
def create_transfer(
    *, shop: Shop, user: User, data: FundTransferIn
) -> FundTransfer:
    if data.source_id == data.destination_id:
        raise ValidationError("La source et la destination doivent être différentes.")

    if data.amount <= 0:
        raise ValidationError("Le montant doit être supérieur à 0.")

    source = selectors.get_account_by_id(shop=shop, account_id=data.source_id)
    destination = selectors.get_account_by_id(shop=shop, account_id=data.destination_id)

    if not source.is_active:
        raise ValidationError(f"Le compte source '{source.name}' est désactivé.")
    if not destination.is_active:
        raise ValidationError(f"Le compte destination '{destination.name}' est désactivé.")

    if source.balance < data.amount:
        raise ValidationError(
            f"Solde insuffisant dans '{source.name}'. "
            f"Solde actuel : {source.balance}, montant demandé : {data.amount}."
        )

    transfer = FundTransfer.objects.create(
        shop=shop,
        source=source,
        destination=destination,
        amount=data.amount,
        reference=data.reference.strip(),
        notes=data.notes.strip(),
        performed_by=user,
    )

    # Update balances
    source.balance -= data.amount
    source.save(update_fields=["balance"])
    destination.balance += data.amount
    destination.save(update_fields=["balance"])

    return transfer


# ===========================================================================
# ExpenseCategory Services
# ===========================================================================
def create_expense_category(
    *, shop: Shop, data: ExpenseCategoryIn
) -> ExpenseCategory:
    name = data.name.strip()
    if not name:
        raise ValidationError("Le nom de la catégorie est obligatoire.")

    if ExpenseCategory.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"La catégorie '{name}' existe déjà.")

    return ExpenseCategory.objects.create(
        shop=shop,
        name=name,
        description=data.description.strip(),
    )


def update_expense_category(
    *, shop: Shop, category_id: int, data: ExpenseCategoryIn
) -> ExpenseCategory:
    category = selectors.get_expense_category_by_id(
        shop=shop, category_id=category_id
    )
    name = data.name.strip()
    if not name:
        raise ValidationError("Le nom de la catégorie est obligatoire.")

    if (
        ExpenseCategory.objects.filter(shop=shop, name=name)
        .exclude(id=category.id)
        .exists()
    ):
        raise ValidationError(f"La catégorie '{name}' existe déjà.")

    category.name = name
    category.description = data.description.strip()
    category.save()
    return category


def delete_expense_category(*, shop: Shop, category_id: int) -> None:
    category = selectors.get_expense_category_by_id(
        shop=shop, category_id=category_id
    )
    # Don't delete if expenses reference it — just nullify
    if Expense.objects.filter(shop=shop, category=category).exists():
        raise ValidationError(
            "Cette catégorie est utilisée par des dépenses. "
            "Vous ne pouvez pas la supprimer."
        )
    category.delete()


# ===========================================================================
# Expense Services
# ===========================================================================
@transaction.atomic
def create_expense(
    *, shop: Shop, user: User, data: ExpenseIn
) -> Expense:
    description = data.description.strip()
    if not description:
        raise ValidationError("La description est obligatoire.")

    if data.amount <= 0:
        raise ValidationError("Le montant doit être supérieur à 0.")

    if data.tva_amount < 0:
        raise ValidationError("Le montant TVA ne peut pas être négatif.")

    source = selectors.get_account_by_id(
        shop=shop, account_id=data.payment_source_id
    )
    if not source.is_active:
        raise ValidationError(f"Le compte '{source.name}' est désactivé.")

    total_amount = data.amount + data.tva_amount

    # Check category exists if provided
    category = None
    if data.category_id:
        category = selectors.get_expense_category_by_id(
            shop=shop, category_id=data.category_id
        )

    expense = Expense.objects.create(
        shop=shop,
        date=data.date,
        category=category,
        description=description,
        amount=data.amount,
        tva_amount=data.tva_amount,
        total_amount=total_amount,
        payment_source=source,
        reference=data.reference.strip(),
        notes=data.notes.strip(),
        created_by=user,
    )

    # Debit the payment source
    source.balance -= total_amount
    source.save(update_fields=["balance"])

    return expense


@transaction.atomic
def update_expense(
    *, shop: Shop, expense_id: int, data: ExpenseUpdateIn
) -> Expense:
    expense = selectors.get_expense_by_id(shop=shop, expense_id=expense_id)
    old_total = expense.total_amount
    old_source = expense.payment_source

    if data.description is not None:
        desc = data.description.strip()
        if not desc:
            raise ValidationError("La description est obligatoire.")
        expense.description = desc

    if data.date is not None:
        expense.date = data.date

    if data.reference is not None:
        expense.reference = data.reference.strip()

    if data.notes is not None:
        expense.notes = data.notes.strip()

    if data.category_id is not None:
        category = selectors.get_expense_category_by_id(
            shop=shop, category_id=data.category_id
        )
        expense.category = category

    # Handle amount changes
    new_amount = data.amount if data.amount is not None else expense.amount
    new_tva = data.tva_amount if data.tva_amount is not None else expense.tva_amount

    if new_amount <= 0:
        raise ValidationError("Le montant doit être supérieur à 0.")
    if new_tva < 0:
        raise ValidationError("Le montant TVA ne peut pas être négatif.")

    expense.amount = new_amount
    expense.tva_amount = new_tva
    expense.total_amount = new_amount + new_tva

    # Handle source change
    new_source = old_source
    if data.payment_source_id is not None and data.payment_source_id != old_source.id:
        new_source = selectors.get_account_by_id(
            shop=shop, account_id=data.payment_source_id
        )
        if not new_source.is_active:
            raise ValidationError(f"Le compte '{new_source.name}' est désactivé.")
        expense.payment_source = new_source

    expense.save()

    # Reconcile balances
    # Reverse old debit
    old_source.balance += old_total
    old_source.save(update_fields=["balance"])
    # Apply new debit
    new_source.refresh_from_db()
    new_source.balance -= expense.total_amount
    new_source.save(update_fields=["balance"])

    return expense


@transaction.atomic
def delete_expense(*, shop: Shop, expense_id: int) -> None:
    expense = selectors.get_expense_by_id(shop=shop, expense_id=expense_id)

    # Reverse the debit
    source = expense.payment_source
    source.balance += expense.total_amount
    source.save(update_fields=["balance"])

    expense.delete()


# ===========================================================================
# Setup Helpers
# ===========================================================================
def ensure_default_accounts(*, shop: Shop) -> None:
    """
    Create default accounts for a shop if none exist.
    Called when the treasury module is first accessed.
    """
    if not FinancialAccount.objects.filter(shop=shop).exists():
        FinancialAccount.objects.create(
            shop=shop,
            name="Caisse Principale",
            account_type=FinancialAccount.AccountType.CASH,
            is_default=True,
            balance=Decimal("0"),
            initial_balance=Decimal("0"),
        )


DEFAULT_EXPENSE_CATEGORIES = [
    "Loyer",
    "STEG (Électricité / Gaz)",
    "Internet / Téléphone",
    "Salaires",
    "Transport / Livraison",
    "Fournitures de bureau",
    "Entretien / Réparations locaux",
    "Publicité / Marketing",
    "Assurances",
    "Impôts / Taxes",
    "Divers",
]


def ensure_default_expense_categories(*, shop: Shop) -> None:
    """
    Seed default expense categories for a shop if none exist.
    """
    if not ExpenseCategory.objects.filter(shop=shop).exists():
        ExpenseCategory.objects.bulk_create([
            ExpenseCategory(shop=shop, name=name)
            for name in DEFAULT_EXPENSE_CATEGORIES
        ])
