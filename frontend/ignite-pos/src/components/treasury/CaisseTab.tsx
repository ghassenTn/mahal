/**
 * CaisseTab — Cash session management.
 * Open / close sessions, record cash movements (in/out), and view
 * discrepancies (Ticket Z).
 */
import { useState } from "react";
import {
  Loader2,
  Plus,
  X,
  DoorOpen,
  DoorClosed,
  ArrowUpCircle,
  ArrowDownCircle,
  AlertTriangle,
  Check,
  Clock,
  ChevronDown,
  ChevronRight,
  Banknote,
} from "lucide-react";
import {
  useSessions,
  useActiveSession,
  useOpenSession,
  useCloseSession,
  useCreateMovement,
  useAccounts,
  type CashSession,
  type CashSessionListItem,
  type CashMovement,
} from "@/hooks/use-treasury";
import { toast } from "sonner";

function fmt(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("fr-TN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ── Open Session Dialog ───────────────────────────────────── */
function OpenSessionDialog({
  cashAccounts,
  onOpen,
  isLoading,
  onClose,
}: {
  cashAccounts: { id: number; name: string }[];
  onOpen: (accountId: number, amount: number, notes: string) => void;
  isLoading: boolean;
  onClose: () => void;
}) {
  const [accountId, setAccountId] = useState(cashAccounts[0]?.id ?? 0);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground">Ouvrir une session de caisse</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Compte caisse</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {cashAccounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Fond de caisse (DT)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.000"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes facultatives…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={() => onOpen(accountId, Number(amount) || 0, notes)}
            disabled={isLoading || !accountId}
            className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            <DoorOpen size={14} />
            Ouvrir
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Close Session Dialog ──────────────────────────────────── */
function CloseSessionDialog({
  session,
  onConfirm,
  isLoading,
  onClose,
}: {
  session: CashSession;
  onConfirm: (counted: number, notes: string) => void;
  isLoading: boolean;
  onClose: () => void;
}) {
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");

  const expected = Number(session.expected_amount);
  const countedNum = Number(counted) || 0;
  const discrepancy = countedNum - expected;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground">Fermer la session — Ticket Z</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        {/* Summary */}
        <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Fond de caisse</span>
            <span className="tabular-nums">{fmt(session.opening_amount)} DT</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Ventes espèces</span>
            <span className="tabular-nums text-emerald-600">+{fmt(session.total_sales_cash)} DT</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Entrées manuelles</span>
            <span className="tabular-nums text-emerald-600">+{fmt(session.total_movements_in)} DT</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Sorties manuelles</span>
            <span className="tabular-nums text-destructive">-{fmt(session.total_movements_out)} DT</span>
          </div>
          <div className="h-px bg-border my-1" />
          <div className="flex justify-between font-semibold">
            <span>Montant théorique</span>
            <span className="tabular-nums">{fmt(expected)} DT</span>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Montant réel comptée (DT) *
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={counted}
              onChange={(e) => setCounted(e.target.value)}
              placeholder="0.000"
              autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
            />
          </div>

          {counted && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium ${
              discrepancy === 0
                ? "bg-emerald-500/10 text-emerald-600"
                : discrepancy < 0
                ? "bg-destructive/10 text-destructive"
                : "bg-amber-500/10 text-amber-600"
            }`}>
              {discrepancy === 0 ? (
                <><Check size={14} /> Caisse exacte</>
              ) : discrepancy < 0 ? (
                <><AlertTriangle size={14} /> Écart: {fmt(discrepancy)} DT (manquant)</>
              ) : (
                <><AlertTriangle size={14} /> Écart: +{fmt(discrepancy)} DT (excédent)</>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes de clôture…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={() => onConfirm(countedNum, notes)}
            disabled={isLoading || !counted}
            className="px-4 py-2 rounded-md text-sm font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            <DoorClosed size={14} />
            Fermer la session
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Movement Dialog ───────────────────────────────────────── */
function MovementDialog({
  sessionId,
  onClose,
}: {
  sessionId: number;
  onClose: () => void;
}) {
  const [type, setType] = useState<"in" | "out">("out");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const createMovement = useCreateMovement();

  const handleSubmit = () => {
    if (!amount || Number(amount) <= 0) {
      toast.error("Montant invalide");
      return;
    }
    if (!reason.trim()) {
      toast.error("Motif obligatoire");
      return;
    }
    createMovement.mutate(
      { sessionId, data: { movement_type: type, amount: Number(amount), reason: reason.trim() } },
      {
        onSuccess: () => {
          toast.success(type === "in" ? "Entrée de caisse enregistrée" : "Sortie de caisse enregistrée");
          onClose();
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-foreground">Mouvement de caisse</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          {/* Type toggle */}
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => setType("in")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
                type === "in"
                  ? "bg-emerald-500/10 text-emerald-600 border-r border-border"
                  : "text-muted-foreground hover:bg-muted border-r border-border"
              }`}
            >
              <ArrowUpCircle size={14} /> Entrée
            </button>
            <button
              onClick={() => setType("out")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
                type === "out"
                  ? "bg-destructive/10 text-destructive"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <ArrowDownCircle size={14} /> Sortie
            </button>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Montant (DT)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.000"
              autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Motif *</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Ftour, livraison, change…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={createMovement.isPending}
            className={`px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 transition-colors flex items-center gap-2 ${
              type === "in"
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "bg-destructive text-destructive-foreground hover:bg-destructive/90"
            }`}
          >
            {createMovement.isPending && <Loader2 size={14} className="animate-spin" />}
            Confirmer
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Session Detail (expanded row) ─────────────────────────── */
function SessionDetail({ session }: { session: CashSession }) {
  return (
    <div className="px-4 py-3 space-y-3 bg-muted/20 border-t border-border">
      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div>
          <div className="text-[11px] text-muted-foreground">Fond</div>
          <div className="font-medium tabular-nums">{fmt(session.opening_amount)} DT</div>
        </div>
        <div>
          <div className="text-[11px] text-muted-foreground">Ventes espèces</div>
          <div className="font-medium tabular-nums text-emerald-600">+{fmt(session.total_sales_cash)} DT</div>
        </div>
        <div>
          <div className="text-[11px] text-muted-foreground">Entrées</div>
          <div className="font-medium tabular-nums text-emerald-600">+{fmt(session.total_movements_in)} DT</div>
        </div>
        <div>
          <div className="text-[11px] text-muted-foreground">Sorties</div>
          <div className="font-medium tabular-nums text-destructive">-{fmt(session.total_movements_out)} DT</div>
        </div>
      </div>

      {/* Expected vs counted */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-[11px] text-muted-foreground">Théorique</div>
          <div className="font-semibold tabular-nums">{fmt(session.expected_amount)} DT</div>
        </div>
        {session.counted_amount !== null && (
          <div>
            <div className="text-[11px] text-muted-foreground">Compté</div>
            <div className="font-semibold tabular-nums">{fmt(session.counted_amount)} DT</div>
          </div>
        )}
        {session.status === "closed" && (
          <div>
            <div className="text-[11px] text-muted-foreground">Écart</div>
            <div className={`font-semibold tabular-nums ${
              Number(session.discrepancy) === 0
                ? "text-emerald-600"
                : Number(session.discrepancy) < 0
                ? "text-destructive"
                : "text-amber-600"
            }`}>
              {Number(session.discrepancy) >= 0 ? "+" : ""}{fmt(session.discrepancy)} DT
            </div>
          </div>
        )}
      </div>

      {/* Movements */}
      {session.movements && session.movements.length > 0 && (
        <div>
          <div className="text-[11px] font-medium text-muted-foreground mb-2">Mouvements manuels</div>
          <div className="space-y-1">
            {session.movements.map((m) => (
              <div key={m.id} className="flex items-center gap-2 text-xs py-1.5 px-2 rounded bg-background border border-border">
                {m.movement_type === "in" ? (
                  <ArrowUpCircle size={12} className="text-emerald-600 shrink-0" />
                ) : (
                  <ArrowDownCircle size={12} className="text-destructive shrink-0" />
                )}
                <span className="flex-1 truncate text-muted-foreground">{m.reason}</span>
                <span className={`tabular-nums font-medium ${m.movement_type === "in" ? "text-emerald-600" : "text-destructive"}`}>
                  {m.movement_type === "in" ? "+" : "-"}{fmt(m.amount)} DT
                </span>
                <span className="text-muted-foreground/60">{fmtDateTime(m.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {session.notes && (
        <div className="text-xs text-muted-foreground italic">Notes: {session.notes}</div>
      )}
    </div>
  );
}

/* ── Main CaisseTab ────────────────────────────────────────── */
export function CaisseTab() {
  const { data: cashAccounts = [] } = useAccounts({ type: "cash", active: true });
  const { data: activeSession, isLoading: activeLoading } = useActiveSession();
  const { data: sessions = [], isLoading: sessionsLoading } = useSessions();
  const openSession = useOpenSession();
  const closeSession = useCloseSession();

  const [showOpenDialog, setShowOpenDialog] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [showMovementDialog, setShowMovementDialog] = useState(false);
  const [expandedSession, setExpandedSession] = useState<number | null>(null);

  const handleOpenSession = (accountId: number, amount: number, notes: string) => {
    openSession.mutate(
      { account_id: accountId, opening_amount: amount, notes },
      {
        onSuccess: () => {
          toast.success("Session de caisse ouverte");
          setShowOpenDialog(false);
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const handleCloseSession = (counted: number, notes: string) => {
    if (!activeSession) return;
    closeSession.mutate(
      { sessionId: activeSession.id, data: { counted_amount: counted, notes } },
      {
        onSuccess: () => {
          toast.success("Session clôturée avec succès");
          setShowCloseDialog(false);
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const isLoading = activeLoading || sessionsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-1">
      {/* Active session banner */}
      {activeSession ? (
        <div className="rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-sm font-semibold text-foreground">Session en cours</span>
              <span className="text-xs text-muted-foreground">
                — {activeSession.account_name} · ouvert par {activeSession.opened_by_name}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">{fmtDateTime(activeSession.opened_at)}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="rounded-lg bg-background border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Fond</div>
              <div className="text-sm font-semibold tabular-nums">{fmt(activeSession.opening_amount)} DT</div>
            </div>
            <div className="rounded-lg bg-background border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Ventes espèces</div>
              <div className="text-sm font-semibold tabular-nums text-emerald-600">+{fmt(activeSession.total_sales_cash)} DT</div>
            </div>
            <div className="rounded-lg bg-background border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Mouvements</div>
              <div className="text-sm font-semibold tabular-nums">
                <span className="text-emerald-600">+{fmt(activeSession.total_movements_in)}</span>
                {" / "}
                <span className="text-destructive">-{fmt(activeSession.total_movements_out)}</span>
              </div>
            </div>
            <div className="rounded-lg bg-background border border-border p-3">
              <div className="text-[11px] text-muted-foreground">Théorique</div>
              <div className="text-sm font-bold tabular-nums">{fmt(activeSession.expected_amount)} DT</div>
            </div>
          </div>

          {/* Movements list */}
          {activeSession.movements && activeSession.movements.length > 0 && (
            <div className="mb-4">
              <div className="text-xs font-medium text-muted-foreground mb-2">Mouvements manuels</div>
              <div className="space-y-1">
                {activeSession.movements.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 text-xs py-1.5 px-2 rounded bg-background border border-border">
                    {m.movement_type === "in" ? (
                      <ArrowUpCircle size={12} className="text-emerald-600 shrink-0" />
                    ) : (
                      <ArrowDownCircle size={12} className="text-destructive shrink-0" />
                    )}
                    <span className="flex-1 truncate">{m.reason}</span>
                    <span className={`tabular-nums font-medium ${m.movement_type === "in" ? "text-emerald-600" : "text-destructive"}`}>
                      {m.movement_type === "in" ? "+" : "-"}{fmt(m.amount)} DT
                    </span>
                    <span className="text-muted-foreground/60">{fmtDateTime(m.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setShowMovementDialog(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-background border border-border text-foreground hover:bg-muted transition-colors"
            >
              <ArrowDownCircle size={14} /> Entrée / Sortie
            </button>
            <button
              onClick={() => setShowCloseDialog(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
            >
              <DoorClosed size={14} /> Fermer la caisse
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-border border-dashed bg-muted/20 p-8 flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
            <Banknote size={24} className="text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">Aucune session ouverte</p>
            <p className="text-xs text-muted-foreground mt-1">
              Ouvrez une session de caisse pour commencer à enregistrer les ventes
            </p>
          </div>
          <button
            onClick={() => setShowOpenDialog(true)}
            disabled={cashAccounts.length === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <DoorOpen size={14} /> Ouvrir la caisse
          </button>
        </div>
      )}

      {/* Sessions history */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Historique des sessions</h3>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Aucune session enregistrée</p>
        ) : (
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground"></th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Compte</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Caissier</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Ouverture</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Fond</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Théorique</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Écart</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-muted-foreground">Statut</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => {
                  const isExpanded = expandedSession === s.id;
                  const discrepancy = Number(s.discrepancy);
                  return (
                    <SessionRow
                      key={s.id}
                      session={s}
                      isExpanded={isExpanded}
                      onToggle={() => setExpandedSession(isExpanded ? null : s.id)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dialogs */}
      {showOpenDialog && (
        <OpenSessionDialog
          cashAccounts={cashAccounts}
          onOpen={handleOpenSession}
          isLoading={openSession.isPending}
          onClose={() => setShowOpenDialog(false)}
        />
      )}
      {showCloseDialog && activeSession && (
        <CloseSessionDialog
          session={activeSession}
          onConfirm={handleCloseSession}
          isLoading={closeSession.isPending}
          onClose={() => setShowCloseDialog(false)}
        />
      )}
      {showMovementDialog && activeSession && (
        <MovementDialog
          sessionId={activeSession.id}
          onClose={() => setShowMovementDialog(false)}
        />
      )}
    </div>
  );
}

/* ── Session Row (expandable) ──────────────────────────────── */
function SessionRow({
  session,
  isExpanded,
  onToggle,
}: {
  session: CashSessionListItem;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const { data: detail } = useActiveSession(); // We'll use the session selector for detail
  const discrepancy = Number(session.discrepancy);

  // Lazy-load detail on expand
  const [loadedDetail, setLoadedDetail] = useState<CashSession | null>(null);

  return (
    <>
      <tr
        className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
        onClick={onToggle}
      >
        <td className="px-3 py-2.5">
          {isExpanded ? (
            <ChevronDown size={12} className="text-muted-foreground" />
          ) : (
            <ChevronRight size={12} className="text-muted-foreground" />
          )}
        </td>
        <td className="px-3 py-2.5 font-medium">{session.account_name}</td>
        <td className="px-3 py-2.5 text-muted-foreground">{session.opened_by_name ?? "—"}</td>
        <td className="px-3 py-2.5 text-muted-foreground">{fmtDateTime(session.opened_at)}</td>
        <td className="px-3 py-2.5 text-right tabular-nums">{fmt(session.opening_amount)}</td>
        <td className="px-3 py-2.5 text-right tabular-nums font-medium">{fmt(session.expected_amount)}</td>
        <td className={`px-3 py-2.5 text-right tabular-nums font-medium ${
          discrepancy === 0
            ? "text-emerald-600"
            : discrepancy < 0
            ? "text-destructive"
            : "text-amber-600"
        }`}>
          {session.status === "closed"
            ? `${discrepancy >= 0 ? "+" : ""}${fmt(discrepancy)}`
            : "—"}
        </td>
        <td className="px-3 py-2.5 text-center">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
            session.status === "open"
              ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
              : "bg-muted text-muted-foreground border border-border"
          }`}>
            {session.status === "open" ? (
              <><Clock size={10} /> Ouverte</>
            ) : (
              <><Check size={10} /> Fermée</>
            )}
          </span>
        </td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={8} className="p-0">
            <SessionDetailLazy sessionId={session.id} />
          </td>
        </tr>
      )}
    </>
  );
}

/* Lazy-loaded session detail */
import { useSession } from "@/hooks/use-treasury";

function SessionDetailLazy({ sessionId }: { sessionId: number }) {
  const { data: session, isLoading } = useSession(sessionId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 size={16} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) return null;
  return <SessionDetail session={session} />;
}
