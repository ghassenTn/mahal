import { useState, useRef, useCallback, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Plus, Trash2, ChevronRight,
  Smartphone, Box, Truck, Search, X,
} from "lucide-react";
import {
  useCreatePurchaseOrder,
  useSuppliers,
  type PurchaseOrderItemIn,
} from "@/hooks/use-achat";
import { useProducts, type Product } from "@/hooks/use-catalog";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

interface DraftItem {
  product: Product;
  quantity: number;
  unit_cost: number;
}

export function NewPurchaseOrderView({
  onBack,
  onCreated,
}: {
  onBack: () => void;
  onCreated: (orderId: number) => void;
}) {
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [] } = useProducts();
  const createMut = useCreatePurchaseOrder();

  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [error, setError] = useState("");

  // Product search
  const [productSearch, setProductSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const filteredProducts = productSearch.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          p.barcode.toLowerCase().includes(productSearch.toLowerCase()),
      )
    : [];

  const totalCost = items.reduce((sum, it) => sum + it.unit_cost * it.quantity, 0);

  const addProduct = useCallback(
    (product: Product) => {
      const existingIdx = items.findIndex((it) => it.product.id === product.id);
      if (existingIdx >= 0) {
        setItems((prev) =>
          prev.map((it, i) =>
            i === existingIdx ? { ...it, quantity: it.quantity + 1 } : it,
          ),
        );
      } else {
        setItems((prev) => [
          ...prev,
          {
            product,
            quantity: 1,
            unit_cost: Number(product.cost_price) || 0,
          },
        ]);
      }
      setProductSearch("");
      setPickerOpen(false);
    },
    [items],
  );

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateQty = (idx: number, qty: number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, qty) } : it)),
    );
  };

  const updateCost = (idx: number, cost: number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, unit_cost: Math.max(0, cost) } : it)),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setError("Ajoutez au moins un article");
      return;
    }
    setError("");

    const payload = {
      supplier_id: supplierId,
      items: items.map<PurchaseOrderItemIn>((it) => ({
        product_id: it.product.id,
        quantity: it.quantity,
        unit_cost: it.unit_cost,
      })),
      notes,
    };

    try {
      const order = await createMut.mutateAsync(payload);
      onCreated(order.id);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de création");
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
          {/* Left: Header */}
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-lg p-6 space-y-5">
              <h3 className="text-base font-bold text-foreground">Nouveau bon de commande</h3>

              <div className="space-y-4">
                {/* Supplier */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Truck size={11} /> Fournisseur
                  </div>
                  <select
                    value={supplierId ?? ""}
                    onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                  >
                    <option value="">— Aucun —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                {/* Notes */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Notes</div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes optionnelles..."
                    rows={2}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                  />
                </div>

                {/* Summary */}
                <div className="border-t border-border pt-4">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2">Récapitulatif</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xl font-bold text-foreground tabular-nums">{items.length}</div>
                      <div className="text-[11px] text-muted-foreground">Articles</div>
                    </div>
                    <div>
                      <div className="text-xl font-bold text-foreground tabular-nums">
                        {items.reduce((s, it) => s + it.quantity, 0)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">Quantité totale</div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wider">Coût total</div>
                    <span className="text-lg font-bold text-primary tabular-nums">
                      {totalCost.toFixed(2)} DT
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={createMut.isPending || items.length === 0}
              className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {createMut.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  Créer le bon de commande
                  <ChevronRight size={14} />
                </>
              )}
            </button>
          </div>

          {/* Right: Articles */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-foreground">Articles</h3>

            {/* Product search */}
            <div className="relative">
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-muted/50 border border-border focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/50 transition-all">
                <Search size={15} className="text-muted-foreground shrink-0" />
                <input
                  ref={searchRef}
                  value={productSearch}
                  onChange={(e) => {
                    setProductSearch(e.target.value);
                    setPickerOpen(e.target.value.trim().length > 0);
                  }}
                  onFocus={() => {
                    if (productSearch.trim()) setPickerOpen(true);
                  }}
                  placeholder="Rechercher un produit (nom / code-barres)…"
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                  autoComplete="off"
                />
                {productSearch && (
                  <button
                    type="button"
                    onClick={() => { setProductSearch(""); setPickerOpen(false); }}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {pickerOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border rounded-md shadow-2xl max-h-64 overflow-y-auto scrollbar-thin">
                  {filteredProducts.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">
                      Aucun produit trouvé
                    </p>
                  ) : (
                    filteredProducts.slice(0, 15).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProduct(p)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors border-b border-border/30 last:border-0"
                      >
                        {p.is_serialized ? (
                          <Smartphone size={15} className="text-orange-400 shrink-0" />
                        ) : (
                          <Box size={15} className="text-primary shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-foreground truncate">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {p.barcode || "—"} · {p.is_serialized ? "Sérialisé" : "Standard"} · Coût: {Number(p.cost_price).toFixed(2)} DT
                          </div>
                        </div>
                        <Plus size={14} className="text-muted-foreground shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Items table */}
            {items.length === 0 ? (
              <EmptyState
                icon={<Search size={22} />}
                label="Aucun article"
                sublabel="Recherchez un produit ci-dessus pour l'ajouter"
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                      <th className="text-center px-3 py-2.5 font-semibold w-24">Qté</th>
                      <th className="text-right px-3 py-2.5 font-semibold w-28">P.U.</th>
                      <th className="text-right px-3 py-2.5 font-semibold w-28">Total</th>
                      <th className="px-3 py-2.5 w-14"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {items.map((item, i) => (
                      <tr
                        key={`${item.product.id}-${i}`}
                        className="group hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            {item.product.is_serialized ? (
                              <Smartphone size={14} className="text-orange-400 shrink-0" />
                            ) : (
                              <Box size={14} className="text-primary shrink-0" />
                            )}
                            <span className="text-sm font-medium text-foreground">{item.product.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateQty(i, Number(e.target.value))}
                            className="w-16 px-2 py-1.5 rounded-lg bg-muted/50 border border-border text-sm text-center text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.unit_cost}
                            onChange={(e) => updateCost(i, Number(e.target.value))}
                            className="w-24 px-2 py-1.5 rounded-lg bg-muted/50 border border-border text-sm text-right text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums">
                          {(item.unit_cost * item.quantity).toFixed(2)} DT
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => removeItem(i)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 size={13} />
                          </button>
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
                        {totalCost.toFixed(2)} DT
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
