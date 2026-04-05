"""
Pydantic schemas for the comptabilité module.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ===========================================================================
# Tax (Codes Taxes)
# ===========================================================================
class TaxIn(Schema):
    name: str
    rate: Decimal
    tax_type: str             # deductible | collectee
    compte_id: int
    is_default: bool = False


class TaxUpdateIn(Schema):
    name: Optional[str] = None
    rate: Optional[Decimal] = None
    tax_type: Optional[str] = None
    compte_id: Optional[int] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None


class TaxOut(Schema):
    id: int
    name: str
    rate: Decimal
    tax_type: str
    compte_id: int
    compte_numero: str
    compte_intitule: str
    is_active: bool
    is_default: bool
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_compte_numero(obj) -> str:
        return obj.compte.numero

    @staticmethod
    def resolve_compte_intitule(obj) -> str:
        return obj.compte.intitule


# ===========================================================================
# CompteGeneral (Chart of Accounts)
# ===========================================================================
class CompteGeneralIn(Schema):
    numero: str
    intitule: str
    compte_type: str          # actif | passif | charge | produit
    classe: str               # 1-7
    parent_id: Optional[int] = None


class CompteGeneralUpdateIn(Schema):
    intitule: Optional[str] = None
    is_active: Optional[bool] = None
    parent_id: Optional[int] = None


class CompteGeneralOut(Schema):
    id: int
    numero: str
    intitule: str
    compte_type: str
    classe: str
    parent_id: Optional[int] = None
    is_active: bool
    is_default: bool
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# Journal (Accounting Journal)
# ===========================================================================
class JournalIn(Schema):
    code: str
    libelle: str
    journal_type: str         # ACH | VTE | BQ | CA | OD
    compte_contrepartie_id: Optional[int] = None


class JournalUpdateIn(Schema):
    libelle: Optional[str] = None
    compte_contrepartie_id: Optional[int] = None
    is_active: Optional[bool] = None


class JournalOut(Schema):
    id: int
    code: str
    libelle: str
    journal_type: str
    compte_contrepartie_id: Optional[int] = None
    compte_contrepartie_numero: Optional[str] = None
    is_active: bool
    is_default: bool
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_compte_contrepartie_numero(obj) -> Optional[str]:
        if obj.compte_contrepartie:
            return obj.compte_contrepartie.numero
        return None


# ===========================================================================
# CompteTiers (Auxiliary Accounts)
# ===========================================================================
class CompteTiersOut(Schema):
    id: int
    tiers_type: str           # fournisseur | client
    numero: str
    intitule: str
    compte_collectif_id: int
    compte_collectif_numero: str
    supplier_id: Optional[int] = None
    customer_id: Optional[int] = None
    is_active: bool
    created_at: datetime

    @staticmethod
    def resolve_compte_collectif_numero(obj) -> str:
        return obj.compte_collectif.numero


# ===========================================================================
# EcritureComptable (Journal Entry)
# ===========================================================================
class LigneEcritureIn(Schema):
    compte_id: int
    compte_tiers_id: Optional[int] = None
    libelle: str = ""
    debit: Decimal = Decimal("0")
    credit: Decimal = Decimal("0")
    date_echeance: Optional[date] = None


class EcritureComptableIn(Schema):
    journal_id: int
    date_ecriture: date
    libelle: str
    lignes: list[LigneEcritureIn]
    session_id: Optional[int] = None


class LigneEcritureOut(Schema):
    id: int
    compte_id: int
    compte_numero: str
    compte_intitule: str
    compte_tiers_id: Optional[int] = None
    compte_tiers_numero: Optional[str] = None
    compte_tiers_intitule: Optional[str] = None
    libelle: str
    debit: Decimal
    credit: Decimal
    lettre: str
    is_lettre: bool
    date_echeance: Optional[date] = None
    # --- New fields for Grand Livre drill-down ---
    ecriture_id: int = 0
    numero_piece: str = ""
    source_type: str = ""
    source_id: Optional[int] = None
    tiers_supplier_id: Optional[int] = None

    @staticmethod
    def resolve_compte_numero(obj) -> str:
        return obj.compte.numero

    @staticmethod
    def resolve_compte_intitule(obj) -> str:
        return obj.compte.intitule

    @staticmethod
    def resolve_compte_tiers_numero(obj) -> Optional[str]:
        if obj.compte_tiers:
            return obj.compte_tiers.numero
        return None

    @staticmethod
    def resolve_compte_tiers_intitule(obj) -> Optional[str]:
        if obj.compte_tiers:
            return obj.compte_tiers.intitule
        return None

    @staticmethod
    def resolve_ecriture_id(obj) -> int:
        return obj.ecriture_id

    @staticmethod
    def resolve_numero_piece(obj) -> str:
        return obj.ecriture.numero_piece if obj.ecriture else ""

    @staticmethod
    def resolve_source_type(obj) -> str:
        return obj.ecriture.source_type if obj.ecriture else ""

    @staticmethod
    def resolve_source_id(obj) -> Optional[int]:
        return obj.ecriture.source_id if obj.ecriture else None

    @staticmethod
    def resolve_tiers_supplier_id(obj) -> Optional[int]:
        if obj.compte_tiers and hasattr(obj.compte_tiers, 'supplier_id'):
            return obj.compte_tiers.supplier_id
        return None


class EcritureComptableOut(Schema):
    id: int
    journal_id: int
    journal_code: str
    journal_libelle: str
    numero_piece: str
    date_ecriture: date
    libelle: str
    status: str
    source_type: str
    source_id: Optional[int] = None
    session_id: Optional[int] = None
    total_debit: Decimal
    total_credit: Decimal
    lignes: list[LigneEcritureOut] = []
    created_by_id: Optional[int] = None
    created_at: datetime

    @staticmethod
    def resolve_journal_code(obj) -> str:
        return obj.journal.code

    @staticmethod
    def resolve_journal_libelle(obj) -> str:
        return obj.journal.libelle

    @staticmethod
    def resolve_lignes(obj) -> list:
        if hasattr(obj, "_prefetched_objects_cache") and "lignes" in obj._prefetched_objects_cache:
            return list(obj.lignes.all())
        return list(obj.lignes.select_related("compte", "compte_tiers").all())


class EcritureComptableListOut(Schema):
    """Lightweight version without lines for list views."""
    id: int
    journal_code: str
    numero_piece: str
    date_ecriture: date
    libelle: str
    status: str
    source_type: str
    source_id: Optional[int] = None
    session_id: Optional[int] = None
    total_debit: Decimal
    total_credit: Decimal
    created_at: datetime

    @staticmethod
    def resolve_journal_code(obj) -> str:
        return obj.journal.code


# ===========================================================================
# Lettrage (Matching)
# ===========================================================================
class LettrageIn(Schema):
    """Lines to match together."""
    ligne_ids: list[int]


class LettrageOut(Schema):
    id: int
    lettre: str
    compte_id: int
    compte_numero: str
    compte_tiers_id: Optional[int] = None
    date_lettrage: date
    montant: Decimal
    is_partial: bool
    created_at: datetime

    @staticmethod
    def resolve_compte_numero(obj) -> str:
        return obj.compte.numero


# ===========================================================================
# Rapprochement Bancaire (Bank Reconciliation)
# ===========================================================================
class RapprochementBancaireIn(Schema):
    compte_banque_id: int
    date_debut: date
    date_fin: date
    solde_releve: Decimal
    notes: str = ""


class PointageLigneIn(Schema):
    """Toggle reconciliation for a line."""
    ligne_ecriture_id: int
    is_pointe: bool


class RapprochementBancaireOut(Schema):
    id: int
    compte_banque_id: int
    compte_banque_numero: str
    compte_banque_intitule: str
    date_debut: date
    date_fin: date
    solde_releve: Decimal
    solde_comptable: Decimal
    solde_pointe: Decimal
    ecart: Decimal
    status: str
    notes: str
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_compte_banque_numero(obj) -> str:
        return obj.compte_banque.numero

    @staticmethod
    def resolve_compte_banque_intitule(obj) -> str:
        return obj.compte_banque.intitule

    @staticmethod
    def resolve_solde_pointe(obj) -> Decimal:
        return obj.solde_releve - obj.ecart


class LigneRapprochementOut(Schema):
    id: int
    ligne_ecriture_id: int
    date_ecriture: date
    numero_piece: str
    libelle: str
    debit: Decimal
    credit: Decimal
    is_pointe: bool
    date_pointage: Optional[datetime] = None

    @staticmethod
    def resolve_date_ecriture(obj) -> date:
        return obj.ligne_ecriture.ecriture.date_ecriture

    @staticmethod
    def resolve_numero_piece(obj) -> str:
        return obj.ligne_ecriture.ecriture.numero_piece

    @staticmethod
    def resolve_libelle(obj) -> str:
        return obj.ligne_ecriture.libelle or obj.ligne_ecriture.ecriture.libelle

    @staticmethod
    def resolve_debit(obj) -> Decimal:
        return obj.ligne_ecriture.debit

    @staticmethod
    def resolve_credit(obj) -> Decimal:
        return obj.ligne_ecriture.credit


# ===========================================================================
# Grand Livre / Balance views
# ===========================================================================
class BalanceCompteOut(Schema):
    """Account balance summary."""
    compte_id: int
    numero: str
    intitule: str
    total_debit: Decimal
    total_credit: Decimal
    solde: Decimal             # debit - credit (or credit - debit per type)


class GrandLivreFilterIn(Schema):
    """Filters for Grand Livre / Balance reports."""
    date_debut: Optional[date] = None
    date_fin: Optional[date] = None
    compte_debut: Optional[str] = None
    compte_fin: Optional[str] = None
    journal_id: Optional[int] = None
