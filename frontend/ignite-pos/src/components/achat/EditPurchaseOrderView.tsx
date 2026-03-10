import { useState, useRef, useCallback, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Plus, Trash2, ChevronRight,
  Smartphone, Box, Truck, Search, X,
} from "lucide-react";
import {
  usePurchaseOrder,
  useUpdatePurchaseOrder,
  useSuppliers,
  type PurchaseOrderItemIn,
  type PurchaseOrderOut,
  type PurchaseOrderUpdateIn,
} from "@/hooks/use-achat";
import { useProducts, type Product } from "@/hooks/use-catalog";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";

/**
 * EditPurchaseOrderView — edit a DRAFT purchase order.
 * Since the backend only supports updating supplier/notes (no item-level edits),
 * we delete & recreate by using the create endpoint after user confirms.
 * However we keep it simple: edit header only. Items are fixed at creation.
 *
 * If item editing becomes available, extend here.
 */
export function EditPurchaseOrderView({
  orderId,
  onBack,
  onSaved,
}: {
  orderId: number;
  onBack: () => void;
  onSaved: (orderId: number) => void;
}) {
  const { data: order, isLoading } = usePurchaseOrder(orderId);
  const { data: suppliers = [] } = useSuppliers();
  const updateMut = useUpdatePurchaseOrder();

  const [supplierId, setSupplierId] = useState<number | null | undefined>(undefined);
  const [notes, setNotes] = useState<string | undefined>(undefined);
  const [error, setError] = useState("");

  // Initialize from loaded data
  const effectiveSupplierId = supplierId === undefined ? (order?.supplier_id ?? null) : supplierId;
  const effectiveNotes = notes === undefined ? (order?.notes ?? "") : notes;

  if (isLoading || !order) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (order.status !== "draft") {
    return (
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
          Retour
        </button>
        <div className="text-center py-12 text-muted-foreground">
          Ce bon de commande ne peut plus être modifié (statut: {order.status}).
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const data: PurchaseOrderUpdateIn = {
      supplier_id: effectiveSupplierId,
      notes: effectiveNotes || null,
    };

    try {
      await updateMut.mutateAsync({ id: order.id, data });
      toast.success("Bon de commande mis à jour");
      onSaved(order.id);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de mise à jour");
    }
  };

  return (
    <div className="space-y-4">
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

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
          {/* Left: editable header */}
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-lg p-6 space-y-5">
              <h3 className="text-base font-bold text-foreground">
                Modifier — {order.reference}
              </h3>

              <div className="space-y-4">
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Truck size={11} /> Fournisseur
                  </div>
                  <select
                    value={effectiveSupplierId ?? ""}
                    onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                  >
                    <option value="">— Aucun —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Notes</div>
                  <textarea
                    value={effectiveNotes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes optionnelles..."
                    rows={3}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={updateMut.isPending}
              className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {updateMut.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  Enregistrer
                  <ChevronRight size={14} />
                </>
              )}
            </button>
          </div>

          {/* Right: read-only items */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-foreground">
              Articles (non modifiables)
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                    <th className="text-center px-3 py-2.5 font-semibold w-20">Qté</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-24">P.U.</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-24">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {order.items.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-3">
                        <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {Number(item.unit_cost).toFixed(2)} DT
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">
                        {Number(item.total_cost).toFixed(2)} DT
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border">
                    <td colSpan={3} className="px-3 pt-3 text-right text-sm font-semibold text-foreground">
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
      </form>
    </div>
  );
}
