/**
 * EcrituresTab — Journal entries list + creation + validation.
 */
import React, { useState } from "react";
import { Search, Plus, Eye, Check, Trash2, X, Loader2, ChevronDown, ChevronUp, Layers } from "lucide-react";
import {
  useEcritures,
  useEcriture,
  useCreateEcriture,
  useValidateEcriture,
  useDeleteEcriture,
  useJournaux,
  useComptes,
  useComptesTiers,
  type EcritureComptableIn,
  type EcritureComptableListOut,
  type LigneEcritureIn,
  type EcrituresFilters,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";

const STATUS_COLORS: Record<string, string> = {
  brouillon: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
  valide: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

const STATUS_LABELS: Record<string, string> = {
  brouillon: "Brouillon",
  valide: "Validé",
};

export function EcrituresTab() {
  const [filters, setFilters] = useState<EcrituresFilters>({});
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [groupBySession, setGroupBySession] = useState(false);
  const [expandedSessions, setExpandedSessions] = useState<Set<number>>(new Set());

  const toggleSession = (sessionId: number) => {
    setExpandedSessions(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) next.delete(sessionId);
      else next.add(sessionId);
      return next;
    });
  };

  const { data: ecritures = [], isLoading } = useEcritures({
    ...filters,
    search: search || undefined,
  });
  const validateEcriture = useValidateEcriture();
  const deleteEcriture = useDeleteEcriture();
  const { data: journaux = [] } = useJournaux();

  const handleValidate = (id: number) => {
    validateEcriture.mutate(id, {
      onSuccess: () => toast.success("Écriture validée"),
      onError: (e: any) => toast.error(e.detail ?? "Erreur"),
    });
  };

  const handleDelete = (id: number) => {
    deleteEcriture.mutate(id, {
      onSuccess: () => toast.success("Écriture supprimée"),
      onError: (e: any) => toast.error(e.detail ?? "L'écriture validée ne peut pas être supprimée"),
    });
  };

  const fmtAmount = (v: string) => {
    const n = parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Écritures Comptables</h2>
        <button
          onClick={() => setShowForm(true)}
          className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={14} /> Nouvelle écriture
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher..."
            className="w-full h-[34px] pl-9 pr-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={filters.journal_id ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, journal_id: e.target.value ? Number(e.target.value) : undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Tous les journaux</option>
          {journaux.map((j) => (
            <option key={j.id} value={j.id}>{j.code} — {j.libelle}</option>
          ))}
        </select>
        <select
          value={filters.status ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Tous statuts</option>
          <option value="brouillon">Brouillon</option>
          <option value="valide">Validé</option>
        </select>
        <input
          type="date"
          value={filters.date_debut ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, date_debut: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          title="Date début"
        />
        <input
          type="date"
          value={filters.date_fin ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, date_fin: e.target.value || undefined }))}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          title="Date fin"
        />
        <button
          onClick={() => setGroupBySession(!groupBySession)}
          className={`h-[34px] px-3 rounded-lg border text-[12px] font-medium transition-colors flex items-center gap-1.5 ${
            groupBySession 
              ? "bg-primary/10 border-primary/30 text-primary" 
              : "border-border bg-background text-muted-foreground hover:bg-muted"
          }`}
        >
          <Layers size={14} />
          Grouper par Session POS
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <EcritureForm
          journaux={journaux}
          onClose={() => setShowForm(false)}
        />
      )}

      {/* Entries list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : ecritures.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucune écriture trouvée.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="w-8 px-2"></th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">N° Pièce</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Journal</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Date</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Libellé</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Débit</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Crédit</th>
                <th className="text-center px-4 py-2.5 font-semibold text-foreground">Statut</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {(() => {
                if (!groupBySession) {
                  return ecritures.map((e) => (
                    <EcritureRow
                      key={e.id}
                      ecriture={e}
                      isExpanded={expandedId === e.id}
                      onToggle={() => setExpandedId(expandedId === e.id ? null : e.id)}
                      onValidate={() => handleValidate(e.id)}
                      onDelete={() => handleDelete(e.id)}
                      fmtAmount={fmtAmount}
                      isValidating={validateEcriture.isPending}
                    />
                  ));
                }

                // Grouping logic
                const groups: Record<string, EcritureComptableListOut[]> = {};
                const nonGrouped: EcritureComptableListOut[] = [];

                ecritures.forEach(e => {
                  if (e.session_id) {
                    const key = `session-${e.session_id}`;
                    if (!groups[key]) groups[key] = [];
                    groups[key].push(e);
                  } else {
                    nonGrouped.push(e);
                  }
                });

                const sortedGroupKeys = Object.keys(groups).sort((a, b) => {
                  const idA = parseInt(a.split('-')[1]);
                  const idB = parseInt(b.split('-')[1]);
                  return idB - idA; // Recent sessions first
                });

                return (
                  <>
                    {sortedGroupKeys.map(key => {
                      const sessionId = parseInt(key.split('-')[1]);
                      const items = groups[key];
                      const isExpanded = expandedSessions.has(sessionId);
                      const totalDebit = items.reduce((sum, item) => sum + parseFloat(item.total_debit), 0);
                      const totalCredit = items.reduce((sum, item) => sum + parseFloat(item.total_credit), 0);
                      const dateRange = items.length > 0 ? items[0].date_ecriture : "";
                      
                      return (
                        <React.Fragment key={key}>
                          <tr className="bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer border-l-2 border-l-primary" onClick={() => toggleSession(sessionId)}>
                            <td className="px-2 py-2.5">
                              <div className="p-1 rounded text-primary">
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-primary">SESSION #{sessionId}</td>
                            <td className="px-4 py-2.5 text-muted-foreground italic">Groupé ({items.length} lignes)</td>
                            <td className="px-4 py-2.5 text-muted-foreground">{dateRange}</td>
                            <td className="px-4 py-2.5 font-medium">Récapitulatif Session POS</td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-primary">{fmtAmount(totalDebit.toString())}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-primary">{fmtAmount(totalCredit.toString())}</td>
                            <td className="px-4 py-2.5 text-center">—</td>
                            <td className="px-4 py-2.5 text-right"></td>
                          </tr>
                          {isExpanded && items.map(e => (
                            <EcritureRow
                              key={e.id}
                              ecriture={e}
                              isExpanded={expandedId === e.id}
                              onToggle={() => setExpandedId(expandedId === e.id ? null : e.id)}
                              onValidate={() => handleValidate(e.id)}
                              onDelete={() => handleDelete(e.id)}
                              fmtAmount={fmtAmount}
                              isValidating={validateEcriture.isPending}
                            />
                          ))}
                        </React.Fragment>
                      );
                    })}
                    {nonGrouped.length > 0 && (
                      <>
                        <tr className="bg-muted/30">
                          <td colSpan={9} className="px-4 py-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Autres écritures</td>
                        </tr>
                        {nonGrouped.map(e => (
                          <EcritureRow
                            key={e.id}
                            ecriture={e}
                            isExpanded={expandedId === e.id}
                            onToggle={() => setExpandedId(expandedId === e.id ? null : e.id)}
                            onValidate={() => handleValidate(e.id)}
                            onDelete={() => handleDelete(e.id)}
                            fmtAmount={fmtAmount}
                            isValidating={validateEcriture.isPending}
                          />
                        ))}
                      </>
                    )}
                  </>
                );
              })()}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Ecriture Row with expandable detail ──

function EcritureRow({
  ecriture,
  isExpanded,
  onToggle,
  onValidate,
  onDelete,
  fmtAmount,
  isValidating,
}: {
  ecriture: EcritureComptableListOut;
  isExpanded: boolean;
  onToggle: () => void;
  onValidate: () => void;
  onDelete: () => void;
  fmtAmount: (v: string) => string;
  isValidating: boolean;
}) {
  const { data: detail } = useEcriture(isExpanded ? ecriture.id : 0);

  return (
    <>
      <tr className="hover:bg-muted/20 transition-colors group">
        <td className="px-2 py-2.5">
          <button onClick={onToggle} className="p-1 rounded hover:bg-muted text-muted-foreground">
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </td>
        <td className="px-4 py-2.5 font-mono font-semibold">{ecriture.numero_piece}</td>
        <td className="px-4 py-2.5 font-mono">{ecriture.journal_code}</td>
        <td className="px-4 py-2.5 text-muted-foreground">{ecriture.date_ecriture}</td>
        <td className="px-4 py-2.5 truncate max-w-[200px]">{ecriture.libelle}</td>
        <td className="px-4 py-2.5 text-right font-mono">{fmtAmount(ecriture.total_debit)}</td>
        <td className="px-4 py-2.5 text-right font-mono">{fmtAmount(ecriture.total_credit)}</td>
        <td className="px-4 py-2.5 text-center">
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[ecriture.status] ?? ""}`}>
            {STATUS_LABELS[ecriture.status] ?? ecriture.status}
          </span>
        </td>
        <td className="px-4 py-2.5 text-right">
          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {ecriture.status === "brouillon" && (
              <>
                <button
                  onClick={onValidate}
                  disabled={isValidating}
                  className="p-1.5 rounded-md hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600 transition-colors"
                  title="Valider"
                >
                  <Check size={13} />
                </button>
                <button
                  onClick={onDelete}
                  className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  title="Supprimer"
                >
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        </td>
      </tr>
      {isExpanded && detail && (
        <tr>
          <td colSpan={10} className="px-6 py-3 bg-muted/20">
            <div className="text-[12px] space-y-1">
              <div className="font-semibold text-foreground mb-2">Lignes de l'écriture :</div>
              <table className="w-full">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="text-left py-1 pr-3">Compte</th>
                    <th className="text-left py-1 pr-3">Intitulé</th>
                    <th className="text-left py-1 pr-3">Tiers</th>
                    <th className="text-left py-1 pr-3">Libellé</th>
                    <th className="text-right py-1 pr-3">Débit</th>
                    <th className="text-right py-1 pr-3">Crédit</th>
                    <th className="text-center py-1">Lettre</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.lignes.map((l) => (
                    <tr key={l.id} className="border-t border-border/30">
                      <td className="py-1 pr-3 font-mono">{l.compte_numero}</td>
                      <td className="py-1 pr-3">{l.compte_intitule}</td>
                      <td className="py-1 pr-3">
                        {l.compte_tiers_intitule ? (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-medium">
                            {l.compte_tiers_numero} — {l.compte_tiers_intitule}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-1 pr-3 text-muted-foreground">{l.libelle || "—"}</td>
                      <td className="py-1 pr-3 text-right font-mono">{fmtAmount(l.debit)}</td>
                      <td className="py-1 pr-3 text-right font-mono">{fmtAmount(l.credit)}</td>
                      <td className="py-1 text-center">
                        {l.lettre ? (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono">
                            {l.lettre}
                          </span>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ── Create Ecriture Form ──

function EcritureForm({
  journaux,
  onClose,
}: {
  journaux: { id: number; code: string; libelle: string }[];
  onClose: () => void;
}) {
  const { data: comptes = [] } = useComptes({ is_active: true });
  const { data: tiers = [] } = useComptesTiers();
  const createEcriture = useCreateEcriture();

  const [journalId, setJournalId] = useState<number>(journaux[0]?.id ?? 0);
  const [dateEcriture, setDateEcriture] = useState(new Date().toISOString().split("T")[0]);
  const [numeroPiece, setNumeroPiece] = useState("");
  const [libelle, setLibelle] = useState("");
  const [lignes, setLignes] = useState<LigneEcritureIn[]>([
    { compte_id: 0, debit: "0", credit: "0" },
    { compte_id: 0, debit: "0", credit: "0" },
  ]);

  const addLigne = () => {
    setLignes((prev) => [...prev, { compte_id: 0, debit: "0", credit: "0" }]);
  };

  const removeLigne = (idx: number) => {
    if (lignes.length <= 2) return;
    setLignes((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateLigne = (idx: number, field: keyof LigneEcritureIn, value: any) => {
    setLignes((prev) =>
      prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l)),
    );
  };

  const totalDebit = lignes.reduce((s, l) => s + parseFloat(l.debit || "0"), 0);
  const totalCredit = lignes.reduce((s, l) => s + parseFloat(l.credit || "0"), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.001;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalId || !libelle.trim()) {
      toast.error("Le journal et le libellé sont requis.");
      return;
    }
    if (!numeroPiece.trim()) {
      toast.error("Le N° de pièce est obligatoire.");
      return;
    }
    if (!isBalanced) {
      toast.error("L'écriture n'est pas équilibrée (Débit ≠ Crédit).");
      return;
    }

    const data: EcritureComptableIn = {
      journal_id: journalId,
      date_ecriture: dateEcriture,
      numero_piece: numeroPiece.trim(),
      libelle: libelle.trim(),
      lignes: lignes.filter((l) => l.compte_id > 0),
    };

    createEcriture.mutate(data, {
      onSuccess: () => { toast.success("Écriture créée"); onClose(); },
      onError: (err: any) => toast.error(err.detail ?? "Erreur lors de la création"),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Nouvelle écriture comptable</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Journal</label>
          <select
            value={journalId}
            onChange={(e) => setJournalId(Number(e.target.value))}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value={0}>-- Sélectionner --</option>
            {journaux.map((j) => (
              <option key={j.id} value={j.id}>{j.code} — {j.libelle}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Date</label>
          <input
            type="date"
            value={dateEcriture}
            onChange={(e) => setDateEcriture(e.target.value)}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">N° Pièce <span className="text-destructive">*</span></label>
          <input
            value={numeroPiece}
            onChange={(e) => setNumeroPiece(e.target.value)}
            placeholder="ex: FA-00013"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Libellé</label>
          <input
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
            placeholder="Description de l'écriture"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {/* Lines */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[13px] font-semibold text-foreground">Lignes</label>
          <button type="button" onClick={addLigne}
            className="text-[12px] text-primary hover:underline flex items-center gap-1">
            <Plus size={12} /> Ajouter une ligne
          </button>
        </div>
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-left px-3 py-2 font-semibold">Compte</th>
                <th className="text-left px-3 py-2 font-semibold">Tiers</th>
                <th className="text-left px-3 py-2 font-semibold">Libellé ligne</th>
                <th className="text-right px-3 py-2 font-semibold w-28">Débit</th>
                <th className="text-right px-3 py-2 font-semibold w-28">Crédit</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {lignes.map((l, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-1.5">
                    <select
                      value={l.compte_id}
                      onChange={(e) => updateLigne(idx, "compte_id", Number(e.target.value))}
                      className="w-full h-[30px] px-2 rounded border border-border bg-background text-[12px] focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value={0}>-- Compte --</option>
                      {comptes.map((c) => (
                        <option key={c.id} value={c.id}>{c.numero} — {c.intitule}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-1.5">
                    {(() => {
                      const selectedCompte = comptes.find((c) => c.id === l.compte_id);
                      const isCollective = selectedCompte && ["401", "411"].includes(selectedCompte.numero);
                      if (!isCollective) return <span className="text-muted-foreground text-[11px]">—</span>;
                      const relevantTiers = tiers.filter((t) => t.compte_collectif_id === selectedCompte.id);
                      return (
                        <select
                          value={l.compte_tiers_id ?? ""}
                          onChange={(e) => updateLigne(idx, "compte_tiers_id", e.target.value ? Number(e.target.value) : null)}
                          className="w-full h-[30px] px-2 rounded border border-border bg-background text-[12px] focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="">-- Tiers --</option>
                          {relevantTiers.map((t) => (
                            <option key={t.id} value={t.id}>{t.numero} — {t.intitule}</option>
                          ))}
                        </select>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      value={l.libelle ?? ""}
                      onChange={(e) => updateLigne(idx, "libelle", e.target.value)}
                      placeholder="Libellé"
                      className="w-full h-[30px] px-2 rounded border border-border bg-background text-[12px] focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={l.debit ?? "0"}
                      onChange={(e) => updateLigne(idx, "debit", e.target.value)}
                      className="w-full h-[30px] px-2 rounded border border-border bg-background text-[12px] text-right font-mono focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={l.credit ?? "0"}
                      onChange={(e) => updateLigne(idx, "credit", e.target.value)}
                      className="w-full h-[30px] px-2 rounded border border-border bg-background text-[12px] text-right font-mono focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </td>
                  <td className="px-1 py-1.5">
                    {lignes.length > 2 && (
                      <button type="button" onClick={() => removeLigne(idx)}
                        className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                        <X size={12} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={`border-t border-border ${
                isBalanced && totalDebit > 0
                  ? "bg-emerald-500/10"
                  : totalDebit + totalCredit > 0
                    ? "bg-red-500/10"
                    : "bg-muted/20"
              }`}>
                <td colSpan={3} className="px-3 py-2 text-right font-semibold">Total</td>
                <td className={`px-3 py-2 text-right font-mono font-semibold ${!isBalanced && totalDebit + totalCredit > 0 ? "text-destructive" : ""}`}>{totalDebit.toFixed(3)}</td>
                <td className={`px-3 py-2 text-right font-mono font-semibold ${!isBalanced && totalDebit + totalCredit > 0 ? "text-destructive" : ""}`}>{totalCredit.toFixed(3)}</td>
                <td className="px-3 py-2 text-center">
                  {totalDebit + totalCredit > 0 && (
                    isBalanced
                      ? <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Équilibré ✓</span>
                      : <span className="text-[11px] text-destructive font-semibold">Écart: {Math.abs(totalDebit - totalCredit).toFixed(3)}</span>
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {!isBalanced && totalDebit + totalCredit > 0 && (
          <p className="text-[12px] text-destructive font-medium">
            Écart : {Math.abs(totalDebit - totalCredit).toFixed(3)} — L'écriture doit être équilibrée.
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose}
          className="h-[34px] px-4 rounded-lg border border-border text-[13px] font-medium hover:bg-muted transition-colors">
          Annuler
        </button>
        <button type="submit" disabled={createEcriture.isPending || !isBalanced || totalDebit + totalCredit <= 0}
          className="h-[34px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-2">
          {createEcriture.isPending && <Loader2 size={14} className="animate-spin" />}
          Créer l'écriture
        </button>
      </div>
    </form>
  );
}
