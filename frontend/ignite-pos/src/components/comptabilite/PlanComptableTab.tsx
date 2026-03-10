/**
 * PlanComptableTab — Chart of accounts management (Plan Comptable).
 * Lists all CompteGeneral entries grouped by class, with CRUD.
 */
import { useState, useMemo } from "react";
import { Search, Plus, ChevronDown, ChevronRight, Edit2, Trash2, X, Check, Loader2 } from "lucide-react";
import {
  useComptes,
  useCreateCompte,
  useUpdateCompte,
  useDeleteCompte,
  type CompteGeneral,
  type CompteGeneralIn,
  type ComptesFilters,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";

const CLASSES: { value: string; label: string }[] = [
  { value: "", label: "Toutes les classes" },
  { value: "1", label: "1 — Comptes de capitaux" },
  { value: "2", label: "2 — Immobilisations" },
  { value: "3", label: "3 — Stocks" },
  { value: "4", label: "4 — Tiers" },
  { value: "5", label: "5 — Financiers" },
  { value: "6", label: "6 — Charges" },
  { value: "7", label: "7 — Produits" },
];

const COMPTE_TYPES: { value: string; label: string }[] = [
  { value: "", label: "Tous les types" },
  { value: "actif", label: "Actif" },
  { value: "passif", label: "Passif" },
  { value: "charge", label: "Charge" },
  { value: "produit", label: "Produit" },
];

export function PlanComptableTab() {
  const [filters, setFilters] = useState<ComptesFilters>({});
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingCompte, setEditingCompte] = useState<CompteGeneral | null>(null);
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set(["1", "2", "3", "4", "5", "6", "7"]));

  const { data: comptes = [], isLoading } = useComptes({
    ...filters,
    search: search || undefined,
  });
  const createCompte = useCreateCompte();
  const updateCompte = useUpdateCompte();
  const deleteCompte = useDeleteCompte();

  // Group by class
  const grouped = useMemo(() => {
    const map = new Map<string, CompteGeneral[]>();
    for (const c of comptes) {
      const list = map.get(c.classe) || [];
      list.push(c);
      map.set(c.classe, list);
    }
    return map;
  }, [comptes]);

  const toggleClass = (cls: string) => {
    setExpandedClasses((prev) => {
      const next = new Set(prev);
      next.has(cls) ? next.delete(cls) : next.add(cls);
      return next;
    });
  };

  const handleDelete = (compte: CompteGeneral) => {
    if (compte.is_default) {
      toast.error("Les comptes par défaut ne peuvent pas être supprimés.");
      return;
    }
    deleteCompte.mutate(compte.id, {
      onSuccess: () => toast.success(`Compte ${compte.numero} supprimé`),
      onError: (e: any) => toast.error(e.detail ?? "Erreur lors de la suppression"),
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Plan Comptable</h2>
        <button
          onClick={() => { setShowForm(true); setEditingCompte(null); }}
          className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={14} /> Nouveau compte
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un compte..."
            className="w-full h-[34px] pl-9 pr-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={filters.classe ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, classe: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {CLASSES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <select
          value={filters.compte_type ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, compte_type: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {COMPTE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <CompteForm
          compte={editingCompte}
          onSave={(data) => {
            if (editingCompte) {
              updateCompte.mutate(
                { id: editingCompte.id, data: { intitule: data.intitule, parent_id: data.parent_id } },
                {
                  onSuccess: () => { toast.success("Compte mis à jour"); setShowForm(false); setEditingCompte(null); },
                  onError: (e: any) => toast.error(e.detail ?? "Erreur"),
                },
              );
            } else {
              createCompte.mutate(data, {
                onSuccess: () => { toast.success("Compte créé"); setShowForm(false); },
                onError: (e: any) => toast.error(e.detail ?? "Erreur"),
              });
            }
          }}
          onCancel={() => { setShowForm(false); setEditingCompte(null); }}
          isPending={createCompte.isPending || updateCompte.isPending}
        />
      )}

      {/* Account list grouped by class */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : comptes.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucun compte trouvé. Le plan comptable sera initialisé automatiquement.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
          {CLASSES.filter((c) => c.value !== "").map((cls) => {
            const items = grouped.get(cls.value) || [];
            if (items.length === 0 && filters.classe) return null;
            if (items.length === 0) return null;
            const isExpanded = expandedClasses.has(cls.value);
            return (
              <div key={cls.value}>
                <button
                  onClick={() => toggleClass(cls.value)}
                  className="w-full flex items-center gap-2 px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
                >
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span className="text-[13px] font-semibold text-foreground">{cls.label}</span>
                  <span className="text-[12px] text-muted-foreground ml-auto">{items.length} comptes</span>
                </button>
                {isExpanded && (
                  <div className="divide-y divide-border/50">
                    {items.map((compte) => (
                      <div
                        key={compte.id}
                        className="flex items-center gap-3 px-4 py-2 hover:bg-muted/20 transition-colors group"
                      >
                        <span className="font-mono text-[13px] text-foreground w-20 shrink-0">{compte.numero}</span>
                        <span className="text-[13px] text-foreground flex-1 truncate">{compte.intitule}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          compte.is_active
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-red-500/10 text-red-600 dark:text-red-400"
                        }`}>
                          {compte.is_active ? "Actif" : "Inactif"}
                        </span>
                        {compte.is_default && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">
                            Défaut
                          </span>
                        )}
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => { setEditingCompte(compte); setShowForm(true); }}
                            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Edit2 size={13} />
                          </button>
                          {!compte.is_default && (
                            <button
                              onClick={() => handleDelete(compte)}
                              disabled={deleteCompte.isPending}
                              className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Form Component ──

function CompteForm({
  compte,
  onSave,
  onCancel,
  isPending,
}: {
  compte: CompteGeneral | null;
  onSave: (data: CompteGeneralIn) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [numero, setNumero] = useState(compte?.numero ?? "");
  const [intitule, setIntitule] = useState(compte?.intitule ?? "");
  const [compteType, setCompteType] = useState(compte?.compte_type ?? "actif");
  const [classe, setClasse] = useState(compte?.classe ?? "1");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numero.trim() || !intitule.trim()) {
      toast.error("Le numéro et l'intitulé sont requis.");
      return;
    }
    onSave({ numero: numero.trim(), intitule: intitule.trim(), compte_type: compteType, classe });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">
          {compte ? "Modifier le compte" : "Nouveau compte"}
        </h3>
        <button type="button" onClick={onCancel} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
          <X size={14} />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Numéro</label>
          <input
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            disabled={!!compte}
            placeholder="ex: 4011"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Intitulé</label>
          <input
            value={intitule}
            onChange={(e) => setIntitule(e.target.value)}
            placeholder="ex: Fournisseurs"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {!compte && (
          <>
            <div>
              <label className="text-[13px] font-semibold text-foreground mb-1 block">Classe</label>
              <select
                value={classe}
                onChange={(e) => setClasse(e.target.value)}
                className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {CLASSES.filter((c) => c.value !== "").map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[13px] font-semibold text-foreground mb-1 block">Type</label>
              <select
                value={compteType}
                onChange={(e) => setCompteType(e.target.value)}
                className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {COMPTE_TYPES.filter((t) => t.value !== "").map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-[34px] px-4 rounded-lg border border-border text-[13px] font-medium hover:bg-muted transition-colors"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="h-[34px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-2"
        >
          {isPending && <Loader2 size={14} className="animate-spin" />}
          {compte ? "Enregistrer" : "Créer"}
        </button>
      </div>
    </form>
  );
}
