"""
Read-only selectors for the comptabilité module.
"""

from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from django.db.models import Q, QuerySet, Sum
from django.shortcuts import get_object_or_404

from src.modules.core.models import Shop

from src.modules.comptabilite.models import (
    CompteGeneral,
    CompteTiers,
    EcritureComptable,
    Journal,
    Lettrage,
    LigneEcriture,
    LigneRapprochement,
    RapprochementBancaire,
    Tax,
)


# ===========================================================================
# Tax selectors
# ===========================================================================
def get_taxes(
    *,
    shop: Shop,
    tax_type: Optional[str] = None,
    is_active: Optional[bool] = None,
) -> QuerySet[Tax]:
    qs = Tax.objects.filter(shop=shop).select_related("compte")
    if tax_type:
        qs = qs.filter(tax_type=tax_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    return qs


def get_tax_by_id(*, shop: Shop, tax_id: int) -> Tax:
    return get_object_or_404(
        Tax.objects.select_related("compte"), shop=shop, id=tax_id,
    )


# ===========================================================================
# CompteGeneral selectors
# ===========================================================================
def get_comptes(
    *,
    shop: Shop,
    classe: Optional[str] = None,
    compte_type: Optional[str] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
) -> QuerySet[CompteGeneral]:
    qs = CompteGeneral.objects.filter(shop=shop)
    if classe:
        qs = qs.filter(classe=classe)
    if compte_type:
        qs = qs.filter(compte_type=compte_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    if search:
        qs = qs.filter(
            Q(numero__icontains=search) | Q(intitule__icontains=search)
        )
    return qs


def get_compte_by_id(*, shop: Shop, compte_id: int) -> CompteGeneral:
    return get_object_or_404(CompteGeneral, shop=shop, id=compte_id)


def get_compte_by_numero(*, shop: Shop, numero: str) -> Optional[CompteGeneral]:
    return CompteGeneral.objects.filter(shop=shop, numero=numero).first()


# ===========================================================================
# Journal selectors
# ===========================================================================
def get_journaux(
    *,
    shop: Shop,
    journal_type: Optional[str] = None,
    is_active: Optional[bool] = None,
) -> QuerySet[Journal]:
    qs = Journal.objects.filter(shop=shop).select_related("compte_contrepartie")
    if journal_type:
        qs = qs.filter(journal_type=journal_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    return qs


def get_journal_by_id(*, shop: Shop, journal_id: int) -> Journal:
    return get_object_or_404(
        Journal.objects.select_related("compte_contrepartie"),
        shop=shop,
        id=journal_id,
    )


def get_journal_by_code(*, shop: Shop, code: str) -> Optional[Journal]:
    return Journal.objects.filter(shop=shop, code=code).first()


# ===========================================================================
# CompteTiers selectors
# ===========================================================================
def get_comptes_tiers(
    *,
    shop: Shop,
    tiers_type: Optional[str] = None,
    search: Optional[str] = None,
) -> QuerySet[CompteTiers]:
    qs = CompteTiers.objects.filter(shop=shop).select_related("compte_collectif")
    if tiers_type:
        qs = qs.filter(tiers_type=tiers_type)
    if search:
        qs = qs.filter(
            Q(numero__icontains=search) | Q(intitule__icontains=search)
        )
    return qs


def get_compte_tiers_by_id(*, shop: Shop, compte_tiers_id: int) -> CompteTiers:
    return get_object_or_404(
        CompteTiers.objects.select_related("compte_collectif"),
        shop=shop,
        id=compte_tiers_id,
    )


# ===========================================================================
# EcritureComptable selectors
# ===========================================================================
def get_ecritures(
    *,
    shop: Shop,
    journal_id: Optional[int] = None,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
) -> QuerySet[EcritureComptable]:
    qs = EcritureComptable.objects.filter(shop=shop).select_related("journal")
    if journal_id:
        qs = qs.filter(journal_id=journal_id)
    if date_debut:
        qs = qs.filter(date_ecriture__gte=date_debut)
    if date_fin:
        qs = qs.filter(date_ecriture__lte=date_fin)
    if status:
        qs = qs.filter(status=status)
    if search:
        qs = qs.filter(
            Q(libelle__icontains=search) | Q(numero_piece__icontains=search)
        )
    return qs


def get_ecriture_by_id(*, shop: Shop, ecriture_id: int) -> EcritureComptable:
    return get_object_or_404(
        EcritureComptable.objects.select_related("journal").prefetch_related(
            "lignes__compte", "lignes__compte_tiers"
        ),
        shop=shop,
        id=ecriture_id,
    )


def get_ecritures_by_source(
    *, shop: Shop, source_type: str, source_id: int
) -> QuerySet[EcritureComptable]:
    return EcritureComptable.objects.filter(
        shop=shop, source_type=source_type, source_id=source_id
    ).select_related("journal")


# ===========================================================================
# LigneEcriture selectors
# ===========================================================================
def get_lignes_for_compte(
    *,
    shop: Shop,
    compte_id: int,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    non_lettre_only: bool = False,
) -> QuerySet[LigneEcriture]:
    """Grand Livre: all lines for a specific account."""
    qs = LigneEcriture.objects.filter(
        shop=shop, compte_id=compte_id
    ).select_related("ecriture__journal", "compte", "compte_tiers")
    if date_debut:
        qs = qs.filter(ecriture__date_ecriture__gte=date_debut)
    if date_fin:
        qs = qs.filter(ecriture__date_ecriture__lte=date_fin)
    if non_lettre_only:
        qs = qs.filter(is_lettre=False)
    return qs.order_by("ecriture__date_ecriture", "id")


def get_lignes_non_lettrees_for_tiers(
    *, shop: Shop, compte_tiers_id: int
) -> QuerySet[LigneEcriture]:
    """Un-matched lines for a specific tiers account (for lettrage)."""
    return LigneEcriture.objects.filter(
        shop=shop, compte_tiers_id=compte_tiers_id, is_lettre=False
    ).select_related("ecriture__journal", "compte").order_by(
        "ecriture__date_ecriture", "id"
    )


# ===========================================================================
# Balance selectors
# ===========================================================================
def get_balance(
    *,
    shop: Shop,
    date_debut: Optional[date] = None,
    date_fin: Optional[date] = None,
    compte_debut: Optional[str] = None,
    compte_fin: Optional[str] = None,
) -> list[dict]:
    """
    Balance Générale: aggregated debit/credit per account.

    Returns a list of dicts:
      [{"compte_id", "numero", "intitule", "total_debit", "total_credit", "solde"}, ...]
    """
    qs = LigneEcriture.objects.filter(
        shop=shop, ecriture__status="valide"
    )
    if date_debut:
        qs = qs.filter(ecriture__date_ecriture__gte=date_debut)
    if date_fin:
        qs = qs.filter(ecriture__date_ecriture__lte=date_fin)
    if compte_debut:
        qs = qs.filter(compte__numero__gte=compte_debut)
    if compte_fin:
        qs = qs.filter(compte__numero__lte=compte_fin)

    rows = (
        qs.values("compte__id", "compte__numero", "compte__intitule")
        .annotate(total_debit=Sum("debit"), total_credit=Sum("credit"))
        .order_by("compte__numero")
    )

    result = []
    for row in rows:
        td = row["total_debit"] or Decimal("0")
        tc = row["total_credit"] or Decimal("0")
        result.append(
            {
                "compte_id": row["compte__id"],
                "numero": row["compte__numero"],
                "intitule": row["compte__intitule"],
                "total_debit": td,
                "total_credit": tc,
                "solde": td - tc,
            }
        )
    return result


# ===========================================================================
# Lettrage selectors
# ===========================================================================
def get_lettrages(
    *,
    shop: Shop,
    compte_id: Optional[int] = None,
    compte_tiers_id: Optional[int] = None,
) -> QuerySet[Lettrage]:
    qs = Lettrage.objects.filter(shop=shop).select_related("compte", "compte_tiers")
    if compte_id:
        qs = qs.filter(compte_id=compte_id)
    if compte_tiers_id:
        qs = qs.filter(compte_tiers_id=compte_tiers_id)
    return qs


# ===========================================================================
# Rapprochement Bancaire selectors
# ===========================================================================
def get_rapprochements(
    *, shop: Shop, compte_banque_id: Optional[int] = None
) -> QuerySet[RapprochementBancaire]:
    qs = RapprochementBancaire.objects.filter(shop=shop).select_related(
        "compte_banque"
    )
    if compte_banque_id:
        qs = qs.filter(compte_banque_id=compte_banque_id)
    return qs


def get_rapprochement_by_id(
    *, shop: Shop, rapprochement_id: int
) -> RapprochementBancaire:
    return get_object_or_404(
        RapprochementBancaire.objects.select_related("compte_banque"),
        shop=shop,
        id=rapprochement_id,
    )


def get_lignes_rapprochement(
    *, shop: Shop, rapprochement_id: int
) -> QuerySet[LigneRapprochement]:
    return LigneRapprochement.objects.filter(
        shop=shop, rapprochement_id=rapprochement_id
    ).select_related(
        "ligne_ecriture__ecriture__journal",
        "ligne_ecriture__compte",
    ).order_by("ligne_ecriture__ecriture__date_ecriture")


# ===========================================================================
# Échéancier (Aged Receivables / Payables)
# ===========================================================================
def get_echeancier(
    *,
    shop: Shop,
    tiers_type: str,  # "client" or "fournisseur"
    as_of_date: Optional[date] = None,
) -> list[dict]:
    """
    Build an aged receivables (clients) or aged payables (fournisseurs) report.

    Returns a list of dicts, one per tiers, each containing:
      - tiers info (id, numero, intitule)
      - aging buckets (non_echu, j_0_30, j_31_60, j_61_90, j_plus_90)
      - total open amount
      - detailed lines
    """
    today = as_of_date or date.today()
    zero = Decimal("0")

    # Unmatched, validated lines on tiers accounts of the given type
    qs = LigneEcriture.objects.filter(
        shop=shop,
        is_lettre=False,
        ecriture__status="valide",
        compte_tiers__isnull=False,
        compte_tiers__tiers_type=tiers_type,
    ).select_related(
        "ecriture__journal", "compte", "compte_tiers",
    ).order_by("ecriture__date_ecriture", "id")

    # Group by tiers
    tiers_map: dict[int, dict] = {}
    for ligne in qs:
        ct = ligne.compte_tiers
        if ct is None:
            continue

        tid = ct.id
        if tid not in tiers_map:
            tiers_map[tid] = {
                "tiers_id": tid,
                "tiers_numero": ct.numero,
                "tiers_intitule": ct.intitule,
                "total": zero,
                "non_echu": zero,
                "j_0_30": zero,
                "j_31_60": zero,
                "j_61_90": zero,
                "j_plus_90": zero,
                "lignes": [],
            }

        entry = tiers_map[tid]

        # Open amount: for clients (411) debit is invoice, credit is payment
        # For fournisseurs (401) credit is invoice, debit is payment
        if tiers_type == "client":
            amount = ligne.debit - ligne.credit
        else:
            amount = ligne.credit - ligne.debit

        # Due date: use date_echeance if set, otherwise ecriture date
        due_date = ligne.date_echeance or ligne.ecriture.date_ecriture
        days_overdue = (today - due_date).days

        if days_overdue < 0:
            entry["non_echu"] += amount
        elif days_overdue <= 30:
            entry["j_0_30"] += amount
        elif days_overdue <= 60:
            entry["j_31_60"] += amount
        elif days_overdue <= 90:
            entry["j_61_90"] += amount
        else:
            entry["j_plus_90"] += amount

        entry["total"] += amount
        entry["lignes"].append({
            "ligne_id": ligne.id,
            "date_ecriture": ligne.ecriture.date_ecriture.isoformat(),
            "date_echeance": due_date.isoformat(),
            "numero_piece": ligne.ecriture.numero_piece,
            "journal_code": ligne.ecriture.journal.code,
            "libelle": ligne.libelle or ligne.ecriture.libelle,
            "montant": str(amount),
            "days_overdue": days_overdue,
        })

    # Sort by total descending (biggest debtors / creditors first)
    result = sorted(tiers_map.values(), key=lambda x: x["total"], reverse=True)

    # Convert Decimals to strings for JSON serialization
    for entry in result:
        entry["total"] = str(entry["total"])
        entry["non_echu"] = str(entry["non_echu"])
        entry["j_0_30"] = str(entry["j_0_30"])
        entry["j_31_60"] = str(entry["j_31_60"])
        entry["j_61_90"] = str(entry["j_61_90"])
        entry["j_plus_90"] = str(entry["j_plus_90"])

    return result
