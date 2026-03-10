/**
 * OverviewTab — Treasury overview dashboard showing account balances,
 * active sessions, and monthly expense totals.
 */
import {
  Loader2,
  Landmark,
  Banknote,
  CreditCard,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  TrendingUp,
} from "lucide-react";
import { useTreasuryOverview, type FinancialAccount } from "@/hooks/use-treasury";

function fmt(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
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

function AccountCard({ account }: { account: FinancialAccount }) {
  const Icon = ACCOUNT_ICON[account.account_type] ?? Wallet;
  const balance = Number(account.balance);
  const isNegative = balance < 0;

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:bg-muted/30 transition-colors">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
        account.account_type === "cash"
          ? "bg-emerald-500/10 text-emerald-600"
          : account.account_type === "bank"
          ? "bg-blue-500/10 text-blue-600"
          : "bg-amber-500/10 text-amber-600"
      }`}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate">{account.name}</div>
        <div className="text-[11px] text-muted-foreground">
          {ACCOUNT_LABEL[account.account_type] ?? account.account_type}
          {account.is_default && " · Par défaut"}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className={`text-sm font-semibold tabular-nums ${isNegative ? "text-destructive" : "text-foreground"}`}>
          {fmt(account.balance)} DT
        </div>
      </div>
    </div>
  );
}

export function OverviewTab() {
  const { data: overview, isLoading, isError } = useTreasuryOverview();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
        Erreur lors du chargement des données
      </div>
    );
  }

  const grandTotal = Number(overview.grand_total);
  const totalCash = Number(overview.total_cash);
  const totalBank = Number(overview.total_bank);
  const totalExpenses = Number(overview.total_expenses_month);

  return (
    <div className="space-y-6 p-1">
      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <TrendingUp size={16} className="text-primary" />
            </div>
            <span className="text-xs text-muted-foreground font-medium">Solde total</span>
          </div>
          <div className={`text-xl font-bold tabular-nums ${grandTotal < 0 ? "text-destructive" : "text-foreground"}`}>
            {fmt(grandTotal)} <span className="text-sm font-normal text-muted-foreground">DT</span>
          </div>
        </div>

        {/* Cash */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Banknote size={16} className="text-emerald-600" />
            </div>
            <span className="text-xs text-muted-foreground font-medium">Espèces</span>
          </div>
          <div className="text-xl font-bold tabular-nums text-foreground">
            {fmt(totalCash)} <span className="text-sm font-normal text-muted-foreground">DT</span>
          </div>
        </div>

        {/* Bank */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Landmark size={16} className="text-blue-600" />
            </div>
            <span className="text-xs text-muted-foreground font-medium">Banque</span>
          </div>
          <div className="text-xl font-bold tabular-nums text-foreground">
            {fmt(totalBank)} <span className="text-sm font-normal text-muted-foreground">DT</span>
          </div>
        </div>

        {/* Expenses this month */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center">
              <ArrowDownRight size={16} className="text-destructive" />
            </div>
            <span className="text-xs text-muted-foreground font-medium">Dépenses (ce mois)</span>
          </div>
          <div className="text-xl font-bold tabular-nums text-destructive">
            {fmt(totalExpenses)} <span className="text-sm font-normal text-muted-foreground">DT</span>
          </div>
        </div>
      </div>

      {/* Open sessions alert */}
      {overview.open_sessions_count > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
          <AlertTriangle size={16} className="text-amber-600 shrink-0" />
          <span className="text-sm text-amber-700 dark:text-amber-400">
            {overview.open_sessions_count === 1
              ? "1 session de caisse est actuellement ouverte"
              : `${overview.open_sessions_count} sessions de caisse sont ouvertes`}
          </span>
        </div>
      )}

      {/* Accounts List */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Comptes financiers</h3>
        <div className="space-y-2">
          {overview.accounts
            .filter((a) => a.is_active)
            .map((account) => (
              <AccountCard key={account.id} account={account} />
            ))}
        </div>
        {overview.accounts.filter((a) => a.is_active).length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            Aucun compte actif
          </p>
        )}
      </div>
    </div>
  );
}
