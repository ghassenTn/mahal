/**
 * JournauxTab — Journals management.
 */
import { useState } from "react";
import { Plus, Edit2, Trash2, X, Loader2 } from "lucide-react";
import {
  useJournaux,
  useCreateJournal,
  useUpdateJournal,
  useDeleteJournal,
  useComptes,
  type Journal,
  type JournalIn,
  type JournauxFilters,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";

const JOURNAL_TYPES: { value: string; label: string }[] = [
  { value: "", label: "Tous les types" },
  { value: "ACH", label: "Achats (ACH)" },
  { value: "VTE", label: "Ventes (VTE)" },
  { value: "BQ", label: "Banque (BQ)" },
  { value: "CA", label: "Caisse (CA)" },
  { value: "OD", label: "Opérations diverses (OD)" },
];

const TYPE_LABELS: Record<string, string> = {
  ACH: "Achats",
  VTE: "Ventes",
  BQ: "Banque",
  CA: "Caisse",
  OD: "Opérations diverses",
};

const TYPE_COLORS: Record<string, string> = {
  ACH: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  VTE: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  BQ: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  CA: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  OD: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
};

export function JournauxTab() {
  const [filters, setFilters] = useState<JournauxFilters>({});
  const [showForm, setShowForm] = useState(false);
  const [editingJournal, setEditingJournal] = useState<Journal | null>(null);

  const { data: journaux = [], isLoading } = useJournaux(filters);
  const createJournal = useCreateJournal();
  const updateJournal = useUpdateJournal();
  const deleteJournal = useDeleteJournal();

  const handleDelete = (journal: Journal) => {
    if (journal.is_default) {
      toast.error("Les journaux par défaut ne peuvent pas être supprimés.");
      return;
    }
    deleteJournal.mutate(journal.id, {
      onSuccess: () => toast.success(`Journal ${journal.code} supprimé`),
      onError: (e: any) => toast.error(e.detail ?? "Erreur lors de la suppression"),
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Journaux Comptables</h2>
        <button
          onClick={() => { setShowForm(true); setEditingJournal(null); }}
          className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={14} /> Nouveau journal
        </button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <select
          value={filters.journal_type ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, journal_type: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {JOURNAL_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* Form */}
      {showForm && (
        <JournalForm
          journal={editingJournal}
          onSave={(data) => {
            if (editingJournal) {
              updateJournal.mutate(
                { id: editingJournal.id, data: { libelle: data.libelle, compte_contrepartie_id: data.compte_contrepartie_id } },
                {
                  onSuccess: () => { toast.success("Journal mis à jour"); setShowForm(false); setEditingJournal(null); },
                  onError: (e: any) => toast.error(e.detail ?? "Erreur"),
                },
              );
            } else {
              createJournal.mutate(data, {
                onSuccess: () => { toast.success("Journal créé"); setShowForm(false); },
                onError: (e: any) => toast.error(e.detail ?? "Erreur"),
              });
            }
          }}
          onCancel={() => { setShowForm(false); setEditingJournal(null); }}
          isPending={createJournal.isPending || updateJournal.isPending}
        />
      )}

      {/* Journal list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : journaux.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucun journal trouvé.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Code</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Libellé</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Type</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Contrepartie</th>
                <th className="text-center px-4 py-2.5 font-semibold text-foreground">Statut</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {journaux.map((j) => (
                <tr key={j.id} className="hover:bg-muted/20 transition-colors group">
                  <td className="px-4 py-2.5 font-mono font-semibold">{j.code}</td>
                  <td className="px-4 py-2.5">{j.libelle}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[j.journal_type] ?? ""}`}>
                      {TYPE_LABELS[j.journal_type] ?? j.journal_type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-muted-foreground">
                    {j.compte_contrepartie_numero ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                      j.is_active
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-red-500/10 text-red-600 dark:text-red-400"
                    }`}>
                      {j.is_active ? "Actif" : "Inactif"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => { setEditingJournal(j); setShowForm(true); }}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Edit2 size={13} />
                      </button>
                      {!j.is_default && (
                        <button
                          onClick={() => handleDelete(j)}
                          disabled={deleteJournal.isPending}
                          className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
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

// ── Form Component ──

function JournalForm({
  journal,
  onSave,
  onCancel,
  isPending,
}: {
  journal: Journal | null;
  onSave: (data: JournalIn) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [code, setCode] = useState(journal?.code ?? "");
  const [libelle, setLibelle] = useState(journal?.libelle ?? "");
  const [journalType, setJournalType] = useState(journal?.journal_type ?? "OD");
  const [compteContrepartieId, setCompteContrepartieId] = useState<number | null>(
    journal?.compte_contrepartie_id ?? null,
  );
  const { data: comptes = [] } = useComptes({ is_active: true });

  const isTreasury = journalType === "BQ" || journalType === "CA";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !libelle.trim()) {
      toast.error("Le code et le libellé sont requis.");
      return;
    }
    if (isTreasury && !compteContrepartieId) {
      toast.error("Sélectionnez un compte de contrepartie pour un journal de trésorerie.");
      return;
    }
    onSave({
      code: code.trim().toUpperCase(),
      libelle: libelle.trim(),
      journal_type: journalType,
      compte_contrepartie_id: compteContrepartieId,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">
          {journal ? "Modifier le journal" : "Nouveau journal"}
        </h3>
        <button type="button" onClick={onCancel} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
          <X size={14} />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Code</label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={!!journal}
            placeholder="ex: BQ2"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 uppercase"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Libellé</label>
          <input
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
            placeholder="ex: Banque secondaire"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {!journal && (
          <div>
            <label className="text-[13px] font-semibold text-foreground mb-1 block">Type</label>
            <select
              value={journalType}
              onChange={(e) => setJournalType(e.target.value)}
              className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {JOURNAL_TYPES.filter((t) => t.value !== "").map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">
            Contrepartie {isTreasury && <span className="text-destructive">*</span>}
          </label>
          <select
            value={compteContrepartieId ?? ""}
            onChange={(e) => setCompteContrepartieId(e.target.value ? Number(e.target.value) : null)}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">— Aucune —</option>
            {comptes.map((c) => (
              <option key={c.id} value={c.id}>{c.numero} — {c.intitule}</option>
            ))}
          </select>
          {isTreasury && !compteContrepartieId && (
            <p className="text-[11px] text-yellow-600 dark:text-yellow-400 mt-1">
              Requis pour les journaux de trésorerie
            </p>
          )}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel}
          className="h-[34px] px-4 rounded-lg border border-border text-[13px] font-medium hover:bg-muted transition-colors">
          Annuler
        </button>
        <button type="submit" disabled={isPending}
          className="h-[34px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-2">
          {isPending && <Loader2 size={14} className="animate-spin" />}
          {journal ? "Enregistrer" : "Créer"}
        </button>
      </div>
    </form>
  );
}
