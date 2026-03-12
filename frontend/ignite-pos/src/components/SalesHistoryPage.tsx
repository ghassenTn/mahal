import { useState, useMemo, Fragment } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
  Loader2,
  Receipt,
  Calendar,
  User,
  CreditCard,
  Banknote,
  Smartphone,
  ScanBarcode,
  Printer,
  FileDown,
  RotateCcw,
  UserCheck,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { useSales, useSale } from "@/hooks/use-sales";
import type { SaleListOut, SaleOut } from "@/hooks/use-sales";
import { ReturnModal } from "@/components/ReturnModal";
import { toast } from "sonner";

// ── Helpers ────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-TN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("fr-TN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dayKey(iso: string) {
  return iso.slice(0, 10);
}

/** Pagination page range with ellipsis */
function getPageRange(current: number, total: number): (number | "…")[] {
  const pages: (number | "…")[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
    return pages;
  }
  pages.push(1);
  if (current > 3) pages.push("…");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
}

/** Status badge */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; border: string; label: string }> = {
    completed: { bg: "bg-background", text: "text-foreground", border: "border-border", label: "Complétée" },
    draft: { bg: "bg-muted", text: "text-muted-foreground", border: "border-transparent", label: "Brouillon" },
    returned: { bg: "bg-destructive/10", text: "text-destructive", border: "border-destructive/20", label: "Retournée" },
  };
  const s = map[status] ?? { bg: "bg-muted", text: "text-muted-foreground", border: "border-transparent", label: status };
  return (
    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${s.bg} ${s.text} ${s.border}`}>
      {s.label}
    </span>
  );
}

/** Payment method label + icon */
const paymentMeta: Record<string, { icon: typeof Banknote; label: string }> = {
  cash: { icon: Banknote, label: "Espèces" },
  card: { icon: CreditCard, label: "Carte" },
  mobile: { icon: Smartphone, label: "Mobile" },
  check: { icon: Receipt, label: "Chèque" },
  credit: { icon: Clock, label: "Crédit" },
  refund: { icon: RotateCcw, label: "Remboursement" },
};

function PaymentIcon({ method, size = 12 }: { method: string; size?: number }) {
  const Icon = paymentMeta[method]?.icon ?? CreditCard;
  return <Icon size={size} />;
}

function paymentLabel(method: string) {
  return paymentMeta[method]?.label ?? method;
}

type StatusFilter = "" | "completed" | "draft" | "returned";

const STATUS_SECTIONS: {
  value: StatusFilter;
  label: string;
  icon: typeof Receipt;
  description: string;
  countKey: "all" | "completed" | "draft" | "returned";
}[] = [
  {
    value: "",
    label: "Toutes les ventes",
    icon: Receipt,
    description: "Vue globale des tickets, factures et retours enregistrés.",
    countKey: "all",
  },
  {
    value: "completed",
    label: "Complétées",
    icon: UserCheck,
    description: "Ventes finalisées et encaissées avec succès.",
    countKey: "completed",
  },
  {
    value: "draft",
    label: "Brouillons",
    icon: Clock,
    description: "Ventes encore incomplètes ou en attente de validation.",
    countKey: "draft",
  },
  {
    value: "returned",
    label: "Retournées",
    icon: RotateCcw,
    description: "Ventes ayant fait l'objet d'un retour ou d'un remboursement.",
    countKey: "returned",
  },
];

// ── Pagination Controls (reusable) ──────────────────────────────

function PaginationControls({
  currentPage,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  itemsLabel = "éléments",
}: {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (p: number) => void;
  onPageSizeChange?: (s: number) => void;
  pageSizeOptions?: number[];
  itemsLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  return (
    <div className="flex items-center justify-between pt-2 pb-1 w-full">
      <div className="flex items-center gap-3">
        {onPageSizeChange && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Afficher</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="bg-muted/50 border border-border rounded-lg px-2 py-1 text-xs text-foreground outline-none cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <span>{itemsLabel} par page</span>
          </div>
        )}
        <div className="text-xs text-muted-foreground tabular-nums">
          {totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, totalItems)} sur {totalItems}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button onClick={() => onPageChange(1)} disabled={safePage <= 1} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"><ChevronsLeft size={14} /></button>
        <button onClick={() => onPageChange(Math.max(1, safePage - 1))} disabled={safePage <= 1} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"><ChevronLeft size={14} /></button>
        {getPageRange(safePage, totalPages).map((p, idx) =>
          p === "…" ? (
            <span key={`e-${idx}`} className="w-7 h-7 flex items-center justify-center text-muted-foreground text-xs">…</span>
          ) : (
            <button key={p} onClick={() => onPageChange(p as number)} className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-medium transition-colors ${p === safePage ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}>{p}</button>
          ),
        )}
        <button onClick={() => onPageChange(Math.min(totalPages, safePage + 1))} disabled={safePage >= totalPages} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"><ChevronRight size={14} /></button>
        <button onClick={() => onPageChange(totalPages)} disabled={safePage >= totalPages} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"><ChevronsRight size={14} /></button>
      </div>
    </div>
  );
}

// ── Print / PDF helpers ────────────────────────────────────────

function handlePrintTicket(sale: SaleOut) {
  const win = window.open("", "_blank", "width=300,height=600");
  if (!win) return;

  const itemsHtml = sale.items
    .map(
      (it) =>
        `<tr>
          <td style="padding:2px 0;font-size:11px">${it.product_name}${it.serial_number ? `<br><small style="color:#888">IMEI: ${it.serial_number}</small>` : ""}</td>
          <td style="text-align:center;font-size:11px">${it.quantity}</td>
          <td style="text-align:right;font-size:11px">${parseFloat(it.total).toLocaleString("fr-TN")}</td>
        </tr>`
    )
    .join("");

  const paymentsHtml = sale.payments
    .map(
      (p) =>
        `<div style="display:flex;justify-content:space-between;font-size:11px;margin:2px 0">
          <span>${paymentLabel(p.method)}</span>
          <span>${parseFloat(p.amount).toLocaleString("fr-TN")} DT</span>
        </div>`
    )
    .join("");

  win.document.write(`<!DOCTYPE html><html><head><title>Ticket ${sale.invoice_number}</title>
    <style>body{font-family:monospace;width:260px;margin:0 auto;padding:10px}
    table{width:100%;border-collapse:collapse}
    hr{border:none;border-top:1px dashed #999;margin:8px 0}
    h3{text-align:center;margin:4px 0}
    .total{font-size:16px;font-weight:bold;text-align:center;margin:6px 0}</style></head><body>
    <h3>TICKET DE CAISSE</h3>
    <div style="text-align:center;font-size:11px;color:#666">${sale.invoice_number}</div>
    <div style="text-align:center;font-size:10px;color:#888">${new Date(sale.created_at).toLocaleString("fr-TN")}</div>
    ${sale.customer_name ? `<div style="text-align:center;font-size:11px;margin-top:4px">Client: ${sale.customer_name}</div>` : ""}
    ${sale.created_by_name ? `<div style="text-align:center;font-size:10px;color:#888">Vendeur: ${sale.created_by_name}</div>` : ""}
    <hr/>
    <table><thead><tr><th style="text-align:left;font-size:10px">Article</th><th style="text-align:center;font-size:10px">Qté</th><th style="text-align:right;font-size:10px">Total</th></tr></thead>
    <tbody>${itemsHtml}</tbody></table>
    <hr/>
    ${parseFloat(sale.discount_amount) > 0 ? `<div style="display:flex;justify-content:space-between;font-size:11px"><span>Remise</span><span>-${parseFloat(sale.discount_amount).toLocaleString("fr-TN")} DT</span></div>` : ""}
    <div class="total">${parseFloat(sale.total).toLocaleString("fr-TN")} DT</div>
    <hr/>
    ${paymentsHtml}
    ${parseFloat(sale.balance_due) > 0 ? `<div style="text-align:center;font-size:12px;font-weight:bold;color:#c00;margin-top:4px">Reste: ${parseFloat(sale.balance_due).toLocaleString("fr-TN")} DT</div>` : ""}
    <hr/>
    <div style="text-align:center;font-size:10px;color:#888;margin-top:8px">Merci pour votre achat!</div>
    </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 300);
}

function handleDownloadPDF(sale: SaleOut) {
  const win = window.open("", "_blank");
  if (!win) return;

  const itemsHtml = sale.items
    .map(
      (it, i) =>
        `<tr style="background:${i % 2 === 0 ? "#fafafa" : "#fff"}">
          <td style="padding:8px 12px;border-bottom:1px solid #eee">${it.product_name}${it.serial_number ? `<br><span style="color:#888;font-size:11px">IMEI: ${it.serial_number}</span>` : ""}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:center">${it.quantity}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right">${parseFloat(it.unit_price).toLocaleString("fr-TN")} DT</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right">${parseFloat(it.discount) > 0 ? parseFloat(it.discount).toLocaleString("fr-TN") + " DT" : "—"}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right;font-weight:600">${parseFloat(it.total).toLocaleString("fr-TN")} DT</td>
        </tr>`
    )
    .join("");

  const paymentsHtml = sale.payments
    .map(
      (p) =>
        `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px">
          <span>${paymentLabel(p.method)}${p.reference ? ` (${p.reference})` : ""}${p.notes ? ` — ${p.notes}` : ""}</span>
          <span style="font-weight:600">${parseFloat(p.amount).toLocaleString("fr-TN")} DT</span>
        </div>`
    )
    .join("");

  win.document.write(`<!DOCTYPE html><html><head><title>Facture ${sale.invoice_number}</title>
    <style>
      body{font-family:'Segoe UI',Arial,sans-serif;max-width:800px;margin:0 auto;padding:40px;color:#1a1a1a}
      table{width:100%;border-collapse:collapse}
      th{text-align:left;padding:10px 12px;border-bottom:2px solid #333;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#555}
      .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px}
      .invoice-title{font-size:28px;font-weight:700;color:#1a1a1a}
      .meta{font-size:12px;color:#666;line-height:1.6}
      .summary-box{background:#f8f9fa;border-radius:8px;padding:16px;margin-top:20px}
    </style></head><body>
    <div class="header">
      <div>
        <div class="invoice-title">FACTURE</div>
        <div class="meta" style="margin-top:4px">${sale.invoice_number}</div>
      </div>
      <div class="meta" style="text-align:right">
        <div>Date: ${new Date(sale.created_at).toLocaleDateString("fr-TN", { day: "numeric", month: "long", year: "numeric" })}</div>
        ${sale.completed_at ? `<div>Complétée: ${new Date(sale.completed_at).toLocaleDateString("fr-TN", { day: "numeric", month: "long", year: "numeric" })}</div>` : ""}
        ${sale.customer_name ? `<div style="margin-top:8px;font-weight:600;color:#1a1a1a">Client: ${sale.customer_name}</div>` : ""}
        ${sale.created_by_name ? `<div>Vendeur: ${sale.created_by_name}</div>` : ""}
      </div>
    </div>
    <table>
      <thead><tr>
        <th>Article</th><th style="text-align:center">Qté</th><th style="text-align:right">Prix U.</th><th style="text-align:right">Remise</th><th style="text-align:right">Total</th>
      </tr></thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div class="summary-box">
      <div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0"><span>Sous-total</span><span>${parseFloat(sale.subtotal).toLocaleString("fr-TN")} DT</span></div>
      ${parseFloat(sale.discount_amount) > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0;color:#dc3545"><span>Remise</span><span>-${parseFloat(sale.discount_amount).toLocaleString("fr-TN")} DT</span></div>` : ""}
      <div style="display:flex;justify-content:space-between;font-size:18px;font-weight:700;padding:8px 0;border-top:2px solid #333;margin-top:8px"><span>Total</span><span>${parseFloat(sale.total).toLocaleString("fr-TN")} DT</span></div>
    </div>
    ${sale.payments.length > 0 ? `<div style="margin-top:16px"><div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#555;margin-bottom:8px">Paiements</div>${paymentsHtml}</div>` : ""}
    ${parseFloat(sale.balance_due) > 0 ? `<div style="text-align:right;font-size:14px;font-weight:700;color:#dc3545;margin-top:12px">Reste à payer: ${parseFloat(sale.balance_due).toLocaleString("fr-TN")} DT</div>` : ""}
    ${sale.notes ? `<div style="margin-top:20px;padding:12px;background:#fffbe6;border-radius:8px;font-size:12px;color:#666"><strong>Notes:</strong> ${sale.notes}</div>` : ""}
    <div style="text-align:center;margin-top:40px;font-size:11px;color:#999">Merci pour votre confiance !</div>
    </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 400);
}

// ── Sale Detail (expanded row) ─────────────────────────────────

interface SaleDetailProps {
  saleId: number;
  saleStatus: string;
}

function SaleDetail({ saleId, saleStatus }: SaleDetailProps) {
  const { data: sale, isLoading } = useSale(saleId);
  const [showReturnModal, setShowReturnModal] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 size={16} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="text-center py-4 text-xs text-muted-foreground">
        Impossible de charger les détails
      </div>
    );
  }

  const canReturn = saleStatus === "completed";

  return (
    <div className="mx-3 mb-3 rounded-md border border-border/60 bg-accent/20 p-4 space-y-3 animate-in slide-in-from-top-1 duration-200">
      {/* Action bar */}
      <div className="flex items-center justify-between">
        {/* Left: seller info */}
        <div className="flex items-center gap-4">
          {sale.created_by_name && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UserCheck size={12} className="text-primary" />
              <span>
                Vendu par{" "}
                <span className="font-semibold text-foreground">{sale.created_by_name}</span>
              </span>
            </div>
          )}
          {sale.completed_at && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock size={11} />
              <span>Complétée à {fmtTime(sale.completed_at)}</span>
            </div>
          )}
        </div>

        {/* Right: quick actions */}
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handlePrintTicket(sale);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/80 transition-colors border border-transparent hover:border-border"
            title="Imprimer ticket de caisse"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">Ticket</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadPDF(sale);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/80 transition-colors border border-transparent hover:border-border"
            title="Télécharger facture A4"
          >
            <FileDown size={13} />
            <span className="hidden sm:inline">Facture</span>
          </button>
          {canReturn && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowReturnModal(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors border border-transparent hover:border-destructive/20"
              title="Retourner la vente"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Retourner</span>
            </button>
          )}
        </div>
      </div>

      {/* Return modal */}
      {showReturnModal && (
        <ReturnModal
          saleId={saleId}
          onClose={() => setShowReturnModal(false)}
        />
      )}

      {/* Items table */}
      <div className="rounded-lg border border-border/50 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground">
              <th className="text-left px-3 py-2 font-medium">Produit</th>
              <th className="text-center px-3 py-2 font-medium">Qté</th>
              <th className="text-right px-3 py-2 font-medium">Prix U.</th>
              <th className="text-right px-3 py-2 font-medium">Remise</th>
              <th className="text-right px-3 py-2 font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {sale.items.map((item) => (
              <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                <td className="px-3 py-2.5">
                  <div className="font-medium text-foreground">{item.product_name}</div>
                  {item.serial_number && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <ScanBarcode size={10} className="text-info" />
                      <span className="font-mono text-[10px] text-muted-foreground">
                        IMEI: {item.serial_number}
                      </span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5 text-center text-foreground">{item.quantity}</td>
                <td className="px-3 py-2.5 text-right text-foreground">
                  {parseFloat(item.unit_price).toLocaleString("fr-TN")}
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">
                  {parseFloat(item.discount) > 0
                    ? parseFloat(item.discount).toLocaleString("fr-TN")
                    : "—"}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-foreground">
                  {parseFloat(item.total).toLocaleString("fr-TN")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals + Payments side by side */}
      <div className="flex gap-3">
        {/* Summary */}
        <div className="flex-1 rounded-lg border border-border/50 bg-background/60 p-3 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Sous-total</span>
            <span className="text-foreground">
              {parseFloat(sale.subtotal).toLocaleString("fr-TN")} DT
            </span>
          </div>
          {parseFloat(sale.discount_amount) > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Remise</span>
              <span className="text-foreground">
                -{parseFloat(sale.discount_amount).toLocaleString("fr-TN")} DT
              </span>
            </div>
          )}
          <div className="h-px bg-border/50" />
          <div className="flex justify-between text-sm font-bold">
            <span className="text-foreground">Total</span>
            <span className="text-foreground">
              {parseFloat(sale.total).toLocaleString("fr-TN")} DT
            </span>
          </div>
        </div>

        {/* Payments */}
        {sale.payments.length > 0 && (
          <div className="flex-1 rounded-lg border border-border/50 bg-background/60 p-3">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Paiements
            </div>
            <div className="space-y-2">
              {sale.payments.map((p) => (
                <div key={p.id} className="flex items-start justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <PaymentIcon method={p.method} />
                    <div>
                      <span className="text-foreground">{paymentLabel(p.method)}</span>
                      {p.reference && (
                        <span className="text-[10px] text-muted-foreground/70 ml-1">
                          ({p.reference})
                        </span>
                      )}
                      {p.notes && (
                        <div className="text-[10px] text-muted-foreground/60 italic mt-0.5">
                          {p.notes}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-foreground font-medium shrink-0">
                    {parseFloat(p.amount).toLocaleString("fr-TN")} DT
                  </span>
                </div>
              ))}
            </div>

            {/* Balance / Installment info */}
            {parseFloat(sale.balance_due) > 0 && (
              <div className="mt-2.5 pt-2 border-t border-border/40">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Banknote size={10} />
                    Avance payée
                  </span>
                  <span className="font-semibold text-foreground">
                    {parseFloat(sale.amount_paid).toLocaleString("fr-TN")} DT
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs mt-1">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <AlertTriangle size={10} />
                    Reste à payer
                  </span>
                  <span className="font-bold text-foreground">
                    {parseFloat(sale.balance_due).toLocaleString("fr-TN")} DT
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Notes */}
      {sale.notes && (
        <div className="text-xs text-muted-foreground italic bg-muted/20 rounded-lg px-3 py-2 border border-border/30">
          {sale.notes}
        </div>
      )}
    </div>
  );
}

// ── Day Groups (Master List) ───────────────────────────────────

interface MasterDayListProps {
  dayGroups: [string, SaleListOut[]][];
  selectedDayKey: string | null;
  onSelectDay: (dk: string) => void;
  currentPage: number;
  pageSize: number;
  totalDays: number;
  onPageChange: (p: number) => void;
}

function MasterDayList({
  dayGroups,
  selectedDayKey,
  onSelectDay,
  currentPage,
  pageSize,
  totalDays,
  onPageChange,
}: MasterDayListProps) {
  return (
    <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-2 h-full pr-1">
      <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin">
        {dayGroups.map(([dk, daySales]) => {
          const isSelected = dk === selectedDayKey;
          const dayTotal = daySales.reduce((s, v) => s + parseFloat(v.total), 0);
          return (
            <button
              key={dk}
              onClick={() => onSelectDay(dk)}
              className={`w-full text-left p-4 rounded-[12px] border transition-all ${isSelected
                ? "bg-foreground text-background border-foreground shadow-sm"
                : "bg-card border-border hover:border-muted-foreground/30 text-foreground"
                }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-semibold capitalize tracking-tight flex items-center gap-2">
                  <Calendar size={14} className={isSelected ? "text-background/70" : "text-muted-foreground"} />
                  {fmtDate(dk + "T00:00:00")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={`text-[12px] ${isSelected ? "text-background/80" : "text-muted-foreground"}`}>
                  {daySales.length} vente{daySales.length > 1 ? "s" : ""}
                </span>
                <span className="text-[14px] font-bold tabular-nums">
                  {dayTotal.toLocaleString("fr-TN")} DT
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {totalDays > pageSize && (
        <div className="pt-2 mt-auto border-t border-border">
          <PaginationControls
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={totalDays}
            onPageChange={onPageChange}
            itemsLabel="jours"
          />
        </div>
      )}
    </div>
  );
}

// ── Sales Table (Detail View) ──────────────────────────────────

function DetailSalesTable({
  sales,
  dateKey,
  expandedSaleId,
  onExpandSale,
}: {
  sales: SaleListOut[];
  dateKey: string;
  expandedSaleId: number | null;
  onExpandSale: (id: number | null) => void;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Reset page when switching days
  useMemo(() => setPage(1), [dateKey]);

  const totalPages = Math.max(1, Math.ceil(sales.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedSales = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sales.slice(start, start + pageSize);
  }, [sales, safePage, pageSize]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-card border border-border shadow-sm rounded-[12px]">
      <div className="px-5 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-foreground tracking-tight flex items-center gap-2">
          Ventes du {fmtDate(dateKey + "T00:00:00")}
        </h2>
        <span className="text-[13px] text-muted-foreground font-medium">
          {sales.length} transaction{sales.length > 1 ? "s" : ""}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <table className="w-full text-left text-[13px] whitespace-nowrap">
          <thead className="sticky top-0 bg-muted/40 z-10">
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-5 py-3.5 font-semibold">Facture</th>
              <th className="px-5 py-3.5 font-semibold">Heure</th>
              <th className="px-5 py-3.5 font-semibold">Client</th>
              <th className="px-5 py-3.5 font-semibold">Vendeur</th>
              <th className="px-5 py-3.5 font-semibold">Statut</th>
              <th className="px-5 py-3.5 font-semibold text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {pagedSales.map((sale) => {
              const isExpanded = expandedSaleId === sale.id;
              return (
                <Fragment key={sale.id}>
                  <tr
                    onClick={() => onExpandSale(isExpanded ? null : sale.id)}
                    className={`hover:bg-muted/30 transition-colors cursor-pointer group ${isExpanded ? "bg-muted/10" : ""}`}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="w-4 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors">
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </div>
                        <Receipt size={14} className="text-muted-foreground shrink-0" />
                        <span className="font-mono font-medium text-foreground">
                          {sale.invoice_number}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {fmtTime(sale.created_at)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1.5">
                        <User size={13} className="text-muted-foreground shrink-0" />
                        <span className="text-foreground truncate max-w-[120px]">
                          {sale.customer_name ?? "Client anonyme"}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {sale.created_by_name ? (
                        <div className="flex items-center gap-1.5 min-w-[90px]">
                          <UserCheck size={13} className="text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground truncate">
                            {sale.created_by_name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={sale.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="font-semibold text-foreground tabular-nums">
                        {parseFloat(sale.total).toLocaleString("fr-TN")} DT
                      </div>
                      {parseFloat(sale.balance_due) > 0 && (
                        <div className="text-[10px] text-destructive tabular-nums mt-0.5">
                          Reste: {parseFloat(sale.balance_due).toLocaleString("fr-TN")}
                        </div>
                      )}
                    </td>
                  </tr>
                  {/* Expanded Detail Row */}
                  {isExpanded && (
                    <tr>
                      <td colSpan={6} className="p-0 bg-muted/5 border-b-2 border-border/80">
                        <div className="p-4 border-l-4 border-l-foreground">
                          <SaleDetail saleId={sale.id} saleStatus={sale.status} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {sales.length > pageSize && (
        <div className="px-5 py-3 border-t border-border bg-background/50">
          <PaginationControls
            currentPage={safePage}
            pageSize={pageSize}
            totalItems={sales.length}
            onPageChange={setPage}
            itemsLabel="ventes"
          />
        </div>
      )}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────

type StatusFilter = "" | "completed" | "draft" | "returned";

export function SalesHistoryPage({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [expandedSaleId, setExpandedSaleId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Fetch ALL sales (unfiltered) for badge counts
  const { data: allSales = [] } = useSales();

  const { data: sales = [], isLoading } = useSales({
    status: statusFilter || undefined,
    search: search || undefined,
  });

  // Badge counts from unfiltered list
  const badgeCounts = useMemo(() => {
    const counts = { all: allSales.length, completed: 0, draft: 0, returned: 0 };
    for (const s of allSales) {
      if (s.status === "completed") counts.completed++;
      else if (s.status === "draft") counts.draft++;
      else if (s.status === "returned") counts.returned++;
    }
    return counts;
  }, [allSales]);

  // Group ALL filtered sales by day
  const allDayGroups = useMemo(() => {
    const map = new Map<string, SaleListOut[]>();
    for (const sale of sales) {
      const dk = dayKey(sale.created_at);
      const arr = map.get(dk);
      if (arr) arr.push(sale);
      else map.set(dk, [sale]);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [sales]);

  // Pagination for days
  const totalDays = allDayGroups.length;
  const totalPages = Math.max(1, Math.ceil(totalDays / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  if (safePage !== currentPage && totalPages > 0) setCurrentPage(safePage);

  const pagedDayGroups = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return allDayGroups.slice(start, start + pageSize);
  }, [allDayGroups, safePage, pageSize]);

  const hasPagination = totalDays > pageSize;

  // Auto-select the first day if nothing selected
  useMemo(() => {
    if (allDayGroups.length > 0 && !selectedDayKey) {
      setSelectedDayKey(allDayGroups[0][0]);
    }
  }, [allDayGroups, selectedDayKey]);

  const toggleDay = (dk: string) => {
    setSelectedDayKey(dk);
    setExpandedSaleId(null);
  };

  // Summary stats (from filtered view)
  const totalSales = sales.length;
  const totalRevenue = sales.reduce((s, v) => s + parseFloat(v.total), 0);
  const completedCount = sales.filter((s) => s.status === "completed").length;

  const activeSection = STATUS_SECTIONS.find((section) => section.value === statusFilter) ?? STATUS_SECTIONS[0];
  const ActiveSectionIcon = activeSection.icon;

  return (
    <div className="h-full flex flex-col gap-6 w-full">
      {/* ── Page Header ── */}
      {!hideTitle && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground tracking-tight">Historique des ventes</h1>
              <p className="text-[14px] text-muted-foreground mt-1.5">
                Consultez toutes vos factures, tickets et retours passés.
              </p>
            </div>
          </div>

          <hr className="border-border" />
        </>
      )}

      <div className="flex-1 min-h-0 flex flex-col gap-4 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-4 pb-6">
        <aside className="shrink-0 lg:min-h-0">
          <div className="rounded-2xl border border-border bg-card/70 p-3 sm:p-4 backdrop-blur-sm">
            <div className="mb-4 hidden lg:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Ventes
              </p>
              <h2 className="mt-2 text-lg font-semibold text-foreground">
                Navigation des sections
              </h2>
              <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
                Parcourez l'historique par statut au lieu d'utiliser des pseudo-onglets.
              </p>
            </div>

            <div className="lg:hidden">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Section active
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  setCurrentPage(1);
                }}
                className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {STATUS_SECTIONS.map((section) => (
                  <option key={section.value} value={section.value}>
                    {section.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="hidden lg:flex lg:flex-col lg:gap-2">
              {STATUS_SECTIONS.map((section) => {
                const Icon = section.icon;
                const isActive = statusFilter === section.value;
                const count = badgeCounts[section.countKey];
                return (
                  <button
                    key={section.value}
                    onClick={() => {
                      setStatusFilter(section.value);
                      setCurrentPage(1);
                    }}
                    className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors ${
                      isActive
                        ? "border-primary/40 bg-primary/8 text-foreground shadow-sm"
                        : "border-border bg-background/80 text-muted-foreground hover:border-border/80 hover:bg-muted/40 hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={`block text-[13px] font-semibold ${isActive ? "text-foreground" : "text-inherit"}`}>
                            {section.label}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            isActive ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                          }`}>
                            {count}
                          </span>
                        </span>
                        <span className="mt-1 block text-[12px] leading-5 text-muted-foreground">
                          {section.description}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card/35">
          <div className="border-b border-border px-4 py-3 sm:px-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                  <ActiveSectionIcon size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-foreground">
                    {activeSection.label}
                  </h3>
                  <p className="text-[13px] text-muted-foreground">
                    {activeSection.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-background border border-border min-w-[240px] sm:min-w-[320px] shadow-sm focus-within:border-muted-foreground/50 transition-colors">
                  <Search size={14} className="text-muted-foreground shrink-0" />
                  <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                    placeholder="Rechercher facture, client..."
                    className="flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground outline-none"
                  />
                  {search && (
                    <button
                      onClick={() => setSearch("")}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{totalSales}</span>
                  <span>ventes</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{totalRevenue.toFixed(3)}</span>
                  <span>DT</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{completedCount}</span>
                  <span>complétées</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin p-4 sm:p-5">
            <div className="flex-1 overflow-hidden flex flex-col lg:flex-row gap-6">
              {isLoading ? (
                <div className="flex w-full items-center justify-center">
                  <Loader2 size={24} className="animate-spin text-muted-foreground" />
                </div>
              ) : allDayGroups.length === 0 ? (
                <div className="flex w-full flex-col items-center justify-center h-48 text-center bg-card border border-border rounded-[12px] shadow-sm">
                  <Receipt size={32} className="text-muted-foreground mb-3" />
                  <p className="text-[14px] font-semibold text-foreground">Aucune vente trouvée</p>
                  <p className="text-[13px] text-muted-foreground mt-1">
                    Modifiez vos filtres ou effectuez une vente pour commencer.
                  </p>
                </div>
              ) : (
                <>
                  <MasterDayList
                    dayGroups={pagedDayGroups}
                    selectedDayKey={selectedDayKey}
                    onSelectDay={toggleDay}
                    currentPage={safePage}
                    pageSize={pageSize}
                    totalDays={totalDays}
                    onPageChange={setCurrentPage}
                  />

                  {selectedDayKey && (
                    <DetailSalesTable
                      dateKey={selectedDayKey}
                      sales={allDayGroups.find(([dk]) => dk === selectedDayKey)?.[1] || []}
                      expandedSaleId={expandedSaleId}
                      onExpandSale={setExpandedSaleId}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
