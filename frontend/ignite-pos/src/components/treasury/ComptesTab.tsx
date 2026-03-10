/**
 * ComptesTab — Financial accounts + fund transfers management.
 */
import { useState } from "react";
import {
  Loader2,
  Plus,
  X,
  Pencil,
  Trash2,
  ArrowRight,
  Landmark,
  Banknote,
  CreditCard,
  Wallet,
  ArrowRightLeft,
  ToggleLeft,
  ToggleRight,
  Check,
} from "lucide-react";
import {
  useAccounts,
  useCreateAccount,
  useUpdateAccount,
  useDeleteAccount,
  useTransfers,
  useCreateTransfer,
  type FinancialAccount,
  type FinancialAccountIn,
  type FinancialAccountUpdateIn,
  type FundTransfer,
  type FundTransferIn,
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

const ACCOUNT_ICON: Record<string, typeof Banknote> = {
  cash: Banknote,
  bank: Landmark,
  intermediate: CreditCard,
};

const ACCOUNT_LABEL: Record<string, string> = {
  cash: "Espèces",
  bank: "Banque",
  intermediate: "Intermédiaire",
};

/* ── Account Form Dialog ────────────────────────────────────── */
function AccountFormDialog({
  account,
  onSave,
  isLoading,
  onClose,
}: {
  account?: FinancialAccount;
  onSave: (data: FinancialAccountIn | FinancialAccountUpdateIn) => void;
  isLoading: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState(account?.name ?? "");
  const [accountType, setAccountType] = useState(account?.account_type ?? "bank");
  const [initialBalance, setInitialBalance] = useState(account?.initial_balance ?? "0");
  const [isDefault, setIsDefault] = useState(account?.is_default ?? false);
  const [notes, setNotes] = useState(account?.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error("Nom obligatoire"); return; }

    if (account) {
      // Update
      const data: FinancialAccountUpdateIn = {
        name: name.trim(),
        notes: notes.trim(),
      };
      onSave(data);
    } else {
      // Create
      const data: FinancialAccountIn = {
        name: name.trim(),
        account_type: accountType as "cash" | "bank" | "intermediate",
        initial_balance: Number(initialBalance) || 0,
        is_default: isDefault,
        notes: notes.trim(),
      };
      onSave(data);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">
            {account ? "Modifier le compte" : "Nouveau compte financier"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Nom *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: BIAT, Poste Tunisienne…"
              autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          {!account && (
            <>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Type</label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="cash">Espèces (Caisse)</option>
                  <option value="bank">Banque</option>
                  <option value="intermediate">Intermédiaire (TPE, etc.)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Solde initial (DT)</label>
                <input
                  type="number"
                  step="0.001"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  placeholder="0.000"
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded border-border"
                />
                <span className="text-sm text-foreground">Compte par défaut</span>
              </label>
            </>
          )}

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes…"
              rows={2}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {isLoading && <Loader2 size={14} className="animate-spin" />}
              {account ? "Enregistrer" : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Transfer Dialog ────────────────────────────────────────── */
function TransferDialog({
  accounts,
  onClose,
}: {
  accounts: FinancialAccount[];
  onClose: () => void;
}) {
  const [sourceId, setSourceId] = useState<number | "">(accounts[0]?.id ?? "");
  const [destId, setDestId] = useState<number | "">(accounts[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const createTransfer = useCreateTransfer();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId || !destId) { toast.error("Sélectionnez les comptes"); return; }
    if (sourceId === destId) { toast.error("Source et destination doivent être différents"); return; }
    if (!amount || Number(amount) <= 0) { toast.error("Montant invalide"); return; }

    createTransfer.mutate(
      {
        source_id: Number(sourceId),
        destination_id: Number(destId),
        amount: Number(amount),
        reference: reference.trim(),
        notes: notes.trim(),
      },
      {
        onSuccess: () => {
          toast.success("Transfert effectué");
          onClose();
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const sourceAccount = accounts.find((a) => a.id === Number(sourceId));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">Transfert de fonds</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">De</label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">— Choisir —</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({ACCOUNT_LABEL[a.account_type]}) — {fmt(a.balance)} DT
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
              <ArrowRight size={14} className="text-muted-foreground" />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Vers</label>
            <select
              value={destId}
              onChange={(e) => setDestId(Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">— Choisir —</option>
              {accounts.filter((a) => a.id !== Number(sourceId)).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({ACCOUNT_LABEL[a.account_type]}) — {fmt(a.balance)} DT
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Montant (DT) *</label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.000"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
            />
            {sourceAccount && amount && Number(amount) > Number(sourceAccount.balance) && (
              <p className="text-[11px] text-amber-600 mt-1">
                Attention: montant supérieur au solde ({fmt(sourceAccount.balance)} DT)
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Référence</label>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="N° bordereau…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={createTransfer.isPending}
              className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {createTransfer.isPending && <Loader2 size={14} className="animate-spin" />}
              <ArrowRightLeft size={14} /> Transférer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main ComptesTab ────────────────────────────────────────── */
export function ComptesTab() {
  const { data: accounts = [], isLoading: accountsLoading } = useAccounts();
  const { data: transfers = [], isLoading: transfersLoading } = useTransfers();
  const createAccount = useCreateAccount();
  const updateAccount = useUpdateAccount();
  const deleteAccount = useDeleteAccount();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinancialAccount | null>(null);
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [viewMode, setViewMode] = useState<"accounts" | "transfers">("accounts");

  const handleCreate = (data: FinancialAccountIn) => {
    createAccount.mutate(data as FinancialAccountIn, {
      onSuccess: () => {
        toast.success("Compte créé");
        setShowCreateDialog(false);
      },
      onError: (err) => toast.error(err.message || "Erreur"),
    });
  };

  const handleUpdate = (data: FinancialAccountUpdateIn) => {
    if (!editingAccount) return;
    updateAccount.mutate(
      { id: editingAccount.id, data: data as FinancialAccountUpdateIn },
      {
        onSuccess: () => {
          toast.success("Compte modifié");
          setEditingAccount(null);
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Supprimer ce compte ?")) return;
    deleteAccount.mutate(id, {
      onSuccess: () => toast.success("Compte supprimé"),
      onError: (err) => toast.error(err.message || "Erreur"),
    });
  };

  const handleToggleActive = (account: FinancialAccount) => {
    updateAccount.mutate(
      { id: account.id, data: { is_active: !account.is_active } },
      {
        onSuccess: () => toast.success(account.is_active ? "Compte désactivé" : "Compte activé"),
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const isLoading = accountsLoading || transfersLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeAccounts = accounts.filter((a) => a.is_active);

  return (
    <div className="space-y-4 p-1">
      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Segmented control */}
        <div className="flex rounded-lg border border-border overflow-hidden">
          <button
            onClick={() => setViewMode("accounts")}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "accounts"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Comptes
          </button>
          <button
            onClick={() => setViewMode("transfers")}
            className={`px-3 py-1.5 text-xs font-medium transition-colors border-l border-border ${
              viewMode === "transfers"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Transferts
          </button>
        </div>

        <div className="flex-1" />

        {viewMode === "accounts" ? (
          <button
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus size={12} /> Nouveau compte
          </button>
        ) : (
          <button
            onClick={() => setShowTransferDialog(true)}
            disabled={activeAccounts.length < 2}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <ArrowRightLeft size={12} /> Transfert de fonds
          </button>
        )}
      </div>

      {/* Accounts view */}
      {viewMode === "accounts" && (
        <div className="space-y-2">
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">Aucun compte financier</p>
          ) : (
            accounts.map((account) => {
              const Icon = ACCOUNT_ICON[account.account_type] ?? Wallet;
              const balance = Number(account.balance);
              return (
                <div
                  key={account.id}
                  className={`flex items-center gap-3 p-4 rounded-lg border transition-colors ${
                    account.is_active
                      ? "border-border bg-card hover:bg-muted/30"
                      : "border-border/50 bg-muted/20 opacity-60"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    account.account_type === "cash"
                      ? "bg-emerald-500/10 text-emerald-600"
                      : account.account_type === "bank"
                      ? "bg-blue-500/10 text-blue-600"
                      : "bg-amber-500/10 text-amber-600"
                  }`}>
                    <Icon size={20} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{account.name}</span>
                      {account.is_default && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-primary/10 text-primary">
                          PAR DÉFAUT
                        </span>
                      )}
                      {!account.is_active && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-muted text-muted-foreground border border-border">
                          INACTIF
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {ACCOUNT_LABEL[account.account_type] ?? account.account_type}
                      {account.notes && ` · ${account.notes}`}
                    </div>
                  </div>

                  <div className="text-right shrink-0 mr-4">
                    <div className={`text-base font-bold tabular-nums ${balance < 0 ? "text-destructive" : "text-foreground"}`}>
                      {fmt(balance)} <span className="text-xs font-normal text-muted-foreground">DT</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Initial: {fmt(account.initial_balance)} DT
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleToggleActive(account)}
                      className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      title={account.is_active ? "Désactiver" : "Activer"}
                    >
                      {account.is_active ? <ToggleRight size={16} className="text-emerald-600" /> : <ToggleLeft size={16} />}
                    </button>
                    <button
                      onClick={() => setEditingAccount(account)}
                      className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(account.id)}
                      className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Transfers view */}
      {viewMode === "transfers" && (
        <>
          {transfers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ArrowRightLeft size={32} className="text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">Aucun transfert enregistré</p>
            </div>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b border-border">
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">De</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-muted-foreground"></th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Vers</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Montant</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Ref.</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Par</th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((t) => (
                    <tr key={t.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2.5 text-muted-foreground text-xs tabular-nums">{fmtDateTime(t.created_at)}</td>
                      <td className="px-3 py-2.5 font-medium">{t.source_name}</td>
                      <td className="px-3 py-2.5 text-center">
                        <ArrowRight size={12} className="text-muted-foreground inline" />
                      </td>
                      <td className="px-3 py-2.5 font-medium">{t.destination_name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{fmt(t.amount)} DT</td>
                      <td className="px-3 py-2.5 text-muted-foreground text-xs">{t.reference || "—"}</td>
                      <td className="px-3 py-2.5 text-muted-foreground text-xs">{t.performed_by_name ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Dialogs */}
      {showCreateDialog && (
        <AccountFormDialog
          onSave={(data) => handleCreate(data as FinancialAccountIn)}
          isLoading={createAccount.isPending}
          onClose={() => setShowCreateDialog(false)}
        />
      )}
      {editingAccount && (
        <AccountFormDialog
          account={editingAccount}
          onSave={(data) => handleUpdate(data as FinancialAccountUpdateIn)}
          isLoading={updateAccount.isPending}
          onClose={() => setEditingAccount(null)}
        />
      )}
      {showTransferDialog && (
        <TransferDialog
          accounts={activeAccounts}
          onClose={() => setShowTransferDialog(false)}
        />
      )}
    </div>
  );
}
