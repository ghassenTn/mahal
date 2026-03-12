/**
 * TaxesTab — Tax codes management (TVA Déductible / Collectée).
 */
import { useState, type FormEvent } from "react";
import { Plus, Edit2, Trash2, X, Loader2, Star } from "lucide-react";
import {
  useTaxes,
  useCreateTax,
  useUpdateTax,
  useDeleteTax,
  useComptes,
  type TaxOut,
  type TaxIn,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";
import type { ApiError } from "@/lib/api";

const TAX_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Tous les types" },
  { value: "deductible", label: "Déductible (Achat)" },
  { value: "collectee", label: "Collectée (Vente)" },
];

const TYPE_LABELS: Record<string, string> = {
  deductible: "Déductible (Achat)",
  collectee: "Collectée (Vente)",
};

const TYPE_COLORS: Record<string, string> = {
  deductible: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  collectee: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

export function TaxesTab() {
  const [filterType, setFilterType] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTax, setEditingTax] = useState<TaxOut | null>(null);

  const { data: taxes = [], isLoading } = useTaxes({
    tax_type: filterType || undefined,
  });
  const createTax = useCreateTax();
  const updateTax = useUpdateTax();
  const deleteTax = useDeleteTax();

  const handleDelete = (tax: TaxOut) => {
    deleteTax.mutate(tax.id, {
      onSuccess: () => toast.success(`Taxe "${tax.name}" supprimée`),
      onError: (e: any) => toast.error(e.detail ?? "Erreur lors de la suppression"),
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Codes Taxes</h2>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            Configurez les taxes TVA déductible (achats) et collectée (ventes) avec leurs comptes comptables.
          </p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditingTax(null); }}
          className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={14} /> Nouvelle taxe
        </button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {TAX_TYPE_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* Form */}
      {showForm && (
        <TaxForm
          tax={editingTax}
          onSave={(data) => {
            if (editingTax) {
              updateTax.mutate(
                { id: editingTax.id, data },
                {
                  onSuccess: () => { toast.success("Taxe mise à jour"); setShowForm(false); setEditingTax(null); },
                  onError: (e: any) => toast.error(e.detail ?? "Erreur"),
                },
              );
            } else {
              createTax.mutate(data as TaxIn, {
                onSuccess: () => { toast.success("Taxe créée"); setShowForm(false); },
                onError: (e: any) => toast.error(e.detail ?? "Erreur"),
              });
            }
          }}
          onCancel={() => { setShowForm(false); setEditingTax(null); }}
          loading={createTax.isPending || updateTax.isPending}
        />
      )}

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : taxes.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          Aucune taxe configurée.
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">Nom</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">Taux</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">Type</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">Compte</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs uppercase tracking-wider">Défaut</th>
                <th className="px-4 py-2.5 text-right font-medium text-muted-foreground text-xs uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {taxes.map((tax) => (
                <tr key={tax.id} className="border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">
                    <div className="flex items-center gap-2">
                      {tax.name}
                      {!tax.is_active && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-500/10 text-red-500">
                          Inactif
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-semibold">{Number(tax.rate)}%</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${TYPE_COLORS[tax.tax_type] ?? ""}`}>
                      {TYPE_LABELS[tax.tax_type] ?? tax.tax_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <span className="font-mono text-xs">{tax.compte_numero}</span>
                    <span className="ml-1.5 text-xs">{tax.compte_intitule}</span>
                  </td>
                  <td className="px-4 py-3">
                    {tax.is_default && (
                      <Star size={14} className="text-amber-500 fill-amber-500" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => { setEditingTax(tax); setShowForm(true); }}
                        className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                        title="Modifier"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(tax)}
                        className="p-1.5 rounded-md hover:bg-red-500/10 transition-colors text-muted-foreground hover:text-red-500"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tax Form Component
// ---------------------------------------------------------------------------
function TaxForm({
  tax,
  onSave,
  onCancel,
  loading,
}: {
  tax: TaxOut | null;
  onSave: (data: Record<string, any>) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const { data: comptes = [] } = useComptes({ classe: "4", is_active: true });
  const tvaComptes = comptes.filter((c) => c.numero.startsWith("44"));

  const [name, setName] = useState(tax?.name ?? "");
  const [rate, setRate] = useState(tax ? String(Number(tax.rate)) : "19");
  const [taxType, setTaxType] = useState(tax?.tax_type ?? "collectee");
  const [compteId, setCompteId] = useState<number | "">(tax?.compte_id ?? "");
  const [isDefault, setIsDefault] = useState(tax?.is_default ?? false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!compteId) return;
    const data: Record<string, any> = {
      name: name.trim(),
      rate,
      tax_type: taxType,
      compte_id: compteId,
      is_default: isDefault,
    };
    if (tax) {
      // For update, only include changed fields
      data.is_active = tax.is_active;
    }
    onSave(data);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          {tax ? "Modifier la taxe" : "Nouvelle taxe"}
        </h3>
        <button type="button" onClick={onCancel} className="p-1 rounded hover:bg-muted">
          <X size={16} className="text-muted-foreground" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Nom de la taxe</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex: TVA 19% Achat"
            required
            className="w-full h-[36px] px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Taux (%)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            required
            className="w-full h-[36px] px-3 rounded-lg border border-border bg-background text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Type (Sens)</label>
          <select
            value={taxType}
            onChange={(e) => setTaxType(e.target.value)}
            required
            className="w-full h-[36px] px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="deductible">Déductible (Achat)</option>
            <option value="collectee">Collectée (Vente)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Compte comptable lié</label>
          <select
            value={compteId}
            onChange={(e) => setCompteId(e.target.value ? Number(e.target.value) : "")}
            required
            className="w-full h-[36px] px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">— Sélectionner un compte —</option>
            {tvaComptes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.numero} — {c.intitule}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="isDefault"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="rounded border-border"
        />
        <label htmlFor="isDefault" className="text-xs text-muted-foreground">
          Taxe par défaut pour ce type
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-[34px] px-4 rounded-lg border border-border text-[13px] font-medium hover:bg-muted transition-colors"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={loading || !name.trim() || !compteId}
          className="h-[34px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors disabled:opacity-50 flex items-center gap-1.5"
        >
          {loading && <Loader2 size={14} className="animate-spin" />}
          {tax ? "Enregistrer" : "Créer"}
        </button>
      </div>
    </form>
  );
}
