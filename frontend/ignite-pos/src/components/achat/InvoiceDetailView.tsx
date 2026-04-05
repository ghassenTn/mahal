import { useState } from "react";
import {
  ArrowLeft, Loader2, FileText, Package,
  CheckCircle2, CreditCard, Trash2, Calendar,
  Truck, PackageCheck, Receipt, Banknote, Printer,
} from "lucide-react";
import {
  usePurchaseInvoice,
  useConfirmPurchaseInvoice,
  usePayPurchaseInvoice,
  useDeletePurchaseInvoice,
  useCreditNotesForInvoice,
  type InvoicePayIn,
} from "@/hooks/use-achat";
import { AvoirModal } from "./AvoirModal";
import { ConfirmDialog } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";
import {
  useSettings,
  ALL_PAYMENT_METHODS,
  type PaymentMethodKey,
} from "@/hooks/use-settings";
import { printInvoice } from "@/lib/invoice-pdf";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft: { label: "Brouillon", bg: "hsl(var(--info) / 0.1)", fg: "hsl(var(--info))" },
  confirmed: { label: "Confirmée", bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  partially_paid: { label: "Partiel. payée", bg: "hsl(var(--warning) / 0.1)", fg: "hsl(var(--warning))" },
  paid: { label: "Payée", bg: "hsl(var(--purple) / 0.1)", fg: "hsl(var(--purple))" },
};

export function InvoiceDetailView({
  invoiceId,
  onBack,
}: {
  invoiceId: number;
  onBack: () => void;
}) {
  const { data: invoice, isLoading } = usePurchaseInvoice(invoiceId);
  const { data: settings } = useSettings();
  const confirmMut = useConfirmPurchaseInvoice();
  const payMut = usePayPurchaseInvoice();
  const deleteMut = useDeletePurchaseInvoice();

  const [confirmDialog, setConfirmDialog] = useState(false);
  const [payDialog, setPayDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [avoirModal, setAvoirModal] = useState(false);
  const [error, setError] = useState("");

  const { data: creditNotes } = useCreditNotesForInvoice(invoiceId);

  if (isLoading || !invoice) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const st = STATUS_MAP[invoice.status] ?? STATUS_MAP.draft;
  const isDraft = invoice.status === "draft";
  const canPay = invoice.status === "confirmed" || invoice.status === "partially_paid";
  const canCreateAvoir = invoice.status !== "draft";
  const remaining = Number(invoice.remaining_amount ?? 0);
  const cur = settings?.currency ?? "TND";

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  const handleConfirm = async () => {
    setError("");
    try {
      await confirmMut.mutateAsync(invoice.id);
      setConfirmDialog(false);
      toast.success("Facture confirmée — dette fournisseur enregistrée");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de confirmation");
      setConfirmDialog(false);
    }
  };

  const handleDelete = async () => {
    setError("");
    try {
      await deleteMut.mutateAsync(invoice.id);
      setDeleteDialog(false);
      toast.success("Facture supprimée");
      onBack();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
      setDeleteDialog(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
          Retour aux factures
        </button>

        {settings && (
          <button
            onClick={() => printInvoice(invoice, settings)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground border border-border hover:bg-muted hover:text-foreground transition-all active:scale-[0.97]"
            title="Imprimer / Télécharger PDF"
          >
            <Printer size={15} />
            Imprimer
          </button>
        )}
      </div>

      {error && (
        <div
          className="px-4 py-2.5 rounded-md text-xs"
          style={{
            background: "hsl(var(--destructive) / 0.1)",
            border: "1px solid hsl(var(--destructive) / 0.3)",
            color: "hsl(var(--destructive))",
          }}
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
        {/* Left: info */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <FileText size={18} />
                {invoice.reference}
              </h3>
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                style={{ background: st.bg, color: st.fg }}
              >
                {st.label}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              {/* Supplier invoice number */}
              {invoice.supplier_invoice_number && (
                <div className="flex items-center gap-2">
                  <Receipt size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">N° Facture fourn.:</span>
                  <span className="text-foreground font-medium font-mono text-xs">{invoice.supplier_invoice_number}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Truck size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Fournisseur:</span>
                <span className="text-foreground font-medium">{invoice.supplier_name ?? "—"}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Créée le:</span>
                <span className="text-foreground">{formatDate(invoice.created_at)}</span>
              </div>
              {invoice.confirmed_at && (
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Confirmée le:</span>
                  <span className="text-foreground">{formatDate(invoice.confirmed_at)}</span>
                </div>
              )}
              {invoice.paid_at && (
                <div className="flex items-center gap-2">
                  <CreditCard size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Payée le:</span>
                  <span className="text-foreground">{formatDate(invoice.paid_at)}</span>
                </div>
              )}
              {invoice.notes && (
                <div className="flex items-start gap-2">
                  <FileText size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">Notes:</span>
                  <span className="text-foreground">{invoice.notes}</span>
                </div>
              )}

              {/* Linked receipts */}
              {invoice.goods_receipt_ids.length > 0 && (
                <div className="flex items-start gap-2">
                  <PackageCheck size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">BR liés:</span>
                  <div className="flex flex-wrap gap-1">
                    {invoice.goods_receipt_ids.map((grId) => (
                      <span
                        key={grId}
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-foreground"
                      >
                        BR #{grId}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Tax breakdown */}
            <div className="border-t border-border pt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total HT</span>
                <span className="tabular-nums">{Number(invoice.total_ht).toFixed(3)} {cur}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">TVA</span>
                <span className="tabular-nums">{Number(invoice.tva_amount).toFixed(3)} {cur}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Timbre fiscal</span>
                <span className="tabular-nums">{Number(invoice.timbre_fiscal).toFixed(3)} {cur}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Total TTC</span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {Number(invoice.total_amount).toFixed(3)} {cur}
                </span>
              </div>
              {/* Retenue à la source */}
              {Number(invoice.rs_amount) > 0 && (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">RS ({Number(invoice.rs_rate)}%)</span>
                    <span className="tabular-nums text-red-400">−{Number(invoice.rs_amount).toFixed(3)} {cur}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2">
                    <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Net à payer</span>
                    <span className="text-lg font-bold text-primary tabular-nums">
                      {Number(invoice.net_a_payer).toFixed(3)} {cur}
                    </span>
                  </div>
                </>
              )}
              {/* Payment progress */}
              {invoice.status !== "draft" && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Payé</span>
                    <span className="tabular-nums text-emerald-500 font-medium">{Number(invoice.amount_paid).toFixed(3)} {cur}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-semibold">Reste à payer</span>
                    <span className={`tabular-nums font-bold ${remaining > 0 ? "text-amber-500" : "text-emerald-500"}`}>
                      {remaining.toFixed(3)} {cur}
                    </span>
                  </div>
                  {/* Progress bar */}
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
          </div>

          {/* Actions */}
          <div className="space-y-2">
            {isDraft && (
              <>
                <button
                  onClick={() => setConfirmDialog(true)}
                  disabled={confirmMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-[13px] bg-foreground text-background shadow-sm hover:bg-foreground/90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {confirmMut.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  Confirmer la facture
                </button>

                <button
                  onClick={() => setDeleteDialog(true)}
                  disabled={deleteMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-[13px] text-destructive border border-destructive/30 hover:bg-destructive/10 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Trash2 size={15} />
                  Supprimer
                </button>
              </>
            )}

            {canPay && (
              <button
                onClick={() => setPayDialog(true)}
                disabled={payMut.isPending}
                className="w-full py-2.5 rounded-md font-medium text-[13px] bg-background text-foreground border border-border shadow-sm hover:bg-muted transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {payMut.isPending ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={15} />}
                Enregistrer un paiement
              </button>
            )}

            {canCreateAvoir && (
              <button
                onClick={() => setAvoirModal(true)}
                className="w-full py-2.5 rounded-md font-medium text-[13px] bg-amber-500/10 text-amber-600 border border-amber-500/30 shadow-sm hover:bg-amber-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <PackageCheck size={15} />
                Créer un Avoir
              </button>
            )}
          </div>

        </div>

        {/* Right: items + payment history */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Package size={16} />
              Lignes ({invoice.items.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                    <th className="text-center px-3 py-2.5 font-semibold w-20">Qté</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-24">P.U. HT</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-24">Total HT</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-20">TVA%</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-24">TVA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {invoice.items.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-3">
                        <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {Number(item.unit_cost).toFixed(3)} {cur}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">
                        {Number(item.total_cost).toFixed(3)} {cur}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                        {Number(item.tva_rate)}%
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {Number(item.tva_amount).toFixed(3)} {cur}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border">
                    <td colSpan={3} className="px-3 pt-3 text-right text-sm text-muted-foreground">
                      Total HT
                    </td>
                    <td className="px-3 pt-3 text-right text-sm tabular-nums">
                      {Number(invoice.total_ht).toFixed(3)} {cur}
                    </td>
                    <td className="px-3 pt-3 text-right text-sm text-muted-foreground">TVA</td>
                    <td className="px-3 pt-3 text-right text-sm tabular-nums">
                      {Number(invoice.tva_amount).toFixed(3)} {cur}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="px-3 pt-1 text-right text-sm text-muted-foreground">
                      Timbre fiscal
                    </td>
                    <td className="px-3 pt-1 text-right text-sm tabular-nums">
                      {Number(invoice.timbre_fiscal).toFixed(3)} {cur}
                    </td>
                  </tr>
                  <tr className="border-t border-border">
                    <td colSpan={5} className="px-3 pt-3 text-right text-sm font-semibold text-foreground">
                      Total TTC
                    </td>
                    <td className="px-3 pt-3 text-right text-sm font-bold text-primary tabular-nums">
                      {Number(invoice.total_amount).toFixed(3)} {cur}
                    </td>
                  </tr>
                  {Number(invoice.rs_amount) > 0 && (
                    <>
                      <tr>
                        <td colSpan={5} className="px-3 pt-1 text-right text-sm text-destructive">
                          RS ({Number(invoice.rs_rate)}%)
                        </td>
                        <td className="px-3 pt-1 text-right text-sm tabular-nums text-destructive">
                          −{Number(invoice.rs_amount).toFixed(3)} {cur}
                        </td>
                      </tr>
                      <tr className="border-t border-border">
                        <td colSpan={5} className="px-3 pt-3 text-right text-sm font-semibold text-foreground">
                          Net à payer
                        </td>
                        <td className="px-3 pt-3 text-right text-sm font-bold text-foreground tabular-nums">
                          {Number(invoice.net_a_payer).toFixed(3)} {cur}
                        </td>
                      </tr>
                    </>
                  )}
                </tfoot>
              </table>
            </div>
          </div>

          {/* Payment history */}
          {invoice.payments && invoice.payments.length > 0 && (
            <div className="bg-card border border-border rounded-lg p-5 space-y-3">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Banknote size={14} />
                Historique des paiements ({invoice.payments.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="text-left px-2 py-2 font-semibold">Date</th>
                      <th className="text-right px-2 py-2 font-semibold">Montant</th>
                      <th className="text-center px-2 py-2 font-semibold">Mode</th>
                      <th className="text-left px-2 py-2 font-semibold">Référence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {invoice.payments.map((p) => {
                      const payDate = p.payment_date
                        ? new Date(p.payment_date).toLocaleDateString("fr-TN", { day: "2-digit", month: "short", year: "numeric" })
                        : formatDate(p.created_at);
                      const refInfo = p.cheque_number
                        ? `Chq: ${p.cheque_number}`
                        : p.reference || "—";
                      return (
                        <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-2 py-2 text-foreground whitespace-nowrap">{payDate}</td>
                          <td className="px-2 py-2 text-right font-medium tabular-nums text-foreground">
                            {Number(p.amount).toFixed(3)} {cur}
                          </td>
                          <td className="px-2 py-2 text-center">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground uppercase">
                              {p.payment_method}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-muted-foreground text-xs">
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
            </div>
          )}

          {/* Credit Notes History */}
          {creditNotes && creditNotes.length > 0 && (
            <div className="bg-card border border-border rounded-lg p-5 space-y-3">
              <h4 className="text-sm font-bold text-amber-600 flex items-center gap-2">
                <Receipt size={14} />
                Avoirs liés ({creditNotes.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="text-left px-2 py-2 font-semibold">Référence</th>
                      <th className="text-left px-2 py-2 font-semibold">Date</th>
                      <th className="text-right px-2 py-2 font-semibold">Montant</th>
                      <th className="text-center px-2 py-2 font-semibold">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {creditNotes.map((cn) => {
                      const cnDate = new Date(cn.created_at).toLocaleDateString("fr-TN", { 
                        day: "2-digit", month: "short", year: "numeric" 
                      });
                      return (
                        <tr key={cn.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-2 py-2 font-mono text-xs font-bold text-foreground">{cn.reference}</td>
                          <td className="px-2 py-2 text-muted-foreground whitespace-nowrap">{cnDate}</td>
                          <td className="px-2 py-2 text-right font-medium tabular-nums text-amber-600">
                            −{Number(cn.net_credit).toFixed(3)} {cur}
                          </td>
                          <td className="px-2 py-2 text-center text-[10px]">
                            <span className={`px-1.5 py-0.5 rounded ${
                              cn.status === 'validated' 
                                ? "bg-emerald-500/10 text-emerald-600" 
                                : "bg-info/10 text-info"
                            }`}>
                              {cn.status === 'validated' ? 'Validé' : 'Brouillon'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirmDialog}
        onClose={() => setConfirmDialog(false)}
        onConfirm={handleConfirm}
        title="Confirmer la facture"
        message={`Confirmer "${invoice.reference}" ? La dette fournisseur sera enregistrée (${Number(invoice.net_a_payer).toFixed(3)} ${cur}).`}
        loading={confirmMut.isPending}
        confirmLabel="Confirmer"
        variant="primary"
      />

      {/* Pay dialog — supports partial payments */}
      <PaymentDialog
        open={payDialog}
        onClose={() => setPayDialog(false)}
        remaining={remaining}
        loading={payMut.isPending}
        onPay={async (data) => {
          setError("");
          try {
            await payMut.mutateAsync({ invoiceId: invoice.id, ...data });
            setPayDialog(false);
            toast.success(`Paiement de ${data.amount.toFixed(3)} ${cur} enregistré`);
          } catch (err) {
            setError((err as ApiError).detail ?? "Erreur de paiement");
          }
        }}
      />

      {/* Delete dialog */}
      <ConfirmDialog
        open={deleteDialog}
        onClose={() => setDeleteDialog(false)}
        onConfirm={handleDelete}
        title="Supprimer la facture"
        message={`Êtes-vous sûr de vouloir supprimer "${invoice.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />

      <AvoirModal
        open={avoirModal}
        invoice={invoice}
        onClose={() => setAvoirModal(false)}
        onSuccess={() => {}}
      />
    </div>
  );
}


// ---------------------------------------------------------------------------
// PaymentDialog — Full payment modal with editable amount + reference fields
// ---------------------------------------------------------------------------
function PaymentDialog({
  open,
  onClose,
  remaining,
  loading,
  onPay,
}: {
  open: boolean;
  onClose: () => void;
  remaining: number;
  loading: boolean;
  onPay: (data: InvoicePayIn) => void;
}) {
  const { data: settings } = useSettings();
  const cur = settings?.currency ?? "TND";
  const [amount, setAmount] = useState(remaining);
  const [method, setMethod] = useState<PaymentMethodKey>("cash");
  const [chequeNumber, setChequeNumber] = useState("");
  const [chequeDueDate, setChequeDueDate] = useState("");
  const [payRef, setPayRef] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [notes, setNotes] = useState("");
  const [initialized, setInitialized] = useState(false);

  // Reset when opening
  if (open && !initialized) {
    setAmount(remaining);
    setMethod("cash");
    setChequeNumber("");
    setChequeDueDate("");
    setPayRef("");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setInitialized(true);
  }
  if (!open && initialized) {
    setInitialized(false);
  }

  if (!open) return null;

  const activeMethods = settings?.active_payment_methods ?? ["cash"];
  const methods = ALL_PAYMENT_METHODS.filter((m) => activeMethods.includes(m.key));
  const isCheque = method === "cheque";
  const needsRef = method === "tpe" || method === "virement";
  const canSubmit = !loading && amount > 0 && amount <= remaining && (!isCheque || chequeNumber.trim().length > 0);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onPay({
      amount,
      payment_method: method,
      ...(isCheque && {
        cheque_number: chequeNumber.trim(),
        cheque_due_date: chequeDueDate || undefined,
      }),
      reference: payRef.trim() || undefined,
      payment_date: paymentDate || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-lg w-full max-w-md mx-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-primary" />
            <h3 className="text-base font-semibold text-foreground">Enregistrer un paiement</h3>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors">
            ×
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Remaining amount display */}
          <div className="flex items-center justify-between bg-muted/50 rounded-lg p-3">
            <span className="text-sm text-muted-foreground font-medium">Reste à payer</span>
            <span className="text-lg font-bold text-amber-400 tabular-nums">{remaining.toFixed(3)} {cur}</span>
          </div>

          {/* Payment date */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Date de paiement
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Editable amount */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Montant à payer *
            </label>
            <input
              type="number"
              step="0.001"
              min={0.001}
              max={remaining}
              value={amount}
              onChange={(e) => setAmount(Math.min(Number(e.target.value), remaining))}
              className="w-full px-3 py-2.5 rounded-md border border-border bg-background text-sm text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Method selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Mode de paiement
            </label>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all text-left text-sm font-medium ${method === m.key
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border hover:border-muted-foreground/30 text-muted-foreground"
                    }`}
                >
                  <span className="text-lg">{m.icon}</span>
                  <span className="truncate">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cheque-specific fields */}
          {isCheque && (
            <div className="space-y-3 p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg animate-in slide-in-from-top-2 duration-200">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Numéro du chèque *
                </label>
                <input
                  type="text"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  placeholder="Ex: 1234567"
                  className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  autoFocus
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Date d'échéance
                </label>
                <input
                  type="date"
                  value={chequeDueDate}
                  onChange={(e) => setChequeDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
          )}

          {/* Reference field for tpe/virement */}
          {needsRef && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {method === "tpe" ? "N° ticket TPE" : "N° virement"}
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Référence du paiement..."
                className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Notes optionnelles..."
              className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-5 border-t border-border">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-50 shadow-sm"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <CreditCard size={14} />
            )}
            Confirmer le paiement
          </button>
        </div>
      </div>
    </div>
  );
}
