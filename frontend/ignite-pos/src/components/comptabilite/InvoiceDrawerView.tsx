/**
 * InvoiceDrawerView — Lightweight, single-column invoice detail
 * for the Grand Livre drill-down drawer.
 *
 * Professional ERP-style layout: header → items table → payment history.
 * No two-column split — everything stacks cleanly.
 */
import {
  Loader2, FileText, CheckCircle2, CreditCard,
  Calendar, Truck, Receipt, Banknote, PackageCheck,
} from "lucide-react";
import { usePurchaseInvoice } from "@/hooks/use-achat";
import { useSettings } from "@/hooks/use-settings";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft: { label: "Brouillon", bg: "hsl(var(--info) / 0.1)", fg: "hsl(var(--info))" },
  confirmed: { label: "Confirmée", bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  partially_paid: { label: "Partiel. payée", bg: "hsl(var(--warning) / 0.1)", fg: "hsl(var(--warning))" },
  paid: { label: "Payée", bg: "hsl(var(--purple) / 0.1)", fg: "hsl(var(--purple))" },
};

export function InvoiceDrawerView({ invoiceId }: { invoiceId: number }) {
  const { data: invoice, isLoading } = usePurchaseInvoice(invoiceId);
  const { data: settings } = useSettings();
  const cur = settings?.currency ?? "TND";

  if (isLoading || !invoice) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const st = STATUS_MAP[invoice.status] ?? STATUS_MAP.draft;
  const remaining = Number(invoice.remaining_amount ?? 0);

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  };

  return (
    <div className="space-y-5">
      {/* ── Header ────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileText size={18} className="text-primary" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">{invoice.reference}</h2>
            {invoice.supplier_name && (
              <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <Truck size={12} />
                {invoice.supplier_name}
              </p>
            )}
          </div>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide"
          style={{ background: st.bg, color: st.fg }}
        >
          {st.label}
        </span>
      </div>

      {/* ── Info row ──────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {invoice.supplier_invoice_number && (
          <InfoCard icon={Receipt} label="N° Facture fourn." value={invoice.supplier_invoice_number} mono />
        )}
        <InfoCard icon={Calendar} label="Créée le" value={formatDate(invoice.created_at)} />
        {invoice.confirmed_at && (
          <InfoCard icon={CheckCircle2} label="Confirmée le" value={formatDate(invoice.confirmed_at)} />
        )}
        {invoice.paid_at && (
          <InfoCard icon={CreditCard} label="Payée le" value={formatDate(invoice.paid_at)} />
        )}
      </div>

      {/* ── Goods receipts ────────────────────────────── */}
      {invoice.goods_receipt_ids.length > 0 && (
        <div className="flex items-center gap-2 text-sm">
          <PackageCheck size={14} className="text-muted-foreground shrink-0" />
          <span className="text-muted-foreground">BR liés:</span>
          <div className="flex flex-wrap gap-1">
            {invoice.goods_receipt_ids.map((grId) => (
              <span key={grId} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-foreground">
                BR #{grId}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Items table ───────────────────────────────── */}
      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
              <th className="text-center px-3 py-2.5 font-semibold w-16">Qté</th>
              <th className="text-right px-3 py-2.5 font-semibold w-24">P.U. HT</th>
              <th className="text-right px-3 py-2.5 font-semibold w-24">Total HT</th>
              <th className="text-right px-3 py-2.5 font-semibold w-16">TVA%</th>
              <th className="text-right px-3 py-2.5 font-semibold w-24">TVA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {invoice.items.map((item) => (
              <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                <td className="px-3 py-2.5 font-medium text-foreground">{item.product_name}</td>
                <td className="px-3 py-2.5 text-center tabular-nums">{item.quantity}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{Number(item.unit_cost).toFixed(3)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{Number(item.total_cost).toFixed(3)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Number(item.tva_rate)}%</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{Number(item.tva_amount).toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Totals ────────────────────────────────────── */}
      <div className="border border-border rounded-lg p-4 space-y-2">
        <TotalRow label="Total HT" value={`${Number(invoice.total_ht).toFixed(3)} ${cur}`} />
        <TotalRow label="TVA" value={`${Number(invoice.tva_amount).toFixed(3)} ${cur}`} />
        <TotalRow label="Timbre fiscal" value={`${Number(invoice.timbre_fiscal).toFixed(3)} ${cur}`} />
        <div className="border-t border-border pt-2 flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Total TTC</span>
          <span className="text-lg font-bold text-primary tabular-nums">{Number(invoice.total_amount).toFixed(3)} {cur}</span>
        </div>
        {Number(invoice.rs_amount) > 0 && (
          <>
            <TotalRow label={`RS (${Number(invoice.rs_rate)}%)`} value={`−${Number(invoice.rs_amount).toFixed(3)} ${cur}`} valueClass="text-red-400" />
            <div className="border-t border-border pt-2 flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Net à payer</span>
              <span className="text-lg font-bold text-primary tabular-nums">{Number(invoice.net_a_payer).toFixed(3)} {cur}</span>
            </div>
          </>
        )}

        {/* Payment progress */}
        {invoice.status !== "draft" && (
          <div className="space-y-1.5 pt-2 border-t border-border">
            <TotalRow label="Payé" value={`${Number(invoice.amount_paid).toFixed(3)} ${cur}`} valueClass="text-emerald-500 font-medium" />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground font-semibold">Reste à payer</span>
              <span className={`tabular-nums font-bold ${remaining > 0 ? "text-amber-500" : "text-emerald-500"}`}>
                {remaining.toFixed(3)} {cur}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Number(invoice.net_a_payer) > 0 ? Math.min((Number(invoice.amount_paid) / Number(invoice.net_a_payer)) * 100, 100) : 100}%`,
                  background: remaining <= 0 ? "hsl(var(--success))" : "hsl(var(--warning))",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Payment history ───────────────────────────── */}
      {invoice.payments && invoice.payments.length > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="bg-muted/30 px-4 py-2.5 border-b border-border">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Banknote size={14} />
              Historique des paiements ({invoice.payments.length})
            </h4>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-3 py-2 font-semibold">Date</th>
                <th className="text-right px-3 py-2 font-semibold">Montant</th>
                <th className="text-center px-3 py-2 font-semibold">Mode</th>
                <th className="text-left px-3 py-2 font-semibold">Référence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {invoice.payments.map((p) => {
                const payDate = p.payment_date
                  ? new Date(p.payment_date).toLocaleDateString("fr-TN", { day: "2-digit", month: "short", year: "numeric" })
                  : formatDate(p.created_at);
                const refInfo = p.cheque_number ? `Chq: ${p.cheque_number}` : p.reference || "—";
                return (
                  <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-2 text-foreground whitespace-nowrap">{payDate}</td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">
                      {Number(p.amount).toFixed(3)} {cur}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground uppercase">
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {refInfo}
                      {p.cheque_number && p.cheque_due_date && (
                        <span className="block text-[10px]">Éch: {p.cheque_due_date}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Notes */}
      {invoice.notes && (
        <div className="text-sm text-muted-foreground bg-muted/30 rounded-lg px-4 py-3">
          <span className="font-medium text-foreground">Notes: </span>
          {invoice.notes}
        </div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function InfoCard({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: typeof FileText;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="bg-muted/30 rounded-lg px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-1">
        <Icon size={11} />
        {label}
      </div>
      <div className={`text-sm text-foreground ${mono ? "font-mono text-xs" : ""}`}>{value}</div>
    </div>
  );
}

function TotalRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`tabular-nums ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
}
