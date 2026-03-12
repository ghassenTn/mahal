/**
 * RapprochementTab — Bank reconciliation management.
 *
 * Workflow:
 *   1. Accountant selects bank account (51x leaf only), enters "Solde Final du Relevé" from paper statement.
 *   2. App shows all un-reconciled lines — accountant checks them off (pointage).
 *   3. Real-time calculation:
 *        Solde Pointé = Solde Comptable − Σ(non-pointed lines net)
 *        Écart        = Solde du Relevé − Solde Pointé
 *   4. Can only close ("Clôturer") when Écart == 0 (Solde Pointé == Solde Relevé).
 */
import { useState, useMemo } from "react";
import { Plus, Eye, X, Loader2, Check, Lock, ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  useComptes,
  useRapprochements,
  useRapprochement,
  useCreateRapprochement,
  useLignesRapprochement,
  usePointerLigne,
  useCloturerRapprochement,
  type RapprochementBancaireIn,
  type RapprochementBancaireOut,
  type LigneRapprochementOut,
  type CompteGeneral,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";

export function RapprochementTab() {
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedBanque, setSelectedBanque] = useState<number | undefined>();

  const { data: comptesBanque = [] } = useComptes({ classe: "5", is_active: true });

  // Only leaf bank accounts (51x) — exclude caisse (53x) and parent accounts
  const bankAccounts = useMemo(() => {
    const banque51 = comptesBanque.filter(c => c.numero.startsWith("51"));
    // Leaf = no other account's numero starts with mine
    return banque51.filter(c =>
      !comptesBanque.some(other => other.id !== c.id && other.numero.startsWith(c.numero))
    );
  }, [comptesBanque]);

  const { data: rapprochements = [], isLoading } = useRapprochements(selectedBanque);

  const STATUS_LABELS: Record<string, string> = {
    en_cours: "En cours",
    cloture: "Clôturé",
  };

  const STATUS_COLORS: Record<string, string> = {
    en_cours: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
    cloture: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  };

  const fmtAmount = (v: string) => {
    const n = parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  if (selectedId) {
    return (
      <RapprochementDetail
        rapprochementId={selectedId}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Rapprochement Bancaire</h2>
        <button
          onClick={() => setShowForm(true)}
          className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={14} /> Nouveau rapprochement
        </button>
      </div>

      {/* Filter by bank account */}
      <div className="flex items-center gap-2">
        <select
          value={selectedBanque ?? ""}
          onChange={(e) => setSelectedBanque(e.target.value ? Number(e.target.value) : undefined)}
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Tous les comptes bancaires</option>
          {bankAccounts.map((c) => (
            <option key={c.id} value={c.id}>{c.numero} — {c.intitule}</option>
          ))}
        </select>
      </div>

      {/* Form */}
      {showForm && (
        <RapprochementForm
          comptesBanque={bankAccounts}
          onClose={() => setShowForm(false)}
        />
      )}

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : rapprochements.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucun rapprochement trouvé.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Compte</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Période</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Solde relevé</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Solde pointé</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Écart</th>
                <th className="text-center px-4 py-2.5 font-semibold text-foreground">Statut</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {rapprochements.map((r) => {
                const ecart = parseFloat(r.ecart);
                return (
                  <tr key={r.id} className="hover:bg-muted/20 transition-colors group">
                    <td className="px-4 py-2.5">
                      <span className="font-mono">{r.compte_banque_numero}</span>
                      <span className="text-muted-foreground ml-1.5 text-[12px]">{r.compte_banque_intitule}</span>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {r.date_debut} → {r.date_fin}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{fmtAmount(r.solde_releve)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-blue-600 dark:text-blue-400">{fmtAmount(r.solde_pointe)}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold ${
                      Math.abs(ecart) < 0.001
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}>
                      {fmtAmount(r.ecart)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[r.status] ?? ""}`}>
                        {STATUS_LABELS[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => setSelectedId(r.id)}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors opacity-0 group-hover:opacity-100"
                        title="Voir détail"
                      >
                        <Eye size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Create Rapprochement Form ──

function RapprochementForm({
  comptesBanque,
  onClose,
}: {
  comptesBanque: CompteGeneral[];
  onClose: () => void;
}) {
  const createRapprochement = useCreateRapprochement();
  const [compteBanqueId, setCompteBanqueId] = useState<number>(comptesBanque[0]?.id ?? 0);
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [soldeReleve, setSoldeReleve] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compteBanqueId || !dateDebut || !dateFin || !soldeReleve) {
      toast.error("Tous les champs obligatoires doivent être remplis.");
      return;
    }

    const data: RapprochementBancaireIn = {
      compte_banque_id: compteBanqueId,
      date_debut: dateDebut,
      date_fin: dateFin,
      solde_releve: soldeReleve,
      notes,
    };

    createRapprochement.mutate(data, {
      onSuccess: () => { toast.success("Rapprochement créé"); onClose(); },
      onError: (e: any) => toast.error(e.detail ?? "Erreur"),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Nouveau rapprochement</h3>
        <button type="button" onClick={onClose} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
          <X size={14} />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Compte bancaire</label>
          <select
            value={compteBanqueId}
            onChange={(e) => setCompteBanqueId(Number(e.target.value))}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value={0}>-- Sélectionner --</option>
            {comptesBanque.map((c) => (
              <option key={c.id} value={c.id}>{c.numero} — {c.intitule}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Solde final du relevé bancaire</label>
          <input
            type="number"
            step="0.001"
            value={soldeReleve}
            onChange={(e) => setSoldeReleve(e.target.value)}
            placeholder="Ex: 15400.000"
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] text-right font-mono focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Date début</label>
          <input
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold text-foreground mb-1 block">Date fin</label>
          <input
            type="date"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>
      <div>
        <label className="text-[13px] font-semibold text-foreground mb-1 block">Notes</label>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes optionnelles..."
          className="w-full h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose}
          className="h-[34px] px-4 rounded-lg border border-border text-[13px] font-medium hover:bg-muted transition-colors">
          Annuler
        </button>
        <button type="submit" disabled={createRapprochement.isPending}
          className="h-[34px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-2">
          {createRapprochement.isPending && <Loader2 size={14} className="animate-spin" />}
          Créer
        </button>
      </div>
    </form>
  );
}

// ── Rapprochement Detail View (pointage) ──

function RapprochementDetail({
  rapprochementId,
  onBack,
}: {
  rapprochementId: number;
  onBack: () => void;
}) {
  const { data: rapprochement, isLoading: rLoading } = useRapprochement(rapprochementId);
  const { data: lignes = [], isLoading: lLoading } = useLignesRapprochement(rapprochementId);
  const pointerLigne = usePointerLigne();
  const cloturer = useCloturerRapprochement();

  const fmtAmount = (v: string | number) => {
    const n = typeof v === "number" ? v : parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  // Compute stats from the lines
  const stats = useMemo(() => {
    const pointed = lignes.filter((l) => l.is_pointe);
    const nonPointed = lignes.filter((l) => !l.is_pointe);
    return {
      totalLines: lignes.length,
      pointedCount: pointed.length,
      nonPointedCount: nonPointed.length,
    };
  }, [lignes]);

  const handlePointer = (ligne: LigneRapprochementOut) => {
    pointerLigne.mutate(
      {
        rapprochementId,
        ligneEcritureId: ligne.ligne_ecriture_id,
        isPointe: !ligne.is_pointe,
      },
      {
        onError: (e: any) => toast.error(e.detail ?? "Erreur"),
      },
    );
  };

  const handleCloturer = () => {
    cloturer.mutate(rapprochementId, {
      onSuccess: () => toast.success("Rapprochement clôturé avec succès"),
      onError: (e: any) => toast.error(e.detail ?? "Erreur lors de la clôture"),
    });
  };

  if (rLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!rapprochement) return null;

  const isClosed = rapprochement.status === "cloture";
  const ecart = parseFloat(rapprochement.ecart);
  const isBalanced = Math.abs(ecart) < 0.001;
  const soldePointe = parseFloat(rapprochement.solde_pointe);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-[30px] px-3 rounded-md border border-border text-[12px] font-medium hover:bg-muted transition-colors flex items-center gap-1"
          >
            <ArrowLeft size={12} /> Retour
          </button>
          <h2 className="text-lg font-semibold text-foreground">
            Rapprochement — {rapprochement.compte_banque_numero}
            <span className="text-muted-foreground text-[13px] font-normal ml-1.5">
              {rapprochement.compte_banque_intitule}
            </span>
          </h2>
          <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
            isClosed
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
          }`}>
            {isClosed ? "Clôturé" : "En cours"}
          </span>
        </div>
        {!isClosed && (
          <button
            onClick={handleCloturer}
            disabled={cloturer.isPending || !isBalanced}
            title={isBalanced ? "Clôturer le rapprochement" : "L'écart doit être à 0 pour clôturer"}
            className="h-[34px] px-3.5 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 shadow-sm"
          >
            {cloturer.isPending ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
            Clôturer
          </button>
        )}
      </div>

      {/* Summary cards — 5 cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-card border border-border rounded-lg px-4 py-3">
          <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Période</div>
          <div className="text-[13px] font-semibold text-foreground mt-1">{rapprochement.date_debut} → {rapprochement.date_fin}</div>
        </div>
        <div className="bg-card border border-border rounded-lg px-4 py-3">
          <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Solde du Relevé</div>
          <div className="text-[15px] font-semibold text-foreground mt-1 font-mono">{fmtAmount(rapprochement.solde_releve)}</div>
        </div>
        <div className="bg-card border border-border rounded-lg px-4 py-3">
          <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Solde Comptable</div>
          <div className="text-[15px] font-semibold text-foreground mt-1 font-mono">{fmtAmount(rapprochement.solde_comptable)}</div>
        </div>
        <div className="bg-card border border-border rounded-lg px-4 py-3">
          <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Solde Pointé</div>
          <div className="text-[15px] font-semibold text-blue-600 dark:text-blue-400 mt-1 font-mono">{fmtAmount(soldePointe)}</div>
        </div>
        <div className={`border rounded-lg px-4 py-3 ${
          isBalanced
            ? "bg-emerald-500/5 border-emerald-500/30"
            : "bg-red-500/5 border-red-500/30"
        }`}>
          <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1">
            Écart
            {isBalanced
              ? <CheckCircle2 size={11} className="text-emerald-600 dark:text-emerald-400" />
              : <AlertTriangle size={11} className="text-red-600 dark:text-red-400" />
            }
          </div>
          <div className={`text-[15px] font-bold mt-1 font-mono ${
            isBalanced
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-red-600 dark:text-red-400"
          }`}>
            {fmtAmount(rapprochement.ecart)}
          </div>
        </div>
      </div>

      {/* Pointage counters */}
      {!lLoading && (
        <div className="flex items-center gap-4 text-[12px] text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">{stats.pointedCount}</span>/{stats.totalLines} lignes pointées
          </span>
          {stats.nonPointedCount > 0 && (
            <span className="text-amber-600 dark:text-amber-400">
              {stats.nonPointedCount} ligne{stats.nonPointedCount > 1 ? "s" : ""} en suspens
            </span>
          )}
        </div>
      )}

      {/* Lines table */}
      {lLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={16} className="animate-spin text-muted-foreground" />
        </div>
      ) : lignes.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucune ligne à rapprocher pour ce compte sur cette période.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-center px-3 py-2.5 font-semibold text-foreground w-12">Pointé</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Date</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">N° Pièce</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Libellé</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Débit</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Crédit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {lignes.map((l) => {
                const isPointé = l.is_pointe;
                return (
                  <tr
                    key={l.id}
                    className={`transition-colors ${
                      isPointé
                        ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                        : "hover:bg-muted/20"
                    }`}
                  >
                    <td className="px-3 py-2 text-center">
                      {isClosed ? (
                        isPointé ? (
                          <Check size={14} className="inline text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )
                      ) : (
                        <button
                          onClick={() => handlePointer(l)}
                          disabled={pointerLigne.isPending}
                          className={`w-5 h-5 rounded border flex items-center justify-center transition-colors mx-auto ${
                            isPointé
                              ? "bg-emerald-500 border-emerald-500"
                              : "border-border hover:border-foreground"
                          }`}
                        >
                          {isPointé && <Check size={12} className="text-white" />}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{l.date_ecriture}</td>
                    <td className="px-4 py-2 font-mono text-[12px] text-muted-foreground">{l.numero_piece}</td>
                    <td className="px-4 py-2 truncate max-w-[250px]">{l.libelle}</td>
                    <td className="px-4 py-2 text-right font-mono">
                      {parseFloat(l.debit) > 0 ? fmtAmount(l.debit) : ""}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">
                      {parseFloat(l.credit) > 0 ? fmtAmount(l.credit) : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
