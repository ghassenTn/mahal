from django.contrib import admin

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


@admin.register(Tax)
class TaxAdmin(admin.ModelAdmin):
    list_display = ("name", "rate", "tax_type", "compte", "is_active", "is_default", "shop")
    list_filter = ("shop", "tax_type", "is_active", "is_default")
    search_fields = ("name",)
    ordering = ("tax_type", "rate")


@admin.register(CompteGeneral)
class CompteGeneralAdmin(admin.ModelAdmin):
    list_display = ("numero", "intitule", "compte_type", "classe", "is_active", "is_default", "shop")
    list_filter = ("shop", "classe", "compte_type", "is_active")
    search_fields = ("numero", "intitule")
    ordering = ("numero",)


@admin.register(Journal)
class JournalAdmin(admin.ModelAdmin):
    list_display = ("code", "libelle", "journal_type", "is_active", "is_default", "shop")
    list_filter = ("shop", "journal_type", "is_active")
    search_fields = ("code", "libelle")


@admin.register(CompteTiers)
class CompteTiersAdmin(admin.ModelAdmin):
    list_display = ("numero", "intitule", "tiers_type", "compte_collectif", "shop")
    list_filter = ("shop", "tiers_type")
    search_fields = ("numero", "intitule")


class LigneEcritureInline(admin.TabularInline):
    model = LigneEcriture
    extra = 0
    fields = ("compte", "compte_tiers", "libelle", "debit", "credit", "lettre")
    readonly_fields = ("lettre",)


@admin.register(EcritureComptable)
class EcritureComptableAdmin(admin.ModelAdmin):
    list_display = (
        "numero_piece", "journal", "date_ecriture", "libelle",
        "total_debit", "total_credit", "status", "source_type", "shop",
    )
    list_filter = ("shop", "journal", "status", "source_type")
    search_fields = ("numero_piece", "libelle")
    inlines = [LigneEcritureInline]
    date_hierarchy = "date_ecriture"


@admin.register(LigneEcriture)
class LigneEcritureAdmin(admin.ModelAdmin):
    list_display = ("ecriture", "compte", "libelle", "debit", "credit", "lettre", "is_lettre")
    list_filter = ("shop", "is_lettre")
    search_fields = ("libelle", "compte__numero")


@admin.register(Lettrage)
class LettrageAdmin(admin.ModelAdmin):
    list_display = ("lettre", "compte", "montant", "is_partial", "date_lettrage", "shop")
    list_filter = ("shop", "is_partial")
    search_fields = ("lettre",)


@admin.register(RapprochementBancaire)
class RapprochementBancaireAdmin(admin.ModelAdmin):
    list_display = (
        "compte_banque", "date_debut", "date_fin",
        "solde_releve", "solde_comptable", "ecart", "status", "shop",
    )
    list_filter = ("shop", "status")
    date_hierarchy = "date_fin"


@admin.register(LigneRapprochement)
class LigneRapprochementAdmin(admin.ModelAdmin):
    list_display = ("rapprochement", "ligne_ecriture", "is_pointe", "date_pointage")
    list_filter = ("is_pointe",)
