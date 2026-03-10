import { useState, useMemo, type FormEvent } from "react";
import {
  ArrowLeft, Cpu, Loader2, Plus,
  Pencil, Trash2, ChevronRight, Package,
  ChevronLeft, Bookmark, BarChart3,
} from "lucide-react";
import {
  useProducts,
  useBrands,
  useProductModels,
  useUpdateProductModel,
  type ProductModel,
  type ProductModelIn,
  type Product,
} from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "./CategoriesTab";
import { MEDIA_BASE, type ApiError } from "@/lib/api";

function formatPrice(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { style: "currency", currency: "TND" });
}

function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${MEDIA_BASE}${path}`;
}

interface ModelDetailViewProps {
  model: ProductModel;
  onBack: () => void;
  /** Called after a successful model edit so the parent can refresh its state. */
  onModelUpdated?: (updated: ProductModel) => void;
}

export function ModelDetailView({ model, onBack, onModelUpdated }: ModelDetailViewProps) {
  const { data: products = [], isLoading: productsLoading } = useProducts({ product_model_id: model.id });
  const { data: allBrands = [] } = useBrands();
  const updateModelMut = useUpdateProductModel();

  // ── Pagination ─────────────────────────────────
  const PAGE_SIZE = 5;
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const paginatedProducts = useMemo(
    () => products.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [products, page],
  );

  // ── Model edit state ───────────────────────────────
  const [modelEditOpen, setModelEditOpen] = useState(false);
  const [modelForm, setModelForm] = useState<ProductModelIn>({
    name: model.name,
    brand_id: model.brand.id,
    description: model.description,
  });
  const [modelError, setModelError] = useState("");

  // ── Model edit handlers ────────────────────────────
  const openModelEdit = () => {
    setModelForm({ name: model.name, brand_id: model.brand.id, description: model.description });
    setModelError("");
    setModelEditOpen(true);
  };

  const handleModelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setModelError("");
    try {
      const updated = await updateModelMut.mutateAsync({ id: model.id, data: modelForm });
      setModelEditOpen(false);
      onModelUpdated?.(updated);
    } catch (err) {
      setModelError((err as ApiError).detail ?? "Erreur");
    }
  };

  const totalStock = useMemo(
    () => products.reduce((sum, p) => sum + (p.stock_qty ?? 0), 0),
    [products],
  );

  return (
    <div className="space-y-5">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux modèles
      </button>

      {/* ── Header card ─────────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Cpu size={22} className="text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-foreground">{model.name}</h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}
                >
                  {model.brand.name}
                </span>
              </div>
              {model.description ? (
                <p className="text-xs text-muted-foreground mt-0.5">{model.description}</p>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5">Aucune description</p>
              )}
            </div>
          </div>
          <button
            onClick={openModelEdit}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            <Pencil size={14} />
            Modifier
          </button>
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <Package size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{products.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Produits</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
            <BarChart3 size={18} className="text-emerald-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{totalStock}</div>
            <div className="text-xs text-muted-foreground mt-1">Stock total</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center flex-shrink-0">
            <Bookmark size={18} className="text-violet-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none truncate max-w-[120px]" title={model.brand.name}>{model.brand.name}</div>
            <div className="text-xs text-muted-foreground mt-1">Marque</div>
          </div>
        </div>
      </div>

      {/* ── Produits table ───────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground">Produits</h3>
        </div>

          {productsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Package size={22} />}
              label="Aucun produit"
              sublabel="Aucun produit associé à ce modèle"
            />
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-3 py-2.5 font-semibold">Image</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Désignation</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Couleur</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Prix vente</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Prix achat</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Marge</th>
                    <th className="text-center px-3 py-2.5 font-semibold">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {paginatedProducts.map((product, i) => {
                    const sell = Number(product.price);
                    const cost = Number(product.cost_price);
                    const margin = sell - cost;
                    const imgSrc = mediaUrl(product.image);

                    return (
                      <tr
                        key={product.id}
                        className="group hover:bg-muted/30 transition-colors"
                        style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                      >
                        <td className="px-3 py-2.5">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={product.name}
                              className="w-9 h-9 rounded-lg object-cover border border-border"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-muted/50 flex items-center justify-center">
                              <Package size={14} className="text-muted-foreground" />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="text-sm font-medium text-foreground">{product.name}</div>
                          {product.barcode && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">{product.barcode}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-sm text-muted-foreground">
                          {product.color || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-sm text-foreground text-right tabular-nums">
                          {formatPrice(sell)}
                        </td>
                        <td className="px-3 py-2.5 text-sm text-muted-foreground text-right tabular-nums">
                          {formatPrice(cost)}
                        </td>
                        <td className={`px-3 py-2.5 text-sm text-right tabular-nums font-medium ${margin > 0 ? "text-emerald-400" : margin < 0 ? "text-red-400" : "text-muted-foreground"}`}>
                          {formatPrice(margin)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${product.stock_qty > 0 ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                            {product.stock_qty}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    Page {page + 1} sur {totalPages} · {products.length} produit{products.length > 1 ? "s" : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      disabled={page === 0}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPage(i)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-medium transition-colors ${
                          page === i
                            ? "bg-primary/15 text-primary"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                      disabled={page === totalPages - 1}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

      {/* ── Model edit modal ────────────────────────── */}
      <Modal
        open={modelEditOpen}
        onClose={() => setModelEditOpen(false)}
        title="Modifier le modèle"
      >
        <form onSubmit={handleModelSubmit} className="space-y-4">
          {modelError && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {modelError}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom du modèle</label>
            <input
              value={modelForm.name}
              onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
              required
              autoFocus
              placeholder="ex: iPhone 15 Pro"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Marque</label>
            <select
              value={modelForm.brand_id}
              onChange={(e) => setModelForm({ ...modelForm, brand_id: Number(e.target.value) })}
              required
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
            >
              <option value={0} disabled>Sélectionner une marque</option>
              {allBrands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
            <textarea
              value={modelForm.description}
              onChange={(e) => setModelForm({ ...modelForm, description: e.target.value })}
              placeholder="Description optionnelle..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={updateModelMut.isPending || modelForm.brand_id === 0}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateModelMut.isPending ? (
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
    </div>
  );
}
