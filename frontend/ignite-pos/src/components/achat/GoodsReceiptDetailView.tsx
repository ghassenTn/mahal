import { useState } from "react";
import {
  ArrowLeft, Loader2, Package, PackageCheck,
  CheckCircle2, Trash2, Calendar, MapPin, FileText,
  Smartphone, Box, ClipboardList, Hash, Receipt,
} from "lucide-react";
import {
  useGoodsReceipt,
  useValidateGoodsReceipt,
  useDeleteGoodsReceipt,
} from "@/hooks/use-achat";
import { ConfirmDialog } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:     { label: "Brouillon", bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  validated: { label: "Validé",    bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
};

export function GoodsReceiptDetailView({
  receiptId,
  onBack,
}: {
  receiptId: number;
  onBack: () => void;
}) {
  const { data: receipt, isLoading } = useGoodsReceipt(receiptId);
  const validateMut = useValidateGoodsReceipt();
  const deleteMut = useDeleteGoodsReceipt();

  const [validateConfirm, setValidateConfirm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [error, setError] = useState("");

  if (isLoading || !receipt) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const st = STATUS_MAP[receipt.status] ?? STATUS_MAP.draft;
  const isDraft = receipt.status === "draft";

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  const handleValidate = async () => {
    setError("");
    try {
      await validateMut.mutateAsync(receipt.id);
      setValidateConfirm(false);
      toast.success("Bon de réception validé — stock mis à jour");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de validation");
      setValidateConfirm(false);
    }
  };

  const handleDelete = async () => {
    setError("");
    try {
      await deleteMut.mutateAsync(receipt.id);
      setDeleteConfirm(false);
      toast.success("Bon de réception supprimé");
      onBack();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
      setDeleteConfirm(false);
    }
  };

  const totalQty = receipt.items.reduce((s, it) => s + it.quantity, 0);

  return (
    <div className="space-y-4">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux bons de réception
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
        {/* Left: info */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <PackageCheck size={18} />
                {receipt.reference}
              </h3>
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                style={{ background: st.bg, color: st.fg }}
              >
                {st.label}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <ClipboardList size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Bon de commande:</span>
                <span className="text-foreground font-medium font-mono text-xs">{receipt.purchase_order_ref ?? "—"}</span>
              </div>
              {receipt.supplier_bl_number && (
                <div className="flex items-center gap-2">
                  <Receipt size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">N° BL fournisseur:</span>
                  <span className="text-foreground font-medium font-mono text-xs">{receipt.supplier_bl_number}</span>
                </div>
              )}
              {receipt.location_name && (
                <div className="flex items-center gap-2">
                  <MapPin size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Emplacement:</span>
                  <span className="text-foreground font-medium">{receipt.location_name}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Créé le:</span>
                <span className="text-foreground">{formatDate(receipt.created_at)}</span>
              </div>
              {receipt.validated_at && (
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground">Validé le:</span>
                  <span className="text-foreground">{formatDate(receipt.validated_at)}</span>
                </div>
              )}
              {receipt.notes && (
                <div className="flex items-start gap-2">
                  <FileText size={14} className="text-muted-foreground shrink-0 mt-0.5" />
                  <span className="text-muted-foreground">Notes:</span>
                  <span className="text-foreground">{receipt.notes}</span>
                </div>
              )}
            </div>

            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Total unités reçues</span>
                <span className="text-lg font-bold text-primary tabular-nums">{totalQty}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2">
            {isDraft && (
              <>
                <button
                  onClick={() => setValidateConfirm(true)}
                  disabled={validateMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-sm bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {validateMut.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  Valider (entrée en stock)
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
          </div>
        </div>

        {/* Right: items */}
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Package size={16} />
            Articles ({receipt.items.length})
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                  <th className="text-center px-3 py-2.5 font-semibold w-20">Quantité</th>
                  <th className="text-left px-3 py-2.5 font-semibold">N° de série</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {receipt.items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        {item.serial_numbers.length > 0 ? (
                          <Smartphone size={14} className="text-orange-400 shrink-0" />
                        ) : (
                          <Box size={14} className="text-primary shrink-0" />
                        )}
                        <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                    <td className="px-3 py-3">
                      {item.serial_numbers.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.serial_numbers.map((sn) => (
                            <span
                              key={sn}
                              className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-300"
                            >
                              {sn}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Validate confirm */}
      <ConfirmDialog
        open={validateConfirm}
        onClose={() => setValidateConfirm(false)}
        onConfirm={handleValidate}
        title="Valider le bon de réception"
        message={`Valider "${receipt.reference}" ? Les articles seront ajoutés au stock. Cette action est irréversible.`}
        loading={validateMut.isPending}
        confirmLabel="Valider"
        variant="primary"
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Supprimer le bon de réception"
        message={`Êtes-vous sûr de vouloir supprimer "${receipt.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </div>
  );
}
