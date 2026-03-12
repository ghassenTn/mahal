/**
 * Invoice PDF generator — builds a professional HTML invoice and opens
 * the browser print dialog (allows "Save as PDF").
 *
 * Zero external dependencies — uses the browser's built-in print engine.
 */
import type { PurchaseInvoiceOut } from "@/hooks/use-achat";
import type { ShopSettings } from "@/hooks/use-settings";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const fmt = (v: string | number, decimals = 3) =>
  Number(v).toLocaleString("fr-TN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-TN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

/**
 * Convert a number to French words (simplified — supports 0..999 999.999).
 * Used for the "Net à payer en toutes lettres" line.
 */
function numberToFrenchWords(n: number): string {
  if (n === 0) return "zéro";

  const units = [
    "", "un", "deux", "trois", "quatre", "cinq", "six", "sept",
    "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze",
    "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf",
  ];
  const tens = [
    "", "", "vingt", "trente", "quarante", "cinquante",
    "soixante", "soixante", "quatre-vingt", "quatre-vingt",
  ];

  const convertBelow1000 = (num: number): string => {
    if (num === 0) return "";
    if (num < 20) return units[num];
    if (num < 100) {
      const t = Math.floor(num / 10);
      const u = num % 10;
      // French quirks: 70-79 and 90-99
      if (t === 7 || t === 9) {
        return tens[t] + (u === 0 && t === 8 ? "s" : "-") + units[10 + u];
      }
      if (u === 0) return tens[t] + (t === 8 ? "s" : "");
      if (u === 1 && t !== 8) return tens[t] + " et un";
      return tens[t] + "-" + units[u];
    }
    // 100-999
    const h = Math.floor(num / 100);
    const rest = num % 100;
    let prefix = h === 1 ? "cent" : units[h] + " cent";
    if (rest === 0 && h > 1) prefix += "s";
    return rest === 0 ? prefix : prefix + " " + convertBelow1000(rest);
  };

  const intPart = Math.floor(Math.abs(n));
  const milliemes = Math.round((Math.abs(n) - intPart) * 1000);

  let result = "";
  if (intPart >= 1000) {
    const thousands = Math.floor(intPart / 1000);
    const remainder = intPart % 1000;
    result =
      (thousands === 1 ? "mille" : convertBelow1000(thousands) + " mille") +
      (remainder > 0 ? " " + convertBelow1000(remainder) : "");
  } else {
    result = convertBelow1000(intPart);
  }

  if (milliemes > 0) {
    result += " virgule " + convertBelow1000(milliemes);
  }

  return result;
}

// ---------------------------------------------------------------------------
// Main: generate & print
// ---------------------------------------------------------------------------
export function printInvoice(
  invoice: PurchaseInvoiceOut,
  settings: ShopSettings,
): void {
  const cur = settings.currency || "TND";
  const hasRS = Number(invoice.rs_amount) > 0;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Facture ${invoice.reference}</title>
<style>
  @page { size: A4; margin: 15mm 18mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    font-size: 11px;
    color: #1a1a1a;
    line-height: 1.5;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .page { max-width: 210mm; margin: 0 auto; }

  /* Header */
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
  .header-left h1 { font-size: 28px; font-weight: 800; color: #111; letter-spacing: -0.5px; }
  .header-left .ref { font-size: 13px; color: #555; margin-top: 4px; }
  .header-right { text-align: right; }
  .header-right .date-block { margin-top: 4px; font-size: 11px; color: #555; }
  .header-right .date-block strong { color: #333; }

  /* Parties */
  .parties { display: flex; gap: 24px; margin-bottom: 24px; }
  .party { flex: 1; border: 1px solid #d4d4d4; border-radius: 6px; padding: 14px 16px; }
  .party-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #888; font-weight: 700; margin-bottom: 8px; }
  .party-name { font-size: 14px; font-weight: 700; color: #111; margin-bottom: 4px; }
  .party-detail { font-size: 10.5px; color: #444; line-height: 1.6; }
  .party-detail span { display: block; }

  /* Items table */
  .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  .items-table thead th {
    background: #f5f5f5;
    border: 1px solid #d4d4d4;
    padding: 8px 10px;
    text-align: left;
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-weight: 700;
    color: #555;
  }
  .items-table thead th.num { text-align: right; }
  .items-table thead th.center { text-align: center; }
  .items-table tbody td {
    border: 1px solid #e0e0e0;
    padding: 7px 10px;
    font-size: 11px;
    vertical-align: middle;
  }
  .items-table tbody td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .items-table tbody td.center { text-align: center; }
  .items-table tbody tr:nth-child(even) { background: #fafafa; }

  /* Totals */
  .totals-section { display: flex; justify-content: flex-end; margin-bottom: 20px; }
  .totals-table { width: 300px; border-collapse: collapse; }
  .totals-table td {
    padding: 5px 10px;
    font-size: 11px;
  }
  .totals-table td:first-child { text-align: left; color: #555; }
  .totals-table td:last-child { text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; }
  .totals-table .line-sep td { border-top: 1px solid #d4d4d4; padding-top: 8px; }
  .totals-table .total-row td { font-size: 13px; font-weight: 800; color: #111; }
  .totals-table .rs-row td { color: #dc2626; }
  .totals-table .net-row td { font-size: 14px; font-weight: 800; color: #111; border-top: 2px solid #111; padding-top: 8px; }

  /* Amount in words */
  .amount-words {
    background: #f5f5f5;
    border: 1px solid #d4d4d4;
    border-radius: 4px;
    padding: 10px 14px;
    margin-bottom: 20px;
    font-size: 10.5px;
    color: #333;
  }
  .amount-words strong { font-weight: 700; }

  /* Footer */
  .footer { border-top: 1px solid #d4d4d4; padding-top: 14px; font-size: 10px; color: #666; }
  .footer-grid { display: flex; gap: 24px; }
  .footer-col { flex: 1; }
  .footer-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.8px; color: #888; font-weight: 700; margin-bottom: 4px; }
  .footer-val { font-size: 10.5px; color: #333; line-height: 1.5; }

  .status-badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 12px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  @media print {
    body { background: white; }
    .page { max-width: none; }
  }
</style>
</head>
<body>
<div class="page">

  <!-- HEADER -->
  <div class="header">
    <div class="header-left">
      <h1>FACTURE</h1>
      <div class="ref"><strong>${invoice.reference}</strong>${invoice.supplier_invoice_number ? ` — Réf. fourn.: ${invoice.supplier_invoice_number}` : ""}</div>
    </div>
    <div class="header-right">
      <span class="status-badge" style="background:#e0e7ff;color:#3730a3;">${
        invoice.status === "paid" ? "PAYÉE" :
        invoice.status === "partially_paid" ? "PARTIEL. PAYÉE" :
        invoice.status === "confirmed" ? "CONFIRMÉE" : "BROUILLON"
      }</span>
      <div class="date-block">
        <span><strong>Date:</strong> ${fmtDate(invoice.created_at)}</span>
        ${invoice.confirmed_at ? `<span><strong>Confirmée:</strong> ${fmtDate(invoice.confirmed_at)}</span>` : ""}
        ${invoice.paid_at ? `<span><strong>Payée:</strong> ${fmtDate(invoice.paid_at)}</span>` : ""}
      </div>
    </div>
  </div>

  <!-- PARTIES -->
  <div class="parties">
    <!-- Vendor (our shop) -->
    <div class="party">
      <div class="party-label">Émetteur (Client)</div>
      <div class="party-name">${escapeHtml(settings.shop_name)}</div>
      <div class="party-detail">
        ${settings.company_address ? `<span>${escapeHtml(settings.company_address)}</span>` : ""}
        ${settings.company_phone ? `<span>Tél: ${escapeHtml(settings.company_phone)}</span>` : ""}
        ${settings.matricule_fiscal ? `<span>MF: ${escapeHtml(settings.matricule_fiscal)}</span>` : ""}
        ${settings.rc_number ? `<span>RC: ${escapeHtml(settings.rc_number)}</span>` : ""}
      </div>
    </div>
    <!-- Supplier (vendor) -->
    <div class="party">
      <div class="party-label">Fournisseur</div>
      <div class="party-name">${escapeHtml(invoice.supplier_name ?? "—")}</div>
      <div class="party-detail">
        ${invoice.supplier_address ? `<span>${escapeHtml(invoice.supplier_address)}</span>` : ""}
        ${invoice.supplier_phone ? `<span>Tél: ${escapeHtml(invoice.supplier_phone)}</span>` : ""}
        ${invoice.supplier_matricule_fiscal ? `<span>MF: ${escapeHtml(invoice.supplier_matricule_fiscal)}</span>` : ""}
        ${invoice.supplier_rc_number ? `<span>RC: ${escapeHtml(invoice.supplier_rc_number)}</span>` : ""}
      </div>
    </div>
  </div>

  <!-- ITEMS TABLE -->
  <table class="items-table">
    <thead>
      <tr>
        <th style="width:40px" class="center">#</th>
        <th>Désignation</th>
        <th class="center" style="width:60px">Qté</th>
        <th class="num" style="width:100px">P.U. HT (${cur})</th>
        <th class="num" style="width:100px">Total HT (${cur})</th>
        <th class="num" style="width:60px">TVA%</th>
        <th class="num" style="width:100px">TVA (${cur})</th>
      </tr>
    </thead>
    <tbody>
      ${invoice.items.map((item, i) => `
      <tr>
        <td class="center">${i + 1}</td>
        <td>${escapeHtml(item.product_name)}</td>
        <td class="center">${item.quantity}</td>
        <td class="num">${fmt(item.unit_cost)}</td>
        <td class="num">${fmt(item.total_cost)}</td>
        <td class="num">${Number(item.tva_rate)}%</td>
        <td class="num">${fmt(item.tva_amount)}</td>
      </tr>`).join("")}
    </tbody>
  </table>

  <!-- TOTALS -->
  <div class="totals-section">
    <table class="totals-table">
      <tr>
        <td>Total HT</td>
        <td>${fmt(invoice.total_ht)} ${cur}</td>
      </tr>
      <tr>
        <td>TVA</td>
        <td>${fmt(invoice.tva_amount)} ${cur}</td>
      </tr>
      <tr>
        <td>Timbre fiscal</td>
        <td>${fmt(invoice.timbre_fiscal)} ${cur}</td>
      </tr>
      <tr class="line-sep total-row">
        <td>Total TTC</td>
        <td>${fmt(invoice.total_amount)} ${cur}</td>
      </tr>
      ${hasRS ? `
      <tr class="rs-row">
        <td>RS (${Number(invoice.rs_rate)}%)</td>
        <td>−${fmt(invoice.rs_amount)} ${cur}</td>
      </tr>
      <tr class="line-sep net-row">
        <td>Net à payer</td>
        <td>${fmt(invoice.net_a_payer)} ${cur}</td>
      </tr>
      ` : ""}
    </table>
  </div>

  <!-- AMOUNT IN WORDS -->
  <div class="amount-words">
    <strong>Arrêtée la présente facture à la somme de :</strong>
    ${numberToFrenchWords(Number(hasRS ? invoice.net_a_payer : invoice.total_amount))} ${cur}
  </div>

  <!-- PAYMENT HISTORY -->
  ${invoice.payments && invoice.payments.length > 0 ? `
  <div style="margin-bottom:20px">
    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#555;margin-bottom:8px;">
      Historique des paiements
    </div>
    <table class="items-table" style="margin-bottom:0">
      <thead>
        <tr>
          <th>Date</th>
          <th class="num">Montant (${cur})</th>
          <th class="center">Mode</th>
          <th>Référence</th>
        </tr>
      </thead>
      <tbody>
        ${invoice.payments.map((p) => {
          const payDate = p.payment_date
            ? new Date(p.payment_date).toLocaleDateString("fr-TN", { day: "2-digit", month: "short", year: "numeric" })
            : fmtDate(p.created_at);
          const ref = p.cheque_number ? `Chq: ${p.cheque_number}` : p.reference || "—";
          return `<tr>
            <td>${payDate}</td>
            <td class="num">${fmt(p.amount)}</td>
            <td class="center">${p.payment_method}</td>
            <td>${escapeHtml(ref)}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  </div>
  ` : ""}

  <!-- FOOTER -->
  <div class="footer">
    <div class="footer-grid">
      ${settings.rib ? `
      <div class="footer-col">
        <div class="footer-label">Coordonnées bancaires</div>
        <div class="footer-val">RIB: ${escapeHtml(settings.rib)}</div>
      </div>
      ` : ""}
      <div class="footer-col">
        <div class="footer-label">Conditions</div>
        <div class="footer-val">
          Tout retard de paiement entraînera des pénalités de retard conformément à la législation en vigueur.
        </div>
      </div>
    </div>
  </div>

</div>
</body>
</html>`;

  // Open in a new tab/window and trigger print
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    // Popup blocked — fallback to iframe
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.top = "-10000px";
    iframe.style.left = "-10000px";
    iframe.style.width = "0";
    iframe.style.height = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    setTimeout(() => document.body.removeChild(iframe), 5000);
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  // Small delay to let styles load
  setTimeout(() => printWindow.print(), 300);
}

// ---------------------------------------------------------------------------
// XSS prevention
// ---------------------------------------------------------------------------
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
