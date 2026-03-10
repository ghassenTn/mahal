/**
 * OpenRegisterScreen — Full-page gate that blocks POS access until a cash
 * session is opened.  When the user lands on the POS and no session exists,
 * this screen is shown instead of the product grid + ticket.
 *
 * Once a session is opened (or if one already exists), the parent renders
 * the normal POS interface.
 */
import { useState, useEffect } from "react";
import {
  Loader2,
  DoorOpen,
  Banknote,
  Clock,
  User,
  Store,
  AlertCircle,
} from "lucide-react";
import {
  useActiveSession,
  useOpenSession,
  useAccounts,
  type CashSession,
} from "@/hooks/use-treasury";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

function fmt(v: string | number) {
  return Number(v).toLocaleString("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

interface OpenRegisterScreenProps {
  /** Called when session is confirmed open — parent switches to POS view */
  onSessionReady: (session: CashSession) => void;
}

export function OpenRegisterScreen({ onSessionReady }: OpenRegisterScreenProps) {
  const { user } = useAuth();
  const { data: activeSession, isLoading: sessionLoading, isError, error } = useActiveSession();
  const { data: cashAccounts = [], isLoading: accountsLoading } = useAccounts({
    type: "cash",
    active: true,
  });
  const openSession = useOpenSession();

  const [accountId, setAccountId] = useState<number | "">(""); 
  const [openingAmount, setOpeningAmount] = useState("");
  const [notes, setNotes] = useState("");

  // Auto-select the first (or default) cash account
  useEffect(() => {
    if (cashAccounts.length > 0 && accountId === "") {
      const defaultAccount = cashAccounts.find((a) => a.is_default) ?? cashAccounts[0];
      setAccountId(defaultAccount.id);
    }
  }, [cashAccounts, accountId]);

  // If an active session already exists, signal parent immediately
  useEffect(() => {
    if (activeSession) {
      onSessionReady(activeSession);
    }
  }, [activeSession, onSessionReady]);

  const isLoading = sessionLoading || accountsLoading;

  // Still checking …
  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 size={28} className="animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Vérification de la caisse…</p>
        </div>
      </div>
    );
  }

  // Session already open — parent should render POS, but just in case show
  // a brief transition
  if (activeSession) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 size={28} className="animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Chargement du point de vente…</p>
        </div>
      </div>
    );
  }

  // No cash accounts — admin needs to configure first
  if (cashAccounts.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center max-w-sm">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <AlertCircle size={28} className="text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-1">Aucune caisse configurée</h2>
            <p className="text-sm text-muted-foreground">
              Veuillez configurer un compte de caisse dans la section Trésorerie avant de pouvoir utiliser le point de vente.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const selectedAccount = cashAccounts.find((a) => a.id === Number(accountId));
  const now = new Date();

  const handleOpen = () => {
    if (!accountId) {
      toast.error("Sélectionnez un compte caisse");
      return;
    }

    openSession.mutate(
      {
        account_id: Number(accountId),
        opening_amount: Number(openingAmount) || 0,
        notes: notes.trim(),
      },
      {
        onSuccess: (session) => {
          toast.success("Caisse ouverte avec succès");
          onSessionReady(session);
        },
        onError: (err) => {
          toast.error(err.message || "Erreur lors de l'ouverture de la caisse");
        },
      },
    );
  };

  return (
    <div className="h-full flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Card */}
        <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden">
          {/* Header */}
          <div className="bg-primary/5 border-b border-border px-8 py-6">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Banknote size={24} className="text-primary" />
              </div>
            </div>
            <h1 className="text-xl font-bold text-foreground text-center">
              Ouverture de la caisse
            </h1>
            <p className="text-sm text-muted-foreground text-center mt-1">
              Comptez les espèces dans le tiroir-caisse et saisissez le montant pour démarrer.
            </p>
          </div>

          {/* Info fields */}
          <div className="px-8 py-6 space-y-5">
            {/* Read-only context */}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-muted/40 border border-border">
                <Store size={16} className="text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-medium text-muted-foreground tracking-wider">
                    Caisse
                  </div>
                  <div className="text-sm font-semibold text-foreground truncate">
                    {selectedAccount?.name ?? "—"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-muted/40 border border-border">
                <User size={16} className="text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-medium text-muted-foreground tracking-wider">
                    Caissier
                  </div>
                  <div className="text-sm font-semibold text-foreground truncate">
                    {user?.username ?? "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Date/time auto */}
            <div className="flex items-center gap-2.5 p-3 rounded-lg bg-muted/40 border border-border">
              <Clock size={16} className="text-muted-foreground shrink-0" />
              <div>
                <div className="text-[10px] uppercase font-medium text-muted-foreground tracking-wider">
                  Date et heure d'ouverture
                </div>
                <div className="text-sm font-semibold text-foreground tabular-nums">
                  {now.toLocaleDateString("fr-TN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  — {now.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>

            {/* Cash account selector (if multiple) */}
            {cashAccounts.length > 1 && (
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  Compte caisse
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                >
                  {cashAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.is_default ? " (Par défaut)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Opening amount — THE key field */}
            <div>
              <label className="text-xs font-medium text-foreground mb-1.5 block">
                Fond de caisse (Solde d'ouverture) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={openingAmount}
                  onChange={(e) => setOpeningAmount(e.target.value)}
                  placeholder="0.000"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleOpen();
                  }}
                  className="w-full rounded-lg border border-border bg-background pl-4 pr-12 py-3 text-lg font-semibold tabular-nums focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  DT
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Comptez les espèces présentes dans le tiroir-caisse et saisissez le montant exact.
              </p>
            </div>

            {/* Notes (optional) */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                Notes (facultatif)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes d'ouverture…"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
              />
            </div>
          </div>

          {/* Footer — Action */}
          <div className="px-8 py-5 bg-muted/20 border-t border-border">
            <button
              onClick={handleOpen}
              disabled={openSession.isPending}
              className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl text-base font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-sm"
            >
              {openSession.isPending ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <DoorOpen size={18} />
              )}
              Ouvrir la caisse
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
