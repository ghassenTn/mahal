"""
Django Ninja API Router for the comptabilité module.

All endpoints require the shop to have comptabilite_enabled=True.
"""

from datetime import date
from typing import Optional

from django.core.exceptions import ValidationError
from ninja import Router

from src.modules.comptabilite import selectors, services
from src.modules.comptabilite.schemas import (
    BalanceCompteOut,
    CompteGeneralIn,
    CompteGeneralOut,
    CompteGeneralUpdateIn,
    CompteTiersOut,
    EcritureComptableIn,
    EcritureComptableListOut,
    EcritureComptableOut,
    JournalIn,
    JournalOut,
    JournalUpdateIn,
    LettrageIn,
    LettrageOut,
    LigneEcritureOut,
    LigneRapprochementOut,
    PointageLigneIn,
    RapprochementBancaireIn,
    RapprochementBancaireOut,
    TaxIn,
    TaxOut,
    TaxUpdateIn,
)

router = Router(tags=["Comptabilité"])


# ===========================================================================
# Guard: check comptabilite is enabled for the shop
# ===========================================================================
def _check_enabled(shop):
    if not getattr(shop, "comptabilite_enabled", False):
        raise ValidationError(
            "Le module Comptabilité n'est pas activé pour cette boutique. "
            "Activez-le dans les paramètres."
        )


# ===========================================================================
# Setup: seed plan comptable on first access
# ===========================================================================
def _ensure_setup(shop):
    _check_enabled(shop)
    services.ensure_plan_comptable(shop=shop)


# ===========================================================================
# Plan Comptable (Chart of Accounts)
# ===========================================================================
@router.get("/comptes", response=list[CompteGeneralOut])
def list_comptes(
    request,
    classe: Optional[str] = None,
    compte_type: Optional[str] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_comptes(
        shop=shop, classe=classe, compte_type=compte_type,
        is_active=is_active, search=search,
    )


@router.get("/comptes/{compte_id}", response=CompteGeneralOut)
def get_compte(request, compte_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_compte_by_id(shop=shop, compte_id=compte_id)


@router.post("/comptes", response={201: CompteGeneralOut})
def create_compte(request, payload: CompteGeneralIn):
    shop = request.user.shop
    _check_enabled(shop)
    compte = services.create_compte(shop=shop, data=payload)
    return 201, compte


@router.put("/comptes/{compte_id}", response=CompteGeneralOut)
def update_compte(request, compte_id: int, payload: CompteGeneralUpdateIn):
    shop = request.user.shop
    _check_enabled(shop)
    return services.update_compte(shop=shop, compte_id=compte_id, data=payload)


@router.delete("/comptes/{compte_id}", response={204: None})
def delete_compte(request, compte_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    services.delete_compte(shop=shop, compte_id=compte_id)
    return 204, None


# ===========================================================================
# Seed (force re-seed plan comptable)
# ===========================================================================
@router.post("/seed", response={200: dict})
def seed_plan_comptable(request):
    shop = request.user.shop
    _check_enabled(shop)
    services.seed_plan_comptable(shop=shop)
    return {"status": "ok", "message": "Plan comptable initialisé."}


# ===========================================================================
# Taxes (Tax Codes)
# ===========================================================================
@router.get("/taxes", response=list[TaxOut])
def list_taxes(
    request,
    tax_type: Optional[str] = None,
    is_active: Optional[bool] = None,
):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_taxes(
        shop=shop, tax_type=tax_type, is_active=is_active,
    )


@router.get("/taxes/{tax_id}", response=TaxOut)
def get_tax(request, tax_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_tax_by_id(shop=shop, tax_id=tax_id)


@router.post("/taxes", response={201: TaxOut})
def create_tax(request, payload: TaxIn):
    shop = request.user.shop
    _check_enabled(shop)
    tax = services.create_tax(shop=shop, data=payload)
    return 201, tax


@router.put("/taxes/{tax_id}", response=TaxOut)
def update_tax(request, tax_id: int, payload: TaxUpdateIn):
    shop = request.user.shop
    _check_enabled(shop)
    return services.update_tax(shop=shop, tax_id=tax_id, data=payload)


@router.delete("/taxes/{tax_id}", response={204: None})
def delete_tax(request, tax_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    services.delete_tax(shop=shop, tax_id=tax_id)
    return 204, None


# ===========================================================================
# Journaux (Accounting Journals)
# ===========================================================================
@router.get("/journaux", response=list[JournalOut])
def list_journaux(
    request,
    journal_type: Optional[str] = None,
    is_active: Optional[bool] = None,
):
    shop = request.user.shop
    _ensure_setup(shop)
    return selectors.get_journaux(
        shop=shop, journal_type=journal_type, is_active=is_active,
    )


@router.get("/journaux/{journal_id}", response=JournalOut)
def get_journal(request, journal_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_journal_by_id(shop=shop, journal_id=journal_id)


@router.post("/journaux", response={201: JournalOut})
def create_journal(request, payload: JournalIn):
    shop = request.user.shop
    _check_enabled(shop)
    journal = services.create_journal(shop=shop, data=payload)
    return 201, journal


@router.put("/journaux/{journal_id}", response=JournalOut)
def update_journal(request, journal_id: int, payload: JournalUpdateIn):
    shop = request.user.shop
    _check_enabled(shop)
    return services.update_journal(
        shop=shop, journal_id=journal_id, data=payload,
    )


@router.delete("/journaux/{journal_id}", response={204: None})
def delete_journal(request, journal_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    services.delete_journal(shop=shop, journal_id=journal_id)
    return 204, None


# ===========================================================================
# Comptes Tiers (Auxiliary Accounts)
# ===========================================================================
@router.get("/tiers", response=list[CompteTiersOut])
def list_comptes_tiers(
    request,
    tiers_type: Optional[str] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_comptes_tiers(
        shop=shop, tiers_type=tiers_type, search=search,
    )


@router.get("/tiers/{compte_tiers_id}", response=CompteTiersOut)
def get_compte_tiers(request, compte_tiers_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_compte_tiers_by_id(
        shop=shop, compte_tiers_id=compte_tiers_id,
    )


# ===========================================================================
# Écritures Comptables (Journal Entries)
# ===========================================================================
@router.get("/ecritures", response=list[EcritureComptableListOut])
def list_ecritures(
    request,
    journal_id: Optional[int] = None,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_ecritures(
        shop=shop, journal_id=journal_id,
        date_debut=date_debut, date_fin=date_fin,
        status=status, search=search,
    )


@router.get("/ecritures/{ecriture_id}", response=EcritureComptableOut)
def get_ecriture(request, ecriture_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_ecriture_by_id(shop=shop, ecriture_id=ecriture_id)


@router.post("/ecritures", response={201: EcritureComptableOut})
def create_ecriture(request, payload: EcritureComptableIn):
    shop = request.user.shop
    _check_enabled(shop)
    ecriture = services.create_ecriture(
        shop=shop, data=payload, user=request.user,
    )
    return 201, ecriture


@router.post("/ecritures/{ecriture_id}/validate", response=EcritureComptableOut)
def validate_ecriture(request, ecriture_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return services.validate_ecriture(shop=shop, ecriture_id=ecriture_id)


@router.delete("/ecritures/{ecriture_id}", response={204: None})
def delete_ecriture(request, ecriture_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    services.delete_ecriture(shop=shop, ecriture_id=ecriture_id)
    return 204, None


# ===========================================================================
# Grand Livre (per-account line listing)
# ===========================================================================
@router.get("/grand-livre/{compte_id}", response=list[LigneEcritureOut])
def grand_livre(
    request,
    compte_id: int,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    non_lettre_only: bool = False,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_lignes_for_compte(
        shop=shop, compte_id=compte_id,
        date_debut=date_debut, date_fin=date_fin,
        non_lettre_only=non_lettre_only,
    )


# ===========================================================================
# Balance Générale
# ===========================================================================
@router.get("/balance", response=list[BalanceCompteOut])
def balance_generale(
    request,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    compte_debut: Optional[str] = None,
    compte_fin: Optional[str] = None,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_balance(
        shop=shop,
        date_debut=date_debut, date_fin=date_fin,
        compte_debut=compte_debut, compte_fin=compte_fin,
    )


# ===========================================================================
# Lettrage (Invoice ↔ Payment matching)
# ===========================================================================
@router.get("/lettrage/non-lettrees/{compte_tiers_id}", response=list[LigneEcritureOut])
def lignes_non_lettrees(request, compte_tiers_id: int):
    """Get unmatched lines for a tiers account (for lettrage UI)."""
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_lignes_non_lettrees_for_tiers(
        shop=shop, compte_tiers_id=compte_tiers_id,
    )


@router.post("/lettrage", response={201: LettrageOut})
def lettrer(request, payload: LettrageIn):
    shop = request.user.shop
    _check_enabled(shop)
    lettrage = services.lettrer_lignes(
        shop=shop, ligne_ids=payload.ligne_ids, user=request.user,
    )
    return 201, lettrage


@router.delete("/lettrage/{lettrage_id}", response={204: None})
def delettrer(request, lettrage_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    services.delettrer(shop=shop, lettrage_id=lettrage_id)
    return 204, None


@router.get("/lettrages", response=list[LettrageOut])
def list_lettrages(
    request,
    compte_id: Optional[int] = None,
    compte_tiers_id: Optional[int] = None,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_lettrages(
        shop=shop, compte_id=compte_id, compte_tiers_id=compte_tiers_id,
    )


# ===========================================================================
# Rapprochement Bancaire (Bank Reconciliation)
# ===========================================================================
@router.get("/rapprochements", response=list[RapprochementBancaireOut])
def list_rapprochements(
    request,
    compte_banque_id: Optional[int] = None,
):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_rapprochements(
        shop=shop, compte_banque_id=compte_banque_id,
    )


@router.get("/rapprochements/{rapprochement_id}", response=RapprochementBancaireOut)
def get_rapprochement(request, rapprochement_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_rapprochement_by_id(
        shop=shop, rapprochement_id=rapprochement_id,
    )


@router.post("/rapprochements", response={201: RapprochementBancaireOut})
def create_rapprochement(request, payload: RapprochementBancaireIn):
    shop = request.user.shop
    _check_enabled(shop)
    rapprochement = services.create_rapprochement(
        shop=shop, data=payload, user=request.user,
    )
    return 201, rapprochement


@router.get(
    "/rapprochements/{rapprochement_id}/lignes",
    response=list[LigneRapprochementOut],
)
def list_lignes_rapprochement(request, rapprochement_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_lignes_rapprochement(
        shop=shop, rapprochement_id=rapprochement_id,
    )


@router.post(
    "/rapprochements/{rapprochement_id}/pointer",
    response=LigneRapprochementOut,
)
def pointer_ligne(request, rapprochement_id: int, payload: PointageLigneIn):
    shop = request.user.shop
    _check_enabled(shop)
    return services.pointer_ligne(
        shop=shop,
        rapprochement_id=rapprochement_id,
        ligne_ecriture_id=payload.ligne_ecriture_id,
        is_pointe=payload.is_pointe,
    )


@router.post(
    "/rapprochements/{rapprochement_id}/cloturer",
    response=RapprochementBancaireOut,
)
def cloturer_rapprochement(request, rapprochement_id: int):
    shop = request.user.shop
    _check_enabled(shop)
    return services.cloturer_rapprochement(
        shop=shop, rapprochement_id=rapprochement_id,
    )


# ===========================================================================
# Échéancier (Aged Receivables / Payables)
# ===========================================================================
@router.get("/echeancier", response=list)
def echeancier(
    request,
    tiers_type: str = "client",   # "client" or "fournisseur"
    as_of_date: Optional[date] = None,
):
    """Aged receivables (clients) or aged payables (fournisseurs)."""
    shop = request.user.shop
    _check_enabled(shop)
    return selectors.get_echeancier(
        shop=shop, tiers_type=tiers_type, as_of_date=as_of_date,
    )
