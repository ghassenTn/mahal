"""
Business logic (write operations) for the comptabilité module.

Key responsibilities:
  1. Seeding the default Plan Comptable + Journals for a shop.
  2. CRUD for comptes, journals, tiers accounts.
  3. Creating journal entries (écritures) with double-entry validation.
  4. Automatic entry generation from sales / purchases / payments.
  5. Lettrage (invoice ↔ payment matching).
  6. Bank reconciliation.
"""

from datetime import date
from decimal import Decimal
from typing import Optional

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from src.modules.core.models import Shop, User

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
from src.modules.comptabilite.schemas import (
    CompteGeneralIn,
    CompteGeneralUpdateIn,
    EcritureComptableIn,
    JournalIn,
    JournalUpdateIn,
    RapprochementBancaireIn,
    TaxIn,
    TaxUpdateIn,
)
from src.modules.comptabilite import selectors


# ===========================================================================
# Default Plan Comptable (Tunisian PCG subset)
# ===========================================================================
DEFAULT_COMPTES = [
    # Classe 1 — Capitaux propres
    ("10", "Capital", "passif", "1"),
    ("101", "Capital social", "passif", "1"),
    ("12", "Résultat de l'exercice", "passif", "1"),
    # Classe 2 — Immobilisations
    ("20", "Immobilisations incorporelles", "actif", "2"),
    ("21", "Immobilisations corporelles", "actif", "2"),
    ("28", "Amortissements des immobilisations", "actif", "2"),
    # Classe 3 — Stocks
    ("30", "Stocks de marchandises", "actif", "3"),
    ("31", "Matières premières", "actif", "3"),
    ("37", "Stocks de marchandises (en cours)", "actif", "3"),
    # Classe 4 — Tiers
    ("40", "Fournisseurs et comptes rattachés", "passif", "4"),
    ("401", "Fournisseurs", "passif", "4"),
    ("4011", "Fournisseurs — achats", "passif", "4"),
    ("409", "Fournisseurs débiteurs", "actif", "4"),
    ("41", "Clients et comptes rattachés", "actif", "4"),
    ("411", "Clients", "actif", "4"),
    ("4111", "Clients — ventes", "actif", "4"),
    ("419", "Clients créditeurs", "passif", "4"),
    ("43", "Sécurité sociale et organismes sociaux", "passif", "4"),
    ("44", "État et collectivités publiques", "passif", "4"),
    ("4452", "TVA due intracommunautaire", "passif", "4"),
    ("44566", "TVA déductible sur achats", "actif", "4"),
    ("44567", "TVA déductible sur immobilisations", "actif", "4"),
    ("4457", "TVA collectée", "passif", "4"),
    ("44571", "TVA collectée sur ventes", "passif", "4"),
    ("4458", "TVA à régulariser", "passif", "4"),
    ("445", "État — TVA", "passif", "4"),
    ("447", "Autres impôts, taxes et versements assimilés", "passif", "4"),
    ("4472", "Retenue à la source", "passif", "4"),
    # Classe 5 — Trésorerie
    ("51", "Banques et établissements financiers", "actif", "5"),
    ("512", "Banque", "actif", "5"),
    ("5121", "Banque — compte courant", "actif", "5"),
    ("53", "Caisse", "actif", "5"),
    ("531", "Caisse en monnaie nationale", "actif", "5"),
    ("54", "Régies d'avances et accréditifs", "actif", "5"),
    ("58", "Virements internes", "actif", "5"),
    # Classe 6 — Charges
    ("60", "Achats", "charge", "6"),
    ("601", "Achats de matières premières", "charge", "6"),
    ("607", "Achats de marchandises", "charge", "6"),
    ("6071", "Achats de marchandises — téléphones", "charge", "6"),
    ("6072", "Achats de marchandises — accessoires", "charge", "6"),
    ("608", "Frais accessoires sur achats", "charge", "6"),
    ("61", "Services extérieurs", "charge", "6"),
    ("613", "Locations", "charge", "6"),
    ("615", "Entretien et réparations", "charge", "6"),
    ("616", "Assurances", "charge", "6"),
    ("62", "Autres services extérieurs", "charge", "6"),
    ("621", "Personnel extérieur", "charge", "6"),
    ("625", "Déplacements, missions", "charge", "6"),
    ("626", "Frais postaux et télécommunications", "charge", "6"),
    ("627", "Services bancaires", "charge", "6"),
    ("63", "Impôts, taxes et versements assimilés", "charge", "6"),
    ("635", "Autres impôts et taxes", "charge", "6"),
    ("6354", "Droits de timbre", "charge", "6"),
    ("64", "Charges de personnel", "charge", "6"),
    ("641", "Rémunérations du personnel", "charge", "6"),
    ("645", "Charges sociales", "charge", "6"),
    ("65", "Autres charges de gestion courante", "charge", "6"),
    ("658", "Charges diverses de gestion courante", "charge", "6"),
    ("66", "Charges financières", "charge", "6"),
    ("67", "Charges exceptionnelles", "charge", "6"),
    ("68", "Dotations aux amortissements et provisions", "charge", "6"),
    # Classe 7 — Produits
    ("70", "Ventes de produits et marchandises", "produit", "7"),
    ("701", "Ventes de produits finis", "produit", "7"),
    ("707", "Ventes de marchandises", "produit", "7"),
    ("7071", "Ventes de marchandises — téléphones", "produit", "7"),
    ("7072", "Ventes de marchandises — accessoires", "produit", "7"),
    ("708", "Produits des activités annexes", "produit", "7"),
    ("7082", "Revenus réparations / services", "produit", "7"),
    ("71", "Production stockée", "produit", "7"),
    ("74", "Subventions d'exploitation", "produit", "7"),
    ("75", "Autres produits de gestion courante", "produit", "7"),
    ("758", "Produits divers de gestion courante", "produit", "7"),
    ("76", "Produits financiers", "produit", "7"),
    ("77", "Produits exceptionnels", "produit", "7"),
    ("78", "Reprises sur amortissements et provisions", "produit", "7"),
]

DEFAULT_JOURNALS = [
    ("ACH", "Journal des Achats", "ACH"),
    ("VTE", "Journal des Ventes", "VTE"),
    ("BQ", "Journal de Banque", "BQ"),
    ("CA", "Journal de Caisse", "CA"),
    ("OD", "Journal des Opérations Diverses", "OD"),
]


def seed_plan_comptable(*, shop: Shop) -> None:
    """
    Create the default chart of accounts and journals for a shop.
    Idempotent — skips existing accounts/journals.
    """
    existing_numeros = set(
        CompteGeneral.objects.filter(shop=shop).values_list("numero", flat=True)
    )
    comptes_to_create = []
    for numero, intitule, compte_type, classe in DEFAULT_COMPTES:
        if numero not in existing_numeros:
            comptes_to_create.append(
                CompteGeneral(
                    shop=shop,
                    numero=numero,
                    intitule=intitule,
                    compte_type=compte_type,
                    classe=classe,
                    is_default=True,
                )
            )
    if comptes_to_create:
        CompteGeneral.objects.bulk_create(comptes_to_create)

    existing_codes = set(
        Journal.objects.filter(shop=shop).values_list("code", flat=True)
    )
    journals_to_create = []
    for code, libelle, journal_type in DEFAULT_JOURNALS:
        if code not in existing_codes:
            journals_to_create.append(
                Journal(
                    shop=shop,
                    code=code,
                    libelle=libelle,
                    journal_type=journal_type,
                    is_default=True,
                )
            )
    if journals_to_create:
        Journal.objects.bulk_create(journals_to_create)


def ensure_plan_comptable(*, shop: Shop) -> None:
    """Ensure the shop has its default plan comptable seeded."""
    if not CompteGeneral.objects.filter(shop=shop).exists():
        seed_plan_comptable(shop=shop)
    # Also seed default taxes if none exist
    if not Tax.objects.filter(shop=shop).exists():
        seed_default_taxes(shop=shop)


# ===========================================================================
# Default Taxes seeding
# ===========================================================================
DEFAULT_TAXES = [
    # (name, rate, tax_type, compte_numero, is_default)
    ("TVA 19% Achat", 19, "deductible", "44566", True),
    ("TVA 13% Achat", 13, "deductible", "44566", False),
    ("TVA 7% Achat", 7, "deductible", "44566", False),
    ("TVA 0% Achat", 0, "deductible", "44566", False),
    ("TVA 19% Vente", 19, "collectee", "4457", True),
    ("TVA 13% Vente", 13, "collectee", "4457", False),
    ("TVA 7% Vente", 7, "collectee", "4457", False),
    ("TVA 0% Vente", 0, "collectee", "4457", False),
]


def seed_default_taxes(*, shop: Shop) -> None:
    """Create default tax codes for a shop. Idempotent."""
    existing_names = set(
        Tax.objects.filter(shop=shop).values_list("name", flat=True)
    )
    taxes_to_create = []
    for name, rate, tax_type, compte_numero, is_default in DEFAULT_TAXES:
        if name not in existing_names:
            compte = CompteGeneral.objects.filter(
                shop=shop, numero=compte_numero,
            ).first()
            if compte:
                taxes_to_create.append(
                    Tax(
                        shop=shop,
                        name=name,
                        rate=rate,
                        tax_type=tax_type,
                        compte=compte,
                        is_default=is_default,
                    )
                )
    if taxes_to_create:
        Tax.objects.bulk_create(taxes_to_create)


# ===========================================================================
# Tax CRUD
# ===========================================================================
def create_tax(*, shop: Shop, data: TaxIn) -> Tax:
    name = data.name.strip()
    if not name:
        raise ValidationError("Le nom de la taxe est requis.")
    if Tax.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"La taxe '{name}' existe déjà.")
    if data.rate < 0:
        raise ValidationError("Le taux doit être >= 0.")
    if data.tax_type not in ("deductible", "collectee"):
        raise ValidationError("Le type doit être 'deductible' ou 'collectee'.")

    compte = selectors.get_compte_by_id(shop=shop, compte_id=data.compte_id)

    # If marked as default, clear other defaults for same type
    if data.is_default:
        Tax.objects.filter(
            shop=shop, tax_type=data.tax_type, is_default=True,
        ).update(is_default=False)

    tax = Tax.objects.create(
        shop=shop,
        name=name,
        rate=data.rate,
        tax_type=data.tax_type,
        compte=compte,
        is_default=data.is_default,
    )
    return selectors.get_tax_by_id(shop=shop, tax_id=tax.id)


def update_tax(*, shop: Shop, tax_id: int, data: TaxUpdateIn) -> Tax:
    tax = selectors.get_tax_by_id(shop=shop, tax_id=tax_id)

    if data.name is not None:
        name = data.name.strip()
        if not name:
            raise ValidationError("Le nom de la taxe est requis.")
        if Tax.objects.filter(shop=shop, name=name).exclude(id=tax.id).exists():
            raise ValidationError(f"La taxe '{name}' existe déjà.")
        tax.name = name

    if data.rate is not None:
        if data.rate < 0:
            raise ValidationError("Le taux doit être >= 0.")
        tax.rate = data.rate

    if data.tax_type is not None:
        if data.tax_type not in ("deductible", "collectee"):
            raise ValidationError("Le type doit être 'deductible' ou 'collectee'.")
        tax.tax_type = data.tax_type

    if data.compte_id is not None:
        tax.compte = selectors.get_compte_by_id(shop=shop, compte_id=data.compte_id)

    if data.is_active is not None:
        tax.is_active = data.is_active

    if data.is_default is not None:
        if data.is_default:
            # Clear other defaults for same type
            effective_type = data.tax_type or tax.tax_type
            Tax.objects.filter(
                shop=shop, tax_type=effective_type, is_default=True,
            ).exclude(id=tax.id).update(is_default=False)
        tax.is_default = data.is_default

    tax.save()
    return selectors.get_tax_by_id(shop=shop, tax_id=tax.id)


def delete_tax(*, shop: Shop, tax_id: int) -> None:
    tax = selectors.get_tax_by_id(shop=shop, tax_id=tax_id)
    # Check if tax is used by any product
    from src.modules.catalog.models import Product
    used_sale = Product.objects.filter(shop=shop, sale_tax=tax).exists()
    used_purchase = Product.objects.filter(shop=shop, purchase_tax=tax).exists()
    if used_sale or used_purchase:
        raise ValidationError(
            "Impossible de supprimer cette taxe : elle est utilisée par un ou plusieurs produits."
        )
    tax.delete()


# ===========================================================================
# CompteGeneral CRUD
# ===========================================================================
def create_compte(*, shop: Shop, data: CompteGeneralIn) -> CompteGeneral:
    numero = data.numero.strip()
    if not numero:
        raise ValidationError("Le numéro du compte est requis.")
    if CompteGeneral.objects.filter(shop=shop, numero=numero).exists():
        raise ValidationError(f"Le compte {numero} existe déjà.")
    if not data.classe or data.classe not in "1234567":
        raise ValidationError("La classe doit être entre 1 et 7.")
    if not numero.startswith(data.classe):
        raise ValidationError(
            f"Le numéro {numero} ne correspond pas à la classe {data.classe}."
        )

    return CompteGeneral.objects.create(
        shop=shop,
        numero=numero,
        intitule=data.intitule.strip(),
        compte_type=data.compte_type,
        classe=data.classe,
        parent_id=data.parent_id,
    )


def update_compte(
    *, shop: Shop, compte_id: int, data: CompteGeneralUpdateIn
) -> CompteGeneral:
    compte = selectors.get_compte_by_id(shop=shop, compte_id=compte_id)
    if data.intitule is not None:
        compte.intitule = data.intitule.strip()
    if data.is_active is not None:
        compte.is_active = data.is_active
    if data.parent_id is not None:
        compte.parent_id = data.parent_id
    compte.save()
    return compte


def delete_compte(*, shop: Shop, compte_id: int) -> None:
    compte = selectors.get_compte_by_id(shop=shop, compte_id=compte_id)
    if compte.is_default:
        raise ValidationError("Impossible de supprimer un compte système.")
    if LigneEcriture.objects.filter(shop=shop, compte=compte).exists():
        raise ValidationError(
            "Impossible de supprimer un compte utilisé dans des écritures."
        )
    compte.delete()


# ===========================================================================
# Journal CRUD
# ===========================================================================
def create_journal(*, shop: Shop, data: JournalIn) -> Journal:
    code = data.code.strip().upper()
    if not code:
        raise ValidationError("Le code du journal est requis.")
    if Journal.objects.filter(shop=shop, code=code).exists():
        raise ValidationError(f"Le journal {code} existe déjà.")
    return Journal.objects.create(
        shop=shop,
        code=code,
        libelle=data.libelle.strip(),
        journal_type=data.journal_type,
        compte_contrepartie_id=data.compte_contrepartie_id,
    )


def update_journal(
    *, shop: Shop, journal_id: int, data: JournalUpdateIn
) -> Journal:
    journal = selectors.get_journal_by_id(shop=shop, journal_id=journal_id)
    if data.libelle is not None:
        journal.libelle = data.libelle.strip()
    if data.compte_contrepartie_id is not None:
        journal.compte_contrepartie_id = data.compte_contrepartie_id
    if data.is_active is not None:
        journal.is_active = data.is_active
    journal.save()
    return journal


def delete_journal(*, shop: Shop, journal_id: int) -> None:
    journal = selectors.get_journal_by_id(shop=shop, journal_id=journal_id)
    if journal.is_default:
        raise ValidationError("Impossible de supprimer un journal système.")
    if EcritureComptable.objects.filter(shop=shop, journal=journal).exists():
        raise ValidationError(
            "Impossible de supprimer un journal contenant des écritures."
        )
    journal.delete()


# ===========================================================================
# CompteTiers management
# ===========================================================================
def get_or_create_compte_tiers_for_supplier(
    *, shop: Shop, supplier_id: int, supplier_name: str
) -> CompteTiers:
    """
    Automatically create/get auxiliary account for a supplier.
    Maps to collective account 401.
    """
    existing = CompteTiers.objects.filter(
        shop=shop, tiers_type="fournisseur", supplier_id=supplier_id
    ).first()
    if existing:
        return existing

    ensure_plan_comptable(shop=shop)
    compte_401 = CompteGeneral.objects.filter(shop=shop, numero="401").first()
    if not compte_401:
        raise ValidationError("Compte collectif 401 (Fournisseurs) introuvable.")

    numero = f"401{str(supplier_id).zfill(4)}"
    return CompteTiers.objects.create(
        shop=shop,
        tiers_type="fournisseur",
        numero=numero,
        intitule=supplier_name,
        compte_collectif=compte_401,
        supplier_id=supplier_id,
    )


def get_or_create_compte_tiers_for_customer(
    *, shop: Shop, customer_id: int, customer_name: str
) -> CompteTiers:
    """
    Automatically create/get auxiliary account for a customer.
    Maps to collective account 411.
    """
    existing = CompteTiers.objects.filter(
        shop=shop, tiers_type="client", customer_id=customer_id
    ).first()
    if existing:
        return existing

    ensure_plan_comptable(shop=shop)
    compte_411 = CompteGeneral.objects.filter(shop=shop, numero="411").first()
    if not compte_411:
        raise ValidationError("Compte collectif 411 (Clients) introuvable.")

    numero = f"411{str(customer_id).zfill(4)}"
    return CompteTiers.objects.create(
        shop=shop,
        tiers_type="client",
        numero=numero,
        intitule=customer_name,
        compte_collectif=compte_411,
        customer_id=customer_id,
    )


# ===========================================================================
# Numéro de pièce generation
# ===========================================================================
def _next_numero_piece(*, shop: Shop, journal: Journal) -> str:
    """Generate the next sequential piece number for a journal."""
    last = (
        EcritureComptable.objects.filter(shop=shop, journal=journal)
        .order_by("-numero_piece")
        .values_list("numero_piece", flat=True)
        .first()
    )
    if last:
        # Try to parse trailing number
        try:
            parts = last.rsplit("-", 1)
            num = int(parts[-1]) + 1
        except (ValueError, IndexError):
            num = 1
    else:
        num = 1
    return f"{journal.code}-{str(num).zfill(6)}"


# ===========================================================================
# EcritureComptable (Journal Entry) CRUD
# ===========================================================================
@transaction.atomic
def create_ecriture(
    *,
    shop: Shop,
    data: EcritureComptableIn,
    user: Optional[User] = None,
    source_type: str = "",
    source_id: Optional[int] = None,
    session_id: Optional[int] = None,
    auto_validate: bool = False,
) -> EcritureComptable:
    """
    Create a journal entry with its lines.
    Enforces double-entry: sum(debit) == sum(credit).
    """
    if not data.lignes or len(data.lignes) < 2:
        raise ValidationError("Une écriture doit avoir au moins 2 lignes.")

    total_debit = sum(l.debit for l in data.lignes)
    total_credit = sum(l.credit for l in data.lignes)

    if total_debit != total_credit:
        raise ValidationError(
            f"L'écriture n'est pas équilibrée: "
            f"Débit={total_debit}, Crédit={total_credit}."
        )

    if total_debit == 0:
        raise ValidationError("Le montant de l'écriture ne peut pas être zéro.")

    journal = selectors.get_journal_by_id(shop=shop, journal_id=data.journal_id)
    numero_piece = _next_numero_piece(shop=shop, journal=journal)

    status = "valide" if auto_validate else "brouillon"

    # Use session_id from data if provided, otherwise fallback to the argument
    effective_session_id = data.session_id if hasattr(data, "session_id") and data.session_id else session_id

    ecriture = EcritureComptable.objects.create(
        shop=shop,
        journal=journal,
        numero_piece=numero_piece,
        date_ecriture=data.date_ecriture,
        libelle=data.libelle.strip(),
        status=status,
        source_type=source_type,
        source_id=source_id,
        session_id=effective_session_id,
        total_debit=total_debit,
        total_credit=total_credit,
        created_by=user,
    )

    lignes_to_create = []
    for l in data.lignes:
        # Validate that each line has debit OR credit, not both
        if l.debit > 0 and l.credit > 0:
            raise ValidationError(
                "Une ligne ne peut pas avoir un débit ET un crédit."
            )
        if l.debit == 0 and l.credit == 0:
            raise ValidationError(
                "Une ligne doit avoir un montant en débit ou en crédit."
            )

        lignes_to_create.append(
            LigneEcriture(
                shop=shop,
                ecriture=ecriture,
                compte_id=l.compte_id,
                compte_tiers_id=l.compte_tiers_id,
                libelle=l.libelle,
                debit=l.debit,
                credit=l.credit,
                date_echeance=l.date_echeance,
            )
        )

    LigneEcriture.objects.bulk_create(lignes_to_create)
    return ecriture


def validate_ecriture(*, shop: Shop, ecriture_id: int) -> EcritureComptable:
    """Validate a draft journal entry."""
    ecriture = selectors.get_ecriture_by_id(shop=shop, ecriture_id=ecriture_id)
    if ecriture.status == "valide":
        raise ValidationError("Cette écriture est déjà validée.")
    ecriture.status = "valide"
    ecriture.save(update_fields=["status", "updated_at"])
    return ecriture


def delete_ecriture(*, shop: Shop, ecriture_id: int) -> None:
    """Delete a draft journal entry."""
    ecriture = selectors.get_ecriture_by_id(shop=shop, ecriture_id=ecriture_id)
    if ecriture.status == "valide":
        raise ValidationError(
            "Impossible de supprimer une écriture validée."
        )
    ecriture.delete()


# ===========================================================================
# Automatic Entry Generation (Le Moteur — Partie Double)
# ===========================================================================
@transaction.atomic
def generate_ecriture_vente(
    *,
    shop: Shop,
    sale_id: int,
    total_ht: Decimal,
    tva_amount: Decimal,
    total_ttc: Decimal,
    session_id: Optional[int] = None,
    customer_id: Optional[int] = None,
    customer_name: str = "Client comptoir",
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
) -> EcritureComptable:
    """
    Automatically generate a journal entry for a sale.

    Débit:  411 (Client)        → TTC
    Crédit: 707 (Vente marchandise) → HT
    Crédit: 4457 (TVA collectée)    → TVA
    """
    ensure_plan_comptable(shop=shop)

    journal_vte = selectors.get_journal_by_code(shop=shop, code="VTE")
    if not journal_vte:
        raise ValidationError("Journal des Ventes (VTE) introuvable.")

    compte_707 = selectors.get_compte_by_numero(shop=shop, numero="707")
    compte_4457 = selectors.get_compte_by_numero(shop=shop, numero="4457")
    compte_411 = selectors.get_compte_by_numero(shop=shop, numero="411")

    if not all([compte_707, compte_4457, compte_411]):
        raise ValidationError(
            "Comptes comptables manquants (707, 4457, 411). "
            "Veuillez initialiser le plan comptable."
        )

    # Get or create tiers account for the customer
    compte_tiers = None
    if customer_id:
        compte_tiers = get_or_create_compte_tiers_for_customer(
            shop=shop, customer_id=customer_id, customer_name=customer_name
        )

    from src.modules.comptabilite.schemas import LigneEcritureIn, EcritureComptableIn

    lignes = [
        LigneEcritureIn(
            compte_id=compte_411.id,
            compte_tiers_id=compte_tiers.id if compte_tiers else None,
            libelle=f"Client — Facture vente #{sale_id}",
            debit=total_ttc,
            credit=Decimal("0"),
        ),
        LigneEcritureIn(
            compte_id=compte_707.id,
            libelle=f"Vente marchandise — Facture #{sale_id}",
            debit=Decimal("0"),
            credit=total_ht,
        ),
    ]

    if tva_amount > 0:
        lignes.append(
            LigneEcritureIn(
                compte_id=compte_4457.id,
                libelle=f"TVA collectée — Facture #{sale_id}",
                debit=Decimal("0"),
                credit=tva_amount,
            )
        )

    ecriture_data = EcritureComptableIn(
        journal_id=journal_vte.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=f"Vente #{sale_id} — {customer_name}",
        lignes=lignes,
        session_id=session_id,
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="sale",
        source_id=sale_id,
        session_id=session_id,
        auto_validate=True,
    )


@transaction.atomic
def generate_ecriture_achat(
    *,
    shop: Shop,
    purchase_id: int,
    total_ht: Decimal,
    tva_amount: Decimal,
    total_ttc: Decimal,
    timbre_fiscal: Decimal = Decimal("0"),
    rs_amount: Decimal = Decimal("0"),
    numero_piece: str = "",
    supplier_id: Optional[int] = None,
    supplier_name: str = "Fournisseur divers",
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
    tva_details: Optional[list[dict]] = None,
) -> EcritureComptable:
    """
    Automatically generate a journal entry for a purchase invoice.

    Débit:  607   (Achat marchandise)   → HT
    Débit:  44566 (TVA déductible)      → one line per distinct TVA rate
    Débit:  6354  (Droits de timbre)    → timbre (if > 0)
    Crédit: 401   (Fournisseur)         → TTC (= HT + TVA + timbre)
    Crédit: 4472  (Retenue à la source) → RS (if > 0)

    tva_details: optional list of {"rate": Decimal, "amount": Decimal,
    "compte_id": int | None} — one entry per distinct TVA rate.
    When provided, creates separate journal lines per rate for easier
    tax declaration (case 19%, case 13%, case 7%).
    Fallback: single TVA line using tva_amount.
    """
    ensure_plan_comptable(shop=shop)

    journal_ach = selectors.get_journal_by_code(shop=shop, code="ACH")
    if not journal_ach:
        raise ValidationError("Journal des Achats (ACH) introuvable.")

    compte_607 = selectors.get_compte_by_numero(shop=shop, numero="607")
    compte_44566 = selectors.get_compte_by_numero(shop=shop, numero="44566")
    compte_401 = selectors.get_compte_by_numero(shop=shop, numero="401")

    if not all([compte_607, compte_44566, compte_401]):
        raise ValidationError(
            "Comptes comptables manquants (607, 44566, 401). "
            "Veuillez initialiser le plan comptable."
        )

    # Get or create tiers account for the supplier
    compte_tiers = None
    if supplier_id:
        compte_tiers = get_or_create_compte_tiers_for_supplier(
            shop=shop, supplier_id=supplier_id, supplier_name=supplier_name
        )

    from src.modules.comptabilite.schemas import LigneEcritureIn, EcritureComptableIn

    ref_label = numero_piece or f"#{purchase_id}"

    lignes = [
        LigneEcritureIn(
            compte_id=compte_607.id,
            libelle=f"Achat marchandise — {ref_label}",
            debit=total_ht,
            credit=Decimal("0"),
        ),
    ]

    # TVA lines — one per distinct rate when breakdown is provided
    if tva_details:
        for detail in tva_details:
            if detail["amount"] > 0:
                cpt_id = detail.get("compte_id") or compte_44566.id
                lignes.append(
                    LigneEcritureIn(
                        compte_id=cpt_id,
                        libelle=f"TVA déductible {detail['rate']}% — {ref_label}",
                        debit=detail["amount"],
                        credit=Decimal("0"),
                    )
                )
    elif tva_amount > 0:
        lignes.append(
            LigneEcritureIn(
                compte_id=compte_44566.id,
                libelle=f"TVA déductible — {ref_label}",
                debit=tva_amount,
                credit=Decimal("0"),
            )
        )

    if timbre_fiscal > 0:
        compte_6354 = selectors.get_compte_by_numero(shop=shop, numero="6354")
        if not compte_6354:
            raise ValidationError(
                "Compte 6354 (Droits de timbre) introuvable. "
                "Veuillez initialiser le plan comptable."
            )
        lignes.append(
            LigneEcritureIn(
                compte_id=compte_6354.id,
                libelle=f"Timbre fiscal — {ref_label}",
                debit=timbre_fiscal,
                credit=Decimal("0"),
            )
        )

    # Credit side: net_a_payer to 401, RS to 4472 (if any)
    net_a_payer = total_ttc - rs_amount

    if rs_amount > 0:
        compte_4472 = selectors.get_compte_by_numero(shop=shop, numero="4472")
        if not compte_4472:
            raise ValidationError(
                "Compte 4472 (Retenue à la source) introuvable. "
                "Veuillez initialiser le plan comptable."
            )
        lignes.append(
            LigneEcritureIn(
                compte_id=compte_4472.id,
                libelle=f"Retenue à la source — {ref_label}",
                debit=Decimal("0"),
                credit=rs_amount,
            )
        )

    lignes.append(
        LigneEcritureIn(
            compte_id=compte_401.id,
            compte_tiers_id=compte_tiers.id if compte_tiers else None,
            libelle=f"Fournisseur — {ref_label}",
            debit=Decimal("0"),
            credit=net_a_payer,
        )
    )

    ecriture_data = EcritureComptableIn(
        journal_id=journal_ach.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=f"Facture achat {ref_label} — {supplier_name}",
        lignes=lignes,
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="purchase_invoice",
        source_id=purchase_id,
        auto_validate=True,
    )


@transaction.atomic
def generate_ecriture_avoir_fournisseur(
    *,
    shop: Shop,
    credit_note_id: int,
    total_ht: Decimal,
    tva_amount: Decimal,
    net_credit: Decimal,
    supplier_id: Optional[int] = None,
    supplier_name: str = "Fournisseur",
    numero_piece: str = "",
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
    tva_details: Optional[list[dict]] = None,
) -> EcritureComptable:
    """
    Generate the reverse entry for a supplier credit note (avoir).

    Mirror of purchase entry:
    Débit:  401 (Fournisseur)    → net_credit [Reduces debt]
    Crédit: 607 (Achats)         → total_ht   [Reverses charge]
    Crédit: 44566 (TVA Déduct.)  → tva_amount [Reverses tax]
    """
    ensure_plan_comptable(shop=shop)

    journal_ach = selectors.get_journal_by_code(shop=shop, code="ACH")
    compte_607 = selectors.get_compte_by_numero(shop=shop, numero="607")
    compte_44566 = selectors.get_compte_by_numero(shop=shop, numero="44566")
    compte_401 = selectors.get_compte_by_numero(shop=shop, numero="401")

    if not all([journal_ach, compte_607, compte_44566, compte_401]):
        raise ValidationError(
            "Configuration comptable incomplète (Comptes 607, 44566, 401 ou Journal ACH manquants)."
        )

    compte_tiers = None
    if supplier_id:
        compte_tiers = get_or_create_compte_tiers_for_supplier(
            shop=shop, supplier_id=supplier_id, supplier_name=supplier_name
        )

    lignes = []
    ref_label = numero_piece or f"AV-{credit_note_id}"

    # Débit side: 401 (Fournisseur) reduces liability
    lignes.append(
        LigneEcritureIn(
            compte_id=compte_401.id,
            compte_tiers_id=compte_tiers.id if compte_tiers else None,
            libelle=f"Avoir Fournisseur — {ref_label}",
            debit=net_credit,
            credit=Decimal("0"),
        )
    )

    # Crédit side: 607 (Achats) reverses charge
    lignes.append(
        LigneEcritureIn(
            compte_id=compte_607.id,
            libelle=f"Retour Achat — {ref_label}",
            debit=Decimal("0"),
            credit=total_ht,
        )
    )

    # Crédit side: 44566 (TVA) reverses deductible VAT
    if tva_details:
        for detail in tva_details:
            tva_rate = detail["rate"]
            tva_amt = detail["amount"]
            tva_compte_id = detail.get("compte_id") or compte_44566.id

            if tva_amt > 0:
                lignes.append(
                    LigneEcritureIn(
                        compte_id=tva_compte_id,
                        libelle=f"TVA {tva_rate}% (Retour) — {ref_label}",
                        debit=Decimal("0"),
                        credit=tva_amt,
                    )
                )
    elif tva_amount > 0:
        lignes.append(
            LigneEcritureIn(
                compte_id=compte_44566.id,
                libelle=f"TVA déductible (Retour) — {ref_label}",
                debit=Decimal("0"),
                credit=tva_amount,
            )
        )

    ecriture_data = EcritureComptableIn(
        journal_id=journal_ach.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=f"Avoir {ref_label} — {supplier_name}",
        lignes=lignes,
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="supplier_credit_note",
        source_id=credit_note_id,
        auto_validate=True,
    )


@transaction.atomic
def generate_ecriture_paiement_client(
    *,
    shop: Shop,
    sale_id: int,
    amount: Decimal,
    payment_method: str = "cash",
    session_id: Optional[int] = None,
    customer_id: Optional[int] = None,
    customer_name: str = "Client comptoir",
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
) -> EcritureComptable:
    """
    Generate entry for a customer payment.

    Débit:  53x/512 (Caisse/Banque) → amount
    Crédit: 411 (Client)            → amount
    """
    ensure_plan_comptable(shop=shop)

    # Choose treasury journal and account based on payment method
    if payment_method in ("cash",):
        journal_code = "CA"
        compte_numero = "531"  # Caisse
    else:
        journal_code = "BQ"
        compte_numero = "512"  # Banque

    journal = selectors.get_journal_by_code(shop=shop, code=journal_code)
    if not journal:
        raise ValidationError(f"Journal {journal_code} introuvable.")

    compte_tresorerie = selectors.get_compte_by_numero(shop=shop, numero=compte_numero)
    compte_411 = selectors.get_compte_by_numero(shop=shop, numero="411")

    if not all([compte_tresorerie, compte_411]):
        raise ValidationError("Comptes comptables manquants.")

    compte_tiers = None
    if customer_id:
        compte_tiers = get_or_create_compte_tiers_for_customer(
            shop=shop, customer_id=customer_id, customer_name=customer_name
        )

    from src.modules.comptabilite.schemas import LigneEcritureIn, EcritureComptableIn

    ecriture_data = EcritureComptableIn(
        journal_id=journal.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=f"Règlement client — Facture #{sale_id}",
        lignes=[
            LigneEcritureIn(
                compte_id=compte_tresorerie.id,
                libelle=f"Encaissement — Facture #{sale_id}",
                debit=amount,
                credit=Decimal("0"),
            ),
            LigneEcritureIn(
                compte_id=compte_411.id,
                compte_tiers_id=compte_tiers.id if compte_tiers else None,
                libelle=f"Client — Règlement Facture #{sale_id}",
                debit=Decimal("0"),
                credit=amount,
            ),
        ],
        session_id=session_id,
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="payment_client",
        source_id=sale_id,
        session_id=session_id,
        auto_validate=True,
    )


@transaction.atomic
def generate_ecriture_paiement_fournisseur(
    *,
    shop: Shop,
    purchase_id: int,
    amount: Decimal,
    payment_method: str = "cash",
    supplier_id: Optional[int] = None,
    supplier_name: str = "Fournisseur divers",
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
) -> EcritureComptable:
    """
    Generate entry for a supplier payment.

    Débit:  401 (Fournisseur)       → amount
    Crédit: 53x/512 (Caisse/Banque) → amount
    """
    ensure_plan_comptable(shop=shop)

    if payment_method in ("cash",):
        journal_code = "CA"
        compte_numero = "531"
    else:
        journal_code = "BQ"
        compte_numero = "512"

    journal = selectors.get_journal_by_code(shop=shop, code=journal_code)
    if not journal:
        raise ValidationError(f"Journal {journal_code} introuvable.")

    compte_tresorerie = selectors.get_compte_by_numero(shop=shop, numero=compte_numero)
    compte_401 = selectors.get_compte_by_numero(shop=shop, numero="401")

    if not all([compte_tresorerie, compte_401]):
        raise ValidationError("Comptes comptables manquants.")

    compte_tiers = None
    if supplier_id:
        compte_tiers = get_or_create_compte_tiers_for_supplier(
            shop=shop, supplier_id=supplier_id, supplier_name=supplier_name
        )

    from src.modules.comptabilite.schemas import LigneEcritureIn, EcritureComptableIn

    ecriture_data = EcritureComptableIn(
        journal_id=journal.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=f"Règlement fournisseur — Facture #{purchase_id}",
        lignes=[
            LigneEcritureIn(
                compte_id=compte_401.id,
                compte_tiers_id=compte_tiers.id if compte_tiers else None,
                libelle=f"Fournisseur — Paiement Facture #{purchase_id}",
                debit=amount,
                credit=Decimal("0"),
            ),
            LigneEcritureIn(
                compte_id=compte_tresorerie.id,
                libelle=f"Décaissement — Facture #{purchase_id}",
                debit=Decimal("0"),
                credit=amount,
            ),
        ],
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="payment_fournisseur",
        source_id=purchase_id,
        auto_validate=True,
    )


@transaction.atomic
def generate_ecriture_ecart_caisse(
    *,
    shop: Shop,
    session_id: int,
    discrepancy: Decimal,
    account_name: str,
    date_ecriture: Optional[date] = None,
    user: Optional[User] = None,
) -> EcritureComptable:
    """
    Generate entry for a cash register discrepancy upon session close.

    If discrepancy < 0 (Manque):
        Débit:  658 (Charges diverses) → abs(discrepancy)
        Crédit: 531 (Caisse)           → abs(discrepancy)

    If discrepancy > 0 (Excédent):
        Débit:  531 (Caisse)           → discrepancy
        Crédit: 758 (Produits divers)  → discrepancy
    """
    if discrepancy == Decimal("0"):
        # Should not be called if there's no discrepancy, but safeguard
        raise ValueError("Cannot generate discrepancy entry for a zero amount.")

    ensure_plan_comptable(shop=shop)

    journal_od = selectors.get_journal_by_code(shop=shop, code="OD")
    if not journal_od:
        raise ValidationError("Journal des Opérations Diverses (OD) introuvable.")

    compte_531 = selectors.get_compte_by_numero(shop=shop, numero="531")
    compte_658 = selectors.get_compte_by_numero(shop=shop, numero="658")
    compte_758 = selectors.get_compte_by_numero(shop=shop, numero="758")

    if not all([compte_531, compte_658, compte_758]):
        raise ValidationError(
            "Comptes comptables manquants (531, 658 ou 758). "
            "Veuillez réinitialiser le plan comptable pour recréer ces comptes."
        )

    from src.modules.comptabilite.schemas import LigneEcritureIn, EcritureComptableIn

    is_loss = discrepancy < 0
    amount = abs(discrepancy)

    if is_loss:
        # Manque en caisse -> Charge (Debit), Caisse (Credit)
        libelle_ecart = f"Manque en caisse — Session #{session_id} ({account_name})"
        lignes = [
            LigneEcritureIn(
                compte_id=compte_658.id,
                libelle=libelle_ecart,
                debit=amount,
                credit=Decimal("0"),
            ),
            LigneEcritureIn(
                compte_id=compte_531.id,
                libelle=libelle_ecart,
                debit=Decimal("0"),
                credit=amount,
            ),
        ]
    else:
        # Excédent en caisse -> Caisse (Debit), Produit (Credit)
        libelle_ecart = f"Excédent de caisse — Session #{session_id} ({account_name})"
        lignes = [
            LigneEcritureIn(
                compte_id=compte_531.id,
                libelle=libelle_ecart,
                debit=amount,
                credit=Decimal("0"),
            ),
            LigneEcritureIn(
                compte_id=compte_758.id,
                libelle=libelle_ecart,
                debit=Decimal("0"),
                credit=amount,
            ),
        ]

    ecriture_data = EcritureComptableIn(
        journal_id=journal_od.id,
        date_ecriture=date_ecriture or timezone.now().date(),
        libelle=libelle_ecart,
        lignes=lignes,
    )

    return create_ecriture(
        shop=shop,
        data=ecriture_data,
        user=user,
        source_type="cash_session_close",
        source_id=session_id,
        auto_validate=True,
    )


# ===========================================================================
# Lettrage (Invoice ↔ Payment matching)
# ===========================================================================
def _next_lettre(*, shop: Shop, compte: CompteGeneral) -> str:
    """Generate the next matching letter (A, B, … Z, AA, AB, …)."""
    last = (
        Lettrage.objects.filter(shop=shop, compte=compte)
        .order_by("-lettre")
        .values_list("lettre", flat=True)
        .first()
    )
    if not last:
        return "A"

    # Simple increment: A→B, Z→AA, AZ→BA
    chars = list(last)
    i = len(chars) - 1
    while i >= 0:
        if chars[i] < "Z":
            chars[i] = chr(ord(chars[i]) + 1)
            return "".join(chars)
        chars[i] = "A"
        i -= 1
    return "A" + "".join(chars)


@transaction.atomic
def lettrer_lignes(
    *,
    shop: Shop,
    ligne_ids: list[int],
    user: Optional[User] = None,
) -> Lettrage:
    """
    Match (lettrer) a set of journal entry lines.

    All lines must:
      - Belong to the same compte
      - Not already be lettrées
    If sum(debit) == sum(credit), it's a full match.
    Otherwise it's a partial match.
    """
    if len(ligne_ids) < 2:
        raise ValidationError("Au moins 2 lignes sont nécessaires pour le lettrage.")

    lignes = list(
        LigneEcriture.objects.filter(shop=shop, id__in=ligne_ids)
        .select_related("compte")
    )
    if len(lignes) != len(ligne_ids):
        raise ValidationError("Certaines lignes sont introuvables.")

    # All lines must be on the same account
    comptes = set(l.compte_id for l in lignes)
    if len(comptes) > 1:
        raise ValidationError(
            "Toutes les lignes doivent appartenir au même compte."
        )

    # None should already be lettrées
    if any(l.is_lettre for l in lignes):
        raise ValidationError(
            "Certaines lignes sont déjà lettrées."
        )

    compte = lignes[0].compte
    total_debit = sum(l.debit for l in lignes)
    total_credit = sum(l.credit for l in lignes)

    if total_debit != total_credit:
        raise ValidationError(
            "Le lettrage exige un équilibre parfait : "
            f"Total Débit ({total_debit}) ≠ Total Crédit ({total_credit}). "
            "Sélectionnez des lignes dont la somme Débit = somme Crédit."
        )

    montant = total_debit  # == total_credit

    lettre = _next_lettre(shop=shop, compte=compte)

    # Get common tiers (if any)
    tiers_ids = set(l.compte_tiers_id for l in lignes if l.compte_tiers_id)
    compte_tiers_id = tiers_ids.pop() if len(tiers_ids) == 1 else None

    lettrage = Lettrage.objects.create(
        shop=shop,
        lettre=lettre,
        compte=compte,
        compte_tiers_id=compte_tiers_id,
        montant=montant,
        is_partial=False,
        date_lettrage=timezone.now().date(),
        created_by=user,
    )

    # Mark the lines
    LigneEcriture.objects.filter(id__in=ligne_ids).update(
        lettre=lettre, is_lettre=True
    )

    return lettrage


@transaction.atomic
def delettrer(*, shop: Shop, lettrage_id: int) -> None:
    """Remove a lettrage and unmark its lines."""
    lettrage = Lettrage.objects.filter(shop=shop, id=lettrage_id).first()
    if not lettrage:
        raise ValidationError("Lettrage introuvable.")

    LigneEcriture.objects.filter(
        shop=shop, lettre=lettrage.lettre, compte=lettrage.compte
    ).update(lettre="", is_lettre=False)

    lettrage.delete()


# ===========================================================================
# Rapprochement Bancaire (Bank Reconciliation)
# ===========================================================================
@transaction.atomic
def create_rapprochement(
    *,
    shop: Shop,
    data: RapprochementBancaireIn,
    user: Optional[User] = None,
) -> RapprochementBancaire:
    """Create a new bank reconciliation session."""
    compte_banque = selectors.get_compte_by_id(
        shop=shop, compte_id=data.compte_banque_id
    )

    # Only bank accounts (51x) are eligible — not caisse (53x)
    if not compte_banque.numero.startswith("51"):
        raise ValidationError(
            "Le rapprochement bancaire est réservé aux comptes de banque (51x). "
            "Les comptes de caisse (53x) ne sont pas éligibles."
        )

    # Must be a leaf/detail account, not a parent
    has_children = CompteGeneral.objects.filter(
        shop=shop, numero__startswith=compte_banque.numero,
    ).exclude(id=compte_banque.id).exists()
    if has_children:
        raise ValidationError(
            f"Le compte {compte_banque.numero} est un compte parent. "
            "Veuillez sélectionner un compte de détail (ex: 5121)."
        )

    # Check no open reconciliation for same account
    open_existing = RapprochementBancaire.objects.filter(
        shop=shop, compte_banque=compte_banque, status="en_cours"
    ).exists()
    if open_existing:
        raise ValidationError(
            "Un rapprochement est déjà en cours pour ce compte."
        )

    # Calculate comptable balance from validated entries
    from django.db.models import Sum as DjSum

    agg = LigneEcriture.objects.filter(
        shop=shop,
        compte=compte_banque,
        ecriture__status="valide",
        ecriture__date_ecriture__lte=data.date_fin,
    ).aggregate(
        total_d=DjSum("debit"),
        total_c=DjSum("credit"),
    )
    solde_comptable = (agg["total_d"] or Decimal("0")) - (
        agg["total_c"] or Decimal("0")
    )

    rapprochement = RapprochementBancaire.objects.create(
        shop=shop,
        compte_banque=compte_banque,
        date_debut=data.date_debut,
        date_fin=data.date_fin,
        solde_releve=data.solde_releve,
        solde_comptable=solde_comptable,
        ecart=Decimal("0"),  # will be recalculated after lines are added
        notes=data.notes,
        created_by=user,
    )

    # Pre-populate with ALL un-reconciled lines up to date_fin.
    # This includes entries from before date_debut that weren't
    # pointed in a previous closed reconciliation (carry-forward).
    lignes = LigneEcriture.objects.filter(
        shop=shop,
        compte=compte_banque,
        ecriture__status="valide",
        ecriture__date_ecriture__lte=data.date_fin,
    ).exclude(
        rapprochements__rapprochement__status="cloture",
        rapprochements__is_pointe=True,
    )

    lr_to_create = [
        LigneRapprochement(
            shop=shop,
            rapprochement=rapprochement,
            ligne_ecriture=ligne,
            is_pointe=False,
        )
        for ligne in lignes
    ]
    if lr_to_create:
        LigneRapprochement.objects.bulk_create(lr_to_create)

    # Recalculate écart now that all lines are added
    _recalculate_ecart(rapprochement=rapprochement)
    rapprochement.refresh_from_db()

    return rapprochement


@transaction.atomic
def pointer_ligne(
    *,
    shop: Shop,
    rapprochement_id: int,
    ligne_ecriture_id: int,
    is_pointe: bool,
) -> LigneRapprochement:
    """Toggle a line as reconciled/un-reconciled."""
    rapprochement = selectors.get_rapprochement_by_id(
        shop=shop, rapprochement_id=rapprochement_id
    )
    if rapprochement.status == "cloture":
        raise ValidationError("Ce rapprochement est déjà clôturé.")

    lr = LigneRapprochement.objects.filter(
        shop=shop,
        rapprochement=rapprochement,
        ligne_ecriture_id=ligne_ecriture_id,
    ).first()

    if not lr:
        raise ValidationError("Ligne non trouvée dans ce rapprochement.")

    lr.is_pointe = is_pointe
    lr.date_pointage = timezone.now() if is_pointe else None
    lr.save(update_fields=["is_pointe", "date_pointage"])

    # Recalculate écart
    _recalculate_ecart(rapprochement=rapprochement)

    return lr


def _recalculate_ecart(*, rapprochement: RapprochementBancaire) -> None:
    """
    Recalculate the reconciliation discrepancy.

    Formula:
      écart = solde_relevé − solde_comptable + Σ(non-pointed lines net)

    Where non-pointed lines net = debit − credit of lines NOT yet checked.
    When écart == 0 the reconciliation is valid and can be closed.
    """
    from django.db.models import Sum as DjSum

    agg = LigneRapprochement.objects.filter(
        rapprochement=rapprochement, is_pointe=False
    ).aggregate(
        total_d=DjSum("ligne_ecriture__debit"),
        total_c=DjSum("ligne_ecriture__credit"),
    )
    sum_non_pointed = (agg["total_d"] or Decimal("0")) - (
        agg["total_c"] or Decimal("0")
    )
    rapprochement.ecart = (
        rapprochement.solde_releve - rapprochement.solde_comptable + sum_non_pointed
    )
    rapprochement.save(update_fields=["ecart", "updated_at"])


@transaction.atomic
def cloturer_rapprochement(
    *, shop: Shop, rapprochement_id: int
) -> RapprochementBancaire:
    """
    Close a bank reconciliation session.
    Only allowed when écart == 0 (Solde Rapproché == Solde du Relevé).
    """
    rapprochement = selectors.get_rapprochement_by_id(
        shop=shop, rapprochement_id=rapprochement_id
    )
    if rapprochement.status == "cloture":
        raise ValidationError("Ce rapprochement est déjà clôturé.")

    # Recalculate to be sure
    _recalculate_ecart(rapprochement=rapprochement)
    rapprochement.refresh_from_db()

    if rapprochement.ecart != Decimal("0"):
        raise ValidationError(
            "Impossible de clôturer : l'écart n'est pas nul "
            f"({rapprochement.ecart}). "
            "Vérifiez que toutes les lignes correspondant au relevé "
            "sont pointées."
        )

    rapprochement.status = "cloture"
    rapprochement.save(update_fields=["status", "updated_at"])
    return rapprochement
