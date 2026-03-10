import { useState, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Truck, MapPin, FileText, Package,
  CheckCircle2, CreditCard, Plus, Trash2, ChevronRight,
  Smartphone, Box, Calendar, Hash, AlertTriangle, Pencil,
  Check, X,
} from "lucide-react";
import {
  usePurchase,
  useValidatePurchase,
  usePayPurchase,
  useAddPurchaseItem,
  useRemovePurchaseItem,
  useUpdatePurchase,
  useUpdatePurchaseItem,
  useSuppliers,
  type PurchaseItemIn,
  type PurchaseItemOut,
  type PurchaseItemUpdateIn,
  type PurchaseOut,
  type PurchaseUpdateIn,
} from "@/hooks/use-achat";
import { useEmplacements } from "@/hooks/use-inventory";
import { useProducts, type Product } from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "@/components/catalog/CategoriesTab";
import { PaymentMethodModal, type PaymentResult } from "@/components/PaymentMethodModal";
import type { ApiError } from "@/lib/api";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:     { label: "Brouillon", bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  validated: { label: "Validé",    bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  paid:      { label: "Payé",      bg: "hsl(var(--purple) / 0.1)",  fg: "hsl(var(--purple))" },
};

export function PurchaseDetailView({
  purchaseId,
  onBack,
}: {
  purchaseId: number;
  onBack: () => void;
}) {
  const { data: purchase, isLoading } = usePurchase(purchaseId);
  const validateMut = useValidatePurchase();
  const payMut = usePayPurchase();
  const addItemMut = useAddPurchaseItem();
  const removeItemMut = useRemovePurchaseItem();
  const updateMut = useUpdatePurchase();
  const updateItemMut = useUpdatePurchaseItem();

  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editHeaderOpen, setEditHeaderOpen] = useState(false);
  const [editItemTarget, setEditItemTarget] = useState<PurchaseItemOut | null>(null);
  const [validateConfirm, setValidateConfirm] = useState(false);
  const [payConfirm, setPayConfirm] = useState(false);
  const [removeItemTarget, setRemoveItemTarget] = useState<number | null>(null);
  const [error, setError] = useState("");

  if (isLoading || !purchase) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const st = STATUS_MAP[purchase.status] ?? STATUS_MAP.draft;
  const isDraft = purchase.status === "draft";
  const isValidated = purchase.status === "validated";
  const canEdit = isDraft || isValidated; // can edit until paid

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
      await validateMut.mutateAsync(purchase.id);
      setValidateConfirm(false);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de validation");
      setValidateConfirm(false);
    }
  };

  const handlePay = async (payData?: PaymentResult) => {
    setError("");
    try {
      await payMut.mutateAsync({
        purchaseId: purchase.id,
        payment_method: payData?.payment_method ?? "cash",
        cheque_number: payData?.cheque_number,
        cheque_due_date: payData?.cheque_due_date,
      });
      setPayConfirm(false);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de paiement");
      setPayConfirm(false);
    }
  };

  const handleRemoveItem = async () => {
    if (removeItemTarget === null) return;
    setError("");
    try {
      await removeItemMut.mutateAsync({ purchaseId: purchase.id, itemId: removeItemTarget });
      setRemoveItemTarget(null);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
      setRemoveItemTarget(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux bons d'achat
      </button>

      {/* Error */}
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

      {/* ── Two-column layout ───────────────────────── */}
      <div className="grid grid-cols-[360px_1fr] gap-4 items-start">
        {/* ─── Left: Informations ──────────────────── */}
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">Informations</h3>
            <div className="flex items-center gap-2">
              {canEdit && (
                <button
                  onClick={() => setEditHeaderOpen(true)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title="Modifier"
                >
                  <Pencil size={13} />
                </button>
              )}
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                style={{ background: st.bg, color: st.fg }}
              >
                {st.label}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Référence</div>
              <div className="text-sm font-semibold text-foreground">{purchase.reference}</div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Truck size={11} /> Fournisseur
              </div>
              <div className="text-sm text-foreground">{purchase.supplier_name ?? "Non spécifié"}</div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <MapPin size={11} /> Emplacement
              </div>
              <div className="text-sm text-foreground">{purchase.location_name ?? "Par défaut"}</div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Calendar size={11} /> Créé le
              </div>
              <div className="text-sm text-foreground">{formatDate(purchase.created_at)}</div>
            </div>

            {purchase.validated_at && (
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <CheckCircle2 size={11} /> Validé le
                </div>
                <div className="text-sm text-foreground">{formatDate(purchase.validated_at)}</div>
              </div>
            )}

            {purchase.paid_at && (
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <CreditCard size={11} /> Payé le
                </div>
                <div className="text-sm text-foreground">{formatDate(purchase.paid_at)}</div>
              </div>
            )}

            {purchase.notes && (
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Notes</div>
                <div className="text-sm text-foreground">{purchase.notes}</div>
              </div>
            )}

            {/* Stats */}
            <div className="border-t border-border pt-4">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2">Récapitulatif</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xl font-bold text-foreground tabular-nums">{purchase.items.length}</div>
                  <div className="text-[11px] text-muted-foreground">Articles</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-foreground tabular-nums">
                    {purchase.items.reduce((s, it) => s + it.quantity, 0)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">Quantité totale</div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider">Coût total</div>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {Number(purchase.total_cost).toFixed(2)} DT
                </span>
              </div>
            </div>

            {/* Lifecycle actions */}
            {(isDraft || isValidated) && (
              <div className="border-t border-border pt-4 flex gap-2">
                {isDraft && (
                  <button
                    onClick={() => setValidateConfirm(true)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-md text-sm font-medium text-white transition-all hover:opacity-90 active:scale-[0.98]"
                    style={{ background: "hsl(var(--success))" }}
                  >
                    <CheckCircle2 size={15} />
                    Valider
                  </button>
                )}
                {isValidated && (
                  <button
                    onClick={() => setPayConfirm(true)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-md text-sm font-medium text-white transition-all hover:opacity-90 active:scale-[0.98]"
                    style={{ background: "hsl(var(--purple))" }}
                  >
                    <CreditCard size={15} />
                    Marquer payé
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ─── Right: Articles table ────────────────── */}
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-bold text-foreground">Articles</h3>
            {canEdit && (
              <button
                onClick={() => setAddItemOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98]"
              >
                <Plus size={15} />
                <span>Ajouter</span>
              </button>
            )}
          </div>

          {purchase.items.length === 0 ? (
            <EmptyState
              icon={<Package size={22} />}
              label="Aucun article"
              sublabel="Ajoutez des articles à ce bon d'achat"
            />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                  <th className="text-center px-3 py-2.5 font-semibold">Qté</th>
                  <th className="text-right px-3 py-2.5 font-semibold">P.U.</th>
                  <th className="text-right px-3 py-2.5 font-semibold">Total</th>
                  {canEdit && <th className="px-3 py-2.5 w-10"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {purchase.items.map((item, i) =>
                  editItemTarget?.id === item.id ? (
                    <EditableItemRow
                      key={item.id}
                      item={item}
                      purchaseId={purchase.id}
                      updateItemMut={updateItemMut}
                      onCancel={() => setEditItemTarget(null)}
                      onSaved={() => setEditItemTarget(null)}
                      animDelay={i * 0.03}
                    />
                  ) : (
                    <tr
                      key={item.id}
                      className="group hover:bg-muted/30 transition-colors"
                      style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                    >
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          {item.serial_numbers.length > 0 ? (
                            <Smartphone size={14} className="text-orange-400 shrink-0" />
                          ) : (
                            <Box size={14} className="text-primary shrink-0" />
                          )}
                          <div>
                            <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                            {item.serial_numbers.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {item.serial_numbers.map((sn) => (
                                  <span
                                    key={sn}
                                    className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground"
                                  >
                                    {sn}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center text-sm text-muted-foreground tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-3 text-right text-sm text-muted-foreground tabular-nums">
                        {Number(item.unit_cost).toFixed(2)} DT
                      </td>
                      <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums">
                        {Number(item.total_cost).toFixed(2)} DT
                      </td>
                      {canEdit && (
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              onClick={() => setEditItemTarget(item)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                              title="Modifier"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              onClick={() => setRemoveItemTarget(item.id)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ),
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-border">
                  <td colSpan={3} className="px-3 pt-3 text-right text-sm font-semibold text-foreground">
                    Total
                  </td>
                  <td className="px-3 pt-3 text-right text-sm font-bold text-primary tabular-nums">
                    {Number(purchase.total_cost).toFixed(2)} DT
                  </td>
                  {canEdit && <td />}
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {/* Add item modal */}
      <AddItemModal
        open={addItemOpen}
        onClose={() => setAddItemOpen(false)}
        purchaseId={purchase.id}
        addItemMut={addItemMut}
      />

      {/* Validate confirm */}
      <ConfirmDialog
        open={validateConfirm}
        onClose={() => setValidateConfirm(false)}
        onConfirm={handleValidate}
        title="Valider le bon d'achat"
        message={`Valider "${purchase.reference}" ? Le stock sera mis à jour et cette action est irréversible.`}
        loading={validateMut.isPending}
        confirmLabel="Valider"
        variant="primary"
      />

      {/* Pay confirm */}
      <PaymentMethodModal
        open={payConfirm}
        onClose={() => setPayConfirm(false)}
        onConfirm={(data) => handlePay(data)}
        title="Marquer comme payé"
        message={`Marquer "${purchase.reference}" comme payé ?`}
        loading={payMut.isPending}
        amount={Number(purchase.total_cost)}
      />

      {/* Remove item confirm */}
      <ConfirmDialog
        open={removeItemTarget !== null}
        onClose={() => setRemoveItemTarget(null)}
        onConfirm={handleRemoveItem}
        title="Retirer l'article"
        message={
          isValidated
            ? "Cet article sera retiré et le stock sera ajusté. Continuer ?"
            : "Êtes-vous sûr de vouloir retirer cet article du bon d'achat ?"
        }
        loading={removeItemMut.isPending}
        confirmLabel="Retirer"
      />

      {/* Edit header modal */}
      <EditHeaderModal
        open={editHeaderOpen}
        onClose={() => setEditHeaderOpen(false)}
        purchase={purchase}
        updateMut={updateMut}
      />

    </div>
  );
}

// ---------------------------------------------------------------------------
// Add Item Modal — product picker + quantity/cost/serial numbers
// ---------------------------------------------------------------------------
function AddItemModal({
  open,
  onClose,
  purchaseId,
  addItemMut,
}: {
  open: boolean;
  onClose: () => void;
  purchaseId: number;
  addItemMut: ReturnType<typeof useAddPurchaseItem>;
}) {
  const { data: products = [] } = useProducts();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [unitCost, setUnitCost] = useState("");
  const [serialInput, setSerialInput] = useState("");
  const [error, setError] = useState("");
  const [productSearch, setProductSearch] = useState("");

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
    p.barcode.toLowerCase().includes(productSearch.toLowerCase()),
  );

  const reset = () => {
    setSelectedProduct(null);
    setQuantity(1);
    setUnitCost("");
    setSerialInput("");
    setError("");
    setProductSearch("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setError("");

    const data: PurchaseItemIn = {
      product_id: selectedProduct.id,
      unit_cost: Number(unitCost),
    };

    if (selectedProduct.is_serialized) {
      const sns = serialInput
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (sns.length === 0) {
        setError("Veuillez saisir au moins un numéro de série");
        return;
      }
      data.serial_numbers = sns;
      data.quantity = sns.length;
    } else {
      data.quantity = quantity;
    }

    try {
      await addItemMut.mutateAsync({ purchaseId, data });
      handleClose();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Ajouter un article">
      <form onSubmit={handleSubmit} className="space-y-4">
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

        {/* Product picker */}
        {!selectedProduct ? (
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Produit
            </label>
            <input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Rechercher un produit..."
              autoFocus
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
            <div className="max-h-48 overflow-y-auto space-y-1 scrollbar-thin">
              {filteredProducts.slice(0, 20).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProduct(p);
                    setUnitCost(p.cost_price || "0");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left hover:bg-muted/50 transition-colors"
                >
                  {p.is_serialized ? (
                    <Smartphone size={14} className="text-orange-400 shrink-0" />
                  ) : (
                    <Box size={14} className="text-primary shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-foreground truncate">{p.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {p.barcode} · {p.is_serialized ? "Sérialisé" : "Standard"}
                    </div>
                  </div>
                </button>
              ))}
              {filteredProducts.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">Aucun produit trouvé</p>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Selected product */}
            <div className="flex items-center gap-3 px-3 py-2 rounded-md bg-muted/30 border border-border">
              {selectedProduct.is_serialized ? (
                <Smartphone size={16} className="text-orange-400" />
              ) : (
                <Box size={16} className="text-primary" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-foreground">{selectedProduct.name}</div>
                <div className="text-[10px] text-muted-foreground">
                  {selectedProduct.is_serialized ? "Sérialisé" : "Standard"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Changer
              </button>
            </div>

            {/* Unit cost */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Prix unitaire (DT)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>

            {selectedProduct.is_serialized ? (
              /* Serial numbers input */
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Numéros de série (un par ligne)
                </label>
                <textarea
                  value={serialInput}
                  onChange={(e) => setSerialInput(e.target.value)}
                  placeholder={"IMEI001\nIMEI002\nIMEI003"}
                  rows={4}
                  className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm font-mono placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                />
                <p className="text-[10px] text-muted-foreground">
                  {serialInput.split("\n").filter((s) => s.trim()).length} numéro(s) saisi(s)
                </p>
              </div>
            ) : (
              /* Quantity input */
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Quantité
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  required
                  className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                />
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={addItemMut.isPending}
              className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {addItemMut.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  Ajouter
                  <ChevronRight size={14} />
                </>
              )}
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Edit Header Modal — supplier, location, notes
// ---------------------------------------------------------------------------
function EditHeaderModal({
  open,
  onClose,
  purchase,
  updateMut,
}: {
  open: boolean;
  onClose: () => void;
  purchase: PurchaseOut;
  updateMut: ReturnType<typeof useUpdatePurchase>;
}) {
  const { data: suppliers } = useSuppliers();
  const { data: emplacements } = useEmplacements();

  const [supplierId, setSupplierId] = useState<number | null>(purchase.supplier_id);
  const [locationId, setLocationId] = useState<number | null>(purchase.location_id);
  const [notes, setNotes] = useState(purchase.notes ?? "");
  const [error, setError] = useState("");

  // Reset form when modal opens with new purchase data
  const handleClose = () => {
    setError("");
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await updateMut.mutateAsync({
        id: purchase.id,
        data: {
          supplier_id: supplierId,
          location_id: locationId,
          notes: notes.trim() || null,
        },
      });
      handleClose();
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr?.detail ?? "Erreur lors de la mise à jour.");
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Modifier le bon d'achat">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
            <AlertTriangle size={14} />
            {error}
          </div>
        )}

        {/* Supplier */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Fournisseur
          </label>
          <select
            value={supplierId ?? ""}
            onChange={(e) =>
              setSupplierId(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
          >
            <option value="">— Aucun —</option>
            {suppliers?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Location */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Emplacement
          </label>
          <select
            value={locationId ?? ""}
            onChange={(e) =>
              setLocationId(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
          >
            <option value="">— Aucun —</option>
            {emplacements?.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </select>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Notes internes…"
            className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
          />
        </div>

        {/* Submit */}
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
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Edit Item Modal — edit quantity / cost / serial numbers
// ---------------------------------------------------------------------------
// Editable Item Row — inline editing for quantity / cost / serial numbers
// ---------------------------------------------------------------------------
function EditableItemRow({
  item,
  purchaseId,
  updateItemMut,
  onCancel,
  onSaved,
  animDelay,
}: {
  item: PurchaseItemOut;
  purchaseId: number;
  updateItemMut: ReturnType<typeof useUpdatePurchaseItem>;
  onCancel: () => void;
  onSaved: () => void;
  animDelay: number;
}) {
  const isSerialized = item.serial_numbers.length > 0;
  const [quantity, setQuantity] = useState(item.quantity);
  const [unitCost, setUnitCost] = useState(String(item.unit_cost));
  const [serialInput, setSerialInput] = useState(item.serial_numbers.join("\n"));
  const [error, setError] = useState("");

  const parsedCost = Number(unitCost) || 0;
  const currentQty = isSerialized
    ? serialInput.split("\n").filter((s) => s.trim()).length
    : quantity;
  const computedTotal = (parsedCost * currentQty).toFixed(2);

  const handleSave = async () => {
    setError("");

    const data: PurchaseItemUpdateIn = {
      unit_cost: parsedCost,
    };

    if (isSerialized) {
      const sns = serialInput
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (sns.length === 0) {
        setError("Au moins un N/S requis");
        return;
      }
      data.serial_numbers = sns;
    } else {
      if (quantity <= 0) {
        setError("Quantité invalide");
        return;
      }
      data.quantity = quantity;
    }

    try {
      await updateItemMut.mutateAsync({ purchaseId, itemId: item.id, data });
      onSaved();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  return (
    <>
      <tr
        className="bg-primary/5 border-l-2 border-l-primary"
        style={{ animation: `slide-up 0.2s ease-out ${animDelay}s both` }}
      >
        {/* Product name (read-only) */}
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            {isSerialized ? (
              <Smartphone size={14} className="text-orange-400 shrink-0" />
            ) : (
              <Box size={14} className="text-primary shrink-0" />
            )}
            <div>
              <span className="text-sm font-medium text-foreground">{item.product_name}</span>
              {isSerialized && (
                <div className="mt-1">
                  <textarea
                    value={serialInput}
                    onChange={(e) => setSerialInput(e.target.value)}
                    placeholder="IMEI (un par ligne)"
                    rows={Math.max(2, serialInput.split("\n").length)}
                    className="w-full px-2 py-1 rounded-lg bg-background border border-primary/30 text-foreground text-[11px] font-mono placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                  />
                  <p className="text-[9px] text-muted-foreground mt-0.5">
                    {serialInput.split("\n").filter((s) => s.trim()).length} N/S
                  </p>
                </div>
              )}
            </div>
          </div>
        </td>

        {/* Quantity */}
        <td className="px-3 py-2 text-center">
          {isSerialized ? (
            <span className="text-sm text-muted-foreground tabular-nums">{currentQty}</span>
          ) : (
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-16 px-2 py-1.5 rounded-lg bg-background border border-primary/30 text-foreground text-sm text-center tabular-nums outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          )}
        </td>

        {/* Unit cost */}
        <td className="px-3 py-2 text-right">
          <input
            type="number"
            step="0.01"
            min="0"
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
            className="w-24 px-2 py-1.5 rounded-lg bg-background border border-primary/30 text-foreground text-sm text-right tabular-nums outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
          />
        </td>

        {/* Computed total */}
        <td className="px-3 py-2 text-right text-sm font-semibold tabular-nums text-primary">
          {computedTotal} DT
        </td>

        {/* Actions: save / cancel */}
        <td className="px-3 py-2">
          <div className="flex items-center justify-end gap-0.5">
            <button
              onClick={handleSave}
              disabled={updateItemMut.isPending}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 transition-colors"
              title="Enregistrer"
            >
              {updateItemMut.isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={13} />
              )}
            </button>
            <button
              onClick={onCancel}
              disabled={updateItemMut.isPending}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="Annuler"
            >
              <X size={13} />
            </button>
          </div>
        </td>
      </tr>

      {/* Error row */}
      {error && (
        <tr className="bg-destructive/5">
          <td colSpan={5} className="px-3 py-1.5">
            <span className="text-[11px] text-destructive flex items-center gap-1">
              <AlertTriangle size={11} /> {error}
            </span>
          </td>
        </tr>
      )}
    </>
  );
}
