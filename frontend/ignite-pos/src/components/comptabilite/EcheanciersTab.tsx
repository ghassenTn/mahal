/**
 * EcheanciersTab — Aged Receivables (Clients) & Payables (Fournisseurs).
 *
 * Two sub-tabs with aging tables grouped by tiers, expandable detail rows.
 */
import { useState } from "react";
import { Loader2, ChevronDown, ChevronRight, Users, Truck, AlertTriangle } from "lucide-react";
import { useEcheancier, type EcheancierTiers, type EcheancierLigne } from "@/hooks/use-comptabilite";

type TabMode = "client" | "fournisseur";

function fmt(v: string): string {
  const n = Number(v);
  if (n === 0) return "—";
  return n.toLocaleString("fr-TN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function agingColor(days: number): string {
  if (days < 0) return "text-muted-foreground";
  if (days <= 30) return "text-foreground";
  if (days <= 60) return "text-amber-600 dark:text-amber-400";
  if (days <= 90) return "text-orange-600 dark:text-orange-400";
  return "text-destructive";
}

function agingBadge(days: number): string {
  if (days < 0) return "bg-muted text-muted-foreground";
  if (days <= 30) return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
  if (days <= 60) return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
  if (days <= 90) return "bg-orange-500/10 text-orange-600 dark:text-orange-400";
  return "bg-destructive/10 text-destructive";
}

// ── Summary Row ─────────────────────────────────────────────
function SummaryRow({ data, label }: { data: EcheancierTiers[]; label: string }) {
  const sum = (key: keyof EcheancierTiers) =>
    data.reduce((acc, t) => acc + Number(t[key]), 0);

  const total = sum("total");
  const nonEchu = sum("non_echu");
  const j030 = sum("j_0_30");
  const j3160 = sum("j_31_60");
  const j6190 = sum("j_61_90");
  const j90p = sum("j_plus_90");

  if (total === 0 && data.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card/50 p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[14px] font-semibold text-foreground">{label}</h3>
        <span className="text-[14px] font-bold text-foreground tabular-nums">
          {total.toLocaleString("fr-TN", { minimumFractionDigits: 3 })} TND
        </span>
      </div>
      <div className="grid grid-cols-5 gap-3">
        <BucketCard label="Non échu" value={nonEchu} color="text-emerald-600 dark:text-emerald-400" bg="bg-emerald-500/10" />
        <BucketCard label="0-30 j" value={j030} color="text-blue-600 dark:text-blue-400" bg="bg-blue-500/10" />
        <BucketCard label="31-60 j" value={j3160} color="text-amber-600 dark:text-amber-400" bg="bg-amber-500/10" />
        <BucketCard label="61-90 j" value={j6190} color="text-orange-600 dark:text-orange-400" bg="bg-orange-500/10" />
        <BucketCard label="> 90 j" value={j90p} color="text-destructive" bg="bg-destructive/10" />
      </div>
    </div>
  );
}

function BucketCard({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
  return (
    <div className={`rounded-lg ${bg} py-2 px-3 text-center`}>
      <div className="text-[11px] font-medium text-muted-foreground mb-1">{label}</div>
      <div className={`text-[13px] font-bold tabular-nums ${value === 0 ? "text-muted-foreground/40" : color}`}>
        {value === 0 ? "—" : value.toLocaleString("fr-TN", { minimumFractionDigits: 3 })}
      </div>
    </div>
  );
}

// ── Tiers Row (expandable) ──────────────────────────────────
function TiersRow({ tiers }: { tiers: EcheancierTiers }) {
  const [open, setOpen] = useState(false);
  const total = Number(tiers.total);

  return (
    <>
      <tr
        className="group cursor-pointer hover:bg-muted/40 transition-colors border-b border-border/50"
        onClick={() => setOpen(!open)}
      >
        <td className="py-2.5 px-3">
          <div className="flex items-center gap-2">
            {open ? (
              <ChevronDown size={14} className="text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight size={14} className="text-muted-foreground shrink-0" />
            )}
            <div>
              <div className="text-[13px] font-semibold text-foreground">{tiers.tiers_intitule}</div>
              <div className="text-[11px] text-muted-foreground font-mono">{tiers.tiers_numero}</div>
            </div>
          </div>
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] font-bold text-foreground">
          {fmt(tiers.total)}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] text-emerald-600 dark:text-emerald-400">
          {fmt(tiers.non_echu)}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] text-blue-600 dark:text-blue-400">
          {fmt(tiers.j_0_30)}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] text-amber-600 dark:text-amber-400">
          {fmt(tiers.j_31_60)}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] text-orange-600 dark:text-orange-400">
          {fmt(tiers.j_61_90)}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-[13px] text-destructive">
          {fmt(tiers.j_plus_90)}
        </td>
      </tr>
      {open && tiers.lignes.map((l) => (
        <LigneRow key={l.ligne_id} ligne={l} />
      ))}
    </>
  );
}

// ── Detail Row ──────────────────────────────────────────────
function LigneRow({ ligne }: { ligne: EcheancierLigne }) {
  const days = ligne.days_overdue;
  return (
    <tr className="bg-muted/20 border-b border-border/30">
      <td className="py-2 px-3 pl-10" colSpan={2}>
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-mono text-muted-foreground">{ligne.journal_code}-{ligne.numero_piece}</span>
          <span className="text-[12px] text-foreground">{ligne.libelle}</span>
        </div>
        <div className="flex items-center gap-3 mt-0.5">
          <span className="text-[11px] text-muted-foreground">
            Écriture: {new Date(ligne.date_ecriture).toLocaleDateString("fr-TN")}
          </span>
          <span className="text-[11px] text-muted-foreground">
            Échéance: {new Date(ligne.date_echeance).toLocaleDateString("fr-TN")}
          </span>
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${agingBadge(days)}`}>
            {days < 0 ? `${Math.abs(days)}j restants` : days === 0 ? "Aujourd'hui" : `${days}j de retard`}
          </span>
        </div>
      </td>
      <td className="py-2 px-3 text-right" colSpan={5}>
        <span className={`text-[13px] font-semibold tabular-nums ${agingColor(days)}`}>
          {fmt(ligne.montant)}
        </span>
      </td>
    </tr>
  );
}

// ── Empty State ─────────────────────────────────────────────
function EmptyState({ mode }: { mode: TabMode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
        {mode === "client" ? (
          <Users size={24} className="text-muted-foreground/40" />
        ) : (
          <Truck size={24} className="text-muted-foreground/40" />
        )}
      </div>
      <p className="text-[14px] font-semibold text-foreground mb-1">
        Aucune créance ouverte
      </p>
      <p className="text-[13px] text-muted-foreground max-w-[360px]">
        {mode === "client"
          ? "Il n'y a aucune facture client non lettrée. Toutes les créances sont réglées."
          : "Il n'y a aucune facture fournisseur non lettrée. Toutes les dettes sont réglées."}
      </p>
    </div>
  );
}

// ── Main Tab ────────────────────────────────────────────────
export function EcheanciersTab() {
  const [mode, setMode] = useState<TabMode>("client");

  const { data: clientData = [], isLoading: clientLoading } = useEcheancier("client");
  const { data: fournisseurData = [], isLoading: fournisseurLoading } = useEcheancier("fournisseur");

  const data = mode === "client" ? clientData : fournisseurData;
  const loading = mode === "client" ? clientLoading : fournisseurLoading;

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-muted/50 border border-border w-fit">
        <button
          onClick={() => setMode("client")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold transition-colors ${
            mode === "client"
              ? "bg-background text-foreground shadow-sm border border-border"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users size={14} />
          Échéancier Clients
        </button>
        <button
          onClick={() => setMode("fournisseur")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold transition-colors ${
            mode === "fournisseur"
              ? "bg-background text-foreground shadow-sm border border-border"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Truck size={14} />
          Échéancier Fournisseurs
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : data.length === 0 ? (
        <EmptyState mode={mode} />
      ) : (
        <>
          {/* Summary */}
          <SummaryRow
            data={data}
            label={mode === "client" ? "Total Créances Clients" : "Total Dettes Fournisseurs"}
          />

          {/* Table */}
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-muted/60 border-b border-border">
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {mode === "client" ? "Client" : "Fournisseur"}
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    Total
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    Non échu
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    0-30 j
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    31-60 j
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    61-90 j
                  </th>
                  <th className="py-2.5 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider text-right">
                    &gt; 90 j
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((t) => (
                  <TiersRow key={t.tiers_id} tiers={t} />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
