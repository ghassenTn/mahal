import { useState } from "react";
import {
  ArrowLeft, Loader2, Truck, FileText, Package,
  CheckCircle2, Pencil, Trash2, Calendar, Hash,
  Send, ClipboardList,
} from "lucide-react";
import {
  usePurchaseOrder,
  useSendPurchaseOrder,
  useDeletePurchaseOrder,
  useUpdatePurchaseOrder,
  useSuppliers,
  type PurchaseOrderOut,
  type PurchaseOrderUpdateIn,
} from "@/hooks/use-achat";
import { Modal, ConfirmDialog } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:              { label: "Brouillon",        bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  sent:               { label: "Envoyé",           bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  partially_received: { label: "Partiel. reçu",    bg: "hsl(var(--warning) / 0.1)", fg: "hsl(var(--warning))" },
  fully_received:     { label: "Entièrement reçu", bg: "hsl(var(--purple) / 0.1)",  fg: "hsl(var(--purple))" },
};

export function PurchaseOrderDetailView({
  orderId,
  onBack,
  onEdit,
  onCreateReceipt,
}: {
  orderId: number;
  onBack: () => void;
  onEdit?: (orderId: number) => void;
  onCreateReceipt?: (orderId: number) => void;
}) {
  const { data: order, isLoading } = usePurchaseOrder(orderId);
  const sendMut = useSendPurchaseOrder();
  const deleteMut = useDeletePurchaseOrder();
  const updateMut = useUpdatePurchaseOrder();
  const { data: suppliers = [] } = useSuppliers();

  const [sendConfirm, setSendConfirm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [editHeaderOpen, setEditHeaderOpen] = useState(false);
  const [error, setError] = useState("");

  if (isLoading || !order) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const st = STATUS_MAP[order.status] ?? STATUS_MAP.draft;
  const isDraft = order.status === "draft";
  const isSent = order.status === "sent" || order.status === "partially_received";

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  const handleSend = async () => {
    setError("");
    try {
      await sendMut.mutateAsync(order.id);
      setSendConfirm(false);
      toast.success("Bon de commande envoyé");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur d'envoi");
      setSendConfirm(false);
    }
  };

  const handleDelete = async () => {
    setError("");
    try {
      await deleteMut.mutateAsync(order.id);
      setDeleteConfirm(false);
      toast.success("Bon de commande supprimé");
      onBack();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
      setDeleteConfirm(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Back */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux bons de commande
      </button>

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
        {/* Left: Info */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-6 space-y-5">
            {/* Header line */}
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <ClipboardList size={18} />
                {order.reference}
              </h3>
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                style={{ background: st.bg, color: st.fg }}
              >
                {st.label}
              </span>
            </div>

            {/* Info rows */}
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <Truck size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Fournisseur:</span>
                <span className="text-foreground font-medium">{order.supplier_name ?? "—"}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Créé le:</span>
                <span className="text-foreground">{formatDate(order.created_at)}</span>
              </div>
              {order.sent_at && (
                <div className="flex items-center gap-2">
                  <Send size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Envoyé le:</span>
                  <span className="text-foreground">{formatDate(order.sent_at)}</span>
                </div>
              )}
              {order.notes && (
                <div className="flex items-start gap-2">
                  <FileText size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">Notes:</span>
                  <span className="text-foreground">{order.notes}</span>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Total commande</span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {Number(order.total_cost).toFixed(2)} DT
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="space-y-2">
            {isDraft && (
              <>
                <button
                  onClick={() => setSendConfirm(true)}
                  disabled={sendMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-sm bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {sendMut.isPending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                  Envoyer au fournisseur
                </button>

                <button
                  onClick={() => onEdit?.(order.id)}
                  className="w-full py-2.5 rounded-md font-medium text-sm bg-muted text-foreground border border-border hover:bg-muted/80 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Pencil size={15} />
                  Modifier
                </button>

                <button
                  onClick={() => setDeleteConfirm(true)}
                  disabled={deleteMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-sm text-destructive border border-destructive/30 hover:bg-destructive/10 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Trash2 size={15} />
                  Supprimer
                </button>
              </>
            )}

            {isSent && onCreateReceipt && (
              <button
                onClick={() => onCreateReceipt(order.id)}
                className="w-full py-2.5 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Package size={15} />
                Créer un bon de réception
              </button>
            )}

            {isDraft && (
              <button
                onClick={() => setEditHeaderOpen(true)}
                className="w-full py-2.5 rounded-md font-medium text-sm text-muted-foreground border border-border hover:bg-muted/50 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Pencil size={13} />
                Modifier en-tête
              </button>
            )}
          </div>
        </div>

        {/* Right: Items */}
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Package size={16} />
            Articles ({order.items.length})
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                  <th className="text-center px-3 py-2.5 font-semibold w-20">Commandé</th>
                  <th className="text-center px-3 py-2.5 font-semibold w-20">Reçu</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-24">P.U.</th>
                  <th className="text-right px-3 py-2.5 font-semibold w-24">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {order.items.map((item) => {
                  const receivedPercent = item.quantity > 0 ? (item.received_qty / item.quantity) * 100 : 0;
                  return (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Hash size={12} className="text-muted-foreground" />
                          <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className={`tabular-nums font-medium ${
                            item.received_qty >= item.quantity
                              ? "text-emerald-400"
                              : item.received_qty > 0
                                ? "text-amber-400"
                                : "text-muted-foreground"
                          }`}>
                            {item.received_qty}
                          </span>
                          {item.quantity > 0 && (
                            <div className="w-12 h-1 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.min(receivedPercent, 100)}%`,
                                  background: receivedPercent >= 100
                                    ? "hsl(var(--success))"
                                    : "hsl(var(--warning))",
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {Number(item.unit_cost).toFixed(2)} DT
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">
                        {Number(item.total_cost).toFixed(2)} DT
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border">
                  <td colSpan={4} className="px-3 pt-3 text-right text-sm font-semibold text-foreground">
                    Total
                  </td>
                  <td className="px-3 pt-3 text-right text-sm font-bold text-primary tabular-nums">
                    {Number(order.total_cost).toFixed(2)} DT
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Send confirm */}
      <ConfirmDialog
        open={sendConfirm}
        onClose={() => setSendConfirm(false)}
        onConfirm={handleSend}
        title="Envoyer le bon de commande"
        message={`Envoyer "${order.reference}" au fournisseur ? Le bon ne pourra plus être modifié.`}
        loading={sendMut.isPending}
        confirmLabel="Envoyer"
        variant="primary"
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Supprimer le bon de commande"
        message={`Êtes-vous sûr de vouloir supprimer "${order.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />

      {/* Edit header modal */}
      {editHeaderOpen && (
        <EditHeaderModal
          order={order}
          suppliers={suppliers}
          onClose={() => setEditHeaderOpen(false)}
          onSaved={() => setEditHeaderOpen(false)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Edit Header Modal
// ---------------------------------------------------------------------------
function EditHeaderModal({
  order,
  suppliers,
  onClose,
  onSaved,
}: {
  order: PurchaseOrderOut;
  suppliers: { id: number; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const updateMut = useUpdatePurchaseOrder();
  const [supplierId, setSupplierId] = useState<number | null>(order.supplier_id);
  const [notes, setNotes] = useState(order.notes ?? "");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const data: PurchaseOrderUpdateIn = {
      supplier_id: supplierId,
      notes: notes || null,
    };
    try {
      await updateMut.mutateAsync({ id: order.id, data });
      onSaved();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de mise à jour");
    }
  };

  return (
    <Modal title="Modifier l'en-tête" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="px-3 py-2 rounded text-xs text-destructive bg-destructive/10 border border-destructive/30">
            {error}
          </div>
        )}
        <div>
          <label className="text-xs text-muted-foreground">Fournisseur</label>
          <select
            value={supplierId ?? ""}
            onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : null)}
            className="w-full mt-1 px-3 py-2.5 rounded-md bg-muted/50 border border-border text-sm text-foreground outline-none focus:border-primary"
          >
            <option value="">— Aucun —</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full mt-1 px-3 py-2.5 rounded-md bg-muted/50 border border-border text-sm text-foreground outline-none focus:border-primary resize-none"
          />
        </div>
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm border border-border text-muted-foreground hover:text-foreground transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={updateMut.isPending}
            className="px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-2"
          >
            {updateMut.isPending && <Loader2 size={14} className="animate-spin" />}
            Enregistrer
          </button>
        </div>
      </form>
    </Modal>
  );
}
