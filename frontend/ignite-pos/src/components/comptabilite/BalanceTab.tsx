/**
 * BalanceTab — Balance Générale (Trial Balance).
 */
import { useState, useMemo } from "react";
import { Loader2, Download } from "lucide-react";
import { useBalance, type BalanceFilters } from "@/hooks/use-comptabilite";

export function BalanceTab() {
  const [filters, setFilters] = useState<BalanceFilters>({});
  const { data: balance = [], isLoading } = useBalance(filters);

  const fmtAmount = (v: string) => {
    const n = parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  const totals = useMemo(() => {
    let totalSIDebit = 0;
    let totalSICredit = 0;
    let totalDebit = 0;
    let totalCredit = 0;
    let totalSoldeDebiteur = 0;
    let totalSoldeCrediteur = 0;
    for (const b of balance) {
      const si = parseFloat(b.solde_initial ?? "0");
      if (si >= 0) totalSIDebit += si;
      else totalSICredit += Math.abs(si);
      totalDebit += parseFloat(b.total_debit);
      totalCredit += parseFloat(b.total_credit);
      const soldeFinal = si + parseFloat(b.total_debit) - parseFloat(b.total_credit);
      if (soldeFinal >= 0) totalSoldeDebiteur += soldeFinal;
      else totalSoldeCrediteur += Math.abs(soldeFinal);
    }
    return { totalSIDebit, totalSICredit, totalDebit, totalCredit, totalSoldeDebiteur, totalSoldeCrediteur };
  }, [balance]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">Balance Générale</h2>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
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
        <input
          value={filters.compte_debut ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, compte_debut: e.target.value || undefined }))}
          placeholder="Compte début (ex: 1)"
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring w-40"
        />
        <input
          value={filters.compte_fin ?? ""}
          onChange={(e) => setFilters((f) => ({ ...f, compte_fin: e.target.value || undefined }))}
          placeholder="Compte fin (ex: 7)"
          className="h-[34px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring w-40"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : balance.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-[13px]">
          Aucune donnée pour la période sélectionnée.
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-muted/40 border-b border-border">
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">N° Compte</th>
                <th className="text-left px-4 py-2.5 font-semibold text-foreground">Intitulé</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground text-[12px]">Report D</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground text-[12px]">Report C</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Mvt Débit</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Mvt Crédit</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Solde D</th>
                <th className="text-right px-4 py-2.5 font-semibold text-foreground">Solde C</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {balance.map((b) => {
                const si = parseFloat(b.solde_initial ?? "0");
                const soldeFinal = si + parseFloat(b.total_debit) - parseFloat(b.total_credit);
                return (
                  <tr key={b.compte_id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2 font-mono">{b.numero}</td>
                    <td className="px-4 py-2 truncate max-w-[200px]">{b.intitule}</td>
                    <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                      {si >= 0 && si > 0 ? si.toFixed(3) : ""}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-muted-foreground">
                      {si < 0 ? Math.abs(si).toFixed(3) : ""}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">{fmtAmount(b.total_debit)}</td>
                    <td className="px-4 py-2 text-right font-mono">{fmtAmount(b.total_credit)}</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {soldeFinal >= 0 ? soldeFinal.toFixed(3) : ""}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-red-600 dark:text-red-400">
                      {soldeFinal < 0 ? Math.abs(soldeFinal).toFixed(3) : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/30">
                <td colSpan={2} className="px-4 py-2.5 font-bold text-foreground">Total</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-muted-foreground">
                  {totals.totalSIDebit > 0 ? totals.totalSIDebit.toFixed(3) : ""}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-muted-foreground">
                  {totals.totalSICredit > 0 ? totals.totalSICredit.toFixed(3) : ""}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-bold">{totals.totalDebit.toFixed(3)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold">{totals.totalCredit.toFixed(3)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {totals.totalSoldeDebiteur.toFixed(3)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-red-600 dark:text-red-400">
                  {totals.totalSoldeCrediteur.toFixed(3)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
