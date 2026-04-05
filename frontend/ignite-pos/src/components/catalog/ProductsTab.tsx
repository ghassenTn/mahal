import { useState, useMemo, useRef, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  Plus, Pencil, Trash2, Loader2, Search, Package,
  ChevronRight, Filter, X, Barcode, Tag, Layers,
  Palette, HardDrive, MemoryStick, Cpu, CircleDollarSign,
  Info, Sparkles, Maximize2, Minimize2,
  ImagePlus, Trash, Upload, Eye, Percent,
} from "lucide-react";
import {
  useProducts,
  useCategories,
  useBrands,
  useProductModels,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useUploadProductImage,
  useDeleteProductImage,
  useCatalogTaxes,
  type Product,
  type ProductIn,
  type ProductFilters,
} from "@/hooks/use-catalog";
import { useSettings } from "@/hooks/use-settings";
import { toast } from "sonner";
import { ConfirmDialog, EmptyState } from "./CategoriesTab";
import { useTablePagination, TablePagination } from "./TablePagination";
import { MEDIA_BASE, type ApiError } from "@/lib/api";

interface ProductsTabProps {
  onSelectProduct?: (product: Product) => void;
}

const defaultForm: ProductIn = {
  barcode: "",
  name: "",
  product_model_id: null,
  category_id: null,
  price: 0,
  cost_price: 0,
  color: "",
  ram: "",
  storage: "",
  sale_tax_id: null,
  purchase_tax_id: null,
};

function formatPrice(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { style: "currency", currency: "TND" });
}

/** Prefix relative media paths with the Django backend origin. */
function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${MEDIA_BASE}${path}`;
}

export function ProductsTab({ onSelectProduct }: ProductsTabProps) {
  const [filters, setFilters] = useState<ProductFilters>({});
  const { data: products = [], isLoading } = useProducts(filters);
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands();
  const { data: allModels = [] } = useProductModels();
  const { data: settings } = useSettings();
  const createMut = useCreateProduct();
  const updateMut = useUpdateProduct();
  const deleteMut = useDeleteProduct();
  const uploadImageMut = useUploadProductImage();
  const deleteImageMut = useDeleteProductImage();
  const { data: saleTaxes = [] } = useCatalogTaxes("collectee");
  const { data: purchaseTaxes = [] } = useCatalogTaxes("deductible");

  const trashEnabled = settings?.trash_enabled ?? true;

  const pagination = useTablePagination(products);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductIn>(defaultForm);
  const [formBrandId, setFormBrandId] = useState<number | undefined>();
  const [error, setError] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // When brand is chosen in form, filter models to that brand
  const formModels = useMemo(
    () => (formBrandId ? allModels.filter((m) => m.brand.id === formBrandId) : allModels),
    [formBrandId, allModels],
  );

  // Derive product type from selected category
  const selectedCategoryType = useMemo(() => {
    if (!form.category_id) return "standard";
    const cat = categories.find((c) => c.id === form.category_id);
    return cat?.product_type ?? "standard";
  }, [form.category_id, categories]);

  const openCreate = () => {
    setEditing(null);
    setForm(defaultForm);
    setFormBrandId(undefined);
    setError("");
    setImageFile(null);
    setImagePreview(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      barcode: p.barcode,
      name: p.name,
      product_model_id: p.product_model?.id ?? null,
      category_id: p.category?.id ?? null,
      price: Number(p.price),
      cost_price: Number(p.cost_price),
      color: p.color,
      ram: p.ram,
      storage: p.storage,
      sale_tax_id: p.sale_tax?.id ?? null,
      purchase_tax_id: p.purchase_tax?.id ?? null,
    });
    setFormBrandId(p.product_model?.brand?.id);
    setError("");
    setImageFile(null);
    setImagePreview(mediaUrl(p.image));
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      let product: Product;
      if (editing) {
        product = await updateMut.mutateAsync({ id: editing.id, data: form });
      } else {
        product = await createMut.mutateAsync(form);
      }
      // Upload image if a new file was selected
      if (imageFile) {
        await uploadImageMut.mutateAsync({ id: product.id, file: imageFile });
      }
      // Delete image if user cleared it (editing mode, had image, now cleared)
      if (editing && editing.image && !imagePreview && !imageFile) {
        await deleteImageMut.mutateAsync(product.id);
      }
      setModalOpen(false);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success(trashEnabled ? "Produit déplacé dans la corbeille" : "Produit supprimé");
    } catch (err) {
      setDeleteTarget(null);
      toast.error((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const productLabel = (p: Product) => {
    const parts: string[] = [];
    if (p.product_model) parts.push(p.product_model.name);
    if (p.color) parts.push(p.color);
    if (p.storage) parts.push(p.storage);
    if (p.ram) parts.push(`${p.ram} RAM`);
    return parts.length > 0 ? parts.join(" · ") : p.name || p.barcode || `#${p.id}`;
  };

  const activeFilterCount = [
    filters.category_id,
    filters.brand_id,
    filters.product_model_id,
    filters.product_type,
  ].filter(Boolean).length;

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-md bg-slate-50/80 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={filters.search ?? ""}
            onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined })}
            placeholder="Rechercher produit, code-barre..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`relative flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium border transition-all ${
            showFilters || activeFilterCount > 0
              ? "border-primary text-primary bg-primary/10"
              : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
          }`}
        >
          <Filter size={14} />
          <span>Filtres</span>
          {activeFilterCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0"
        >
          <Plus size={15} />
          <span>Ajouter</span>
        </button>
      </div>

      {/* Filter row */}
      {showFilters && (
        <div className="flex items-center gap-2 mb-4 flex-wrap slide-up">
          <select
            value={filters.category_id ?? ""}
            onChange={(e) =>
              setFilters({ ...filters, category_id: e.target.value ? Number(e.target.value) : undefined })
            }
            className="px-3 py-1.5 rounded-lg bg-slate-50/80 border border-border text-xs text-foreground outline-none"
          >
            <option value="">Catégorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={filters.brand_id ?? ""}
            onChange={(e) =>
              setFilters({ ...filters, brand_id: e.target.value ? Number(e.target.value) : undefined })
            }
            className="px-3 py-1.5 rounded-lg bg-muted/50 border border-border text-xs text-foreground outline-none"
          >
            <option value="">Marque</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            value={filters.product_model_id ?? ""}
            onChange={(e) =>
              setFilters({ ...filters, product_model_id: e.target.value ? Number(e.target.value) : undefined })
            }
            className="px-3 py-1.5 rounded-lg bg-muted/50 border border-border text-xs text-foreground outline-none"
          >
            <option value="">Modèle</option>
            {allModels.map((m) => (
              <option key={m.id} value={m.id}>{m.brand.name} – {m.name}</option>
            ))}
          </select>
          <select
            value={filters.product_type ?? ""}
            onChange={(e) =>
              setFilters({ ...filters, product_type: e.target.value || undefined })
            }
            className="px-3 py-1.5 rounded-lg bg-muted/50 border border-border text-xs text-foreground outline-none"
          >
            <option value="">Type</option>
            <option value="standard">Standard</option>
            <option value="serialized">Sérialisé</option>
          </select>
          {activeFilterCount > 0 && (
            <button
              onClick={() => setFilters({ search: filters.search })}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors underline"
            >
              Réinitialiser
            </button>
          )}
        </div>
      )}

      {/* Products table */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : products.length === 0 ? (
        <EmptyState icon={<Package size={24} />} label="Aucun produit" sublabel="Ajoutez votre premier produit au catalogue" />
      ) : (
        <div className="rounded-md bg-slate-50/80 border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-4 py-3 font-semibold">Image</th>
                <th className="text-left px-4 py-3 font-semibold">Désignation</th>
                <th className="text-left px-4 py-3 font-semibold">Marque</th>
                <th className="text-left px-4 py-3 font-semibold">Modèle</th>
                <th className="text-left px-4 py-3 font-semibold">Couleur</th>
                <th className="text-right px-4 py-3 font-semibold">Prix Vente</th>
                <th className="text-right px-4 py-3 font-semibold">Prix Achat</th>
                <th className="text-right px-4 py-3 font-semibold">Marge</th>
                <th className="text-center px-4 py-3 font-semibold">Stock</th>
                <th className="text-center px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {pagination.paginatedItems.map((product, i) => {
                const margin = Number(product.price) - Number(product.cost_price);
                return (
                  <tr
                    key={product.id}
                    className="group hover:bg-muted/30 transition-colors cursor-pointer"
                    style={{ animation: `slide-up 0.2s ease-out ${i * 0.02}s both` }}
                    onClick={() => onSelectProduct?.(product)}
                  >
                    {/* Image */}
                    <td className="px-4 py-2.5">
                      {product.image ? (
                        <img
                          src={mediaUrl(product.image)!}
                          alt={product.name}
                          className="w-9 h-9 rounded-lg object-cover border border-border"
                        />
                      ) : (
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center"
                          style={{
                            background: product.product_type === "serialized" ? "hsl(var(--orange) / 0.1)" : "hsl(var(--success) / 0.1)",
                          }}
                        >
                          <Package
                            size={16}
                            style={{
                              color: product.product_type === "serialized" ? "hsl(var(--orange))" : "hsl(var(--success))",
                            }}
                          />
                        </div>
                      )}
                    </td>
                    {/* Désignation */}
                    <td className="px-4 py-2.5">
                      <div className="text-sm font-medium text-foreground truncate max-w-[200px]">
                        {product.name || product.barcode || `#${product.id}`}
                      </div>
                      {product.category && (
                        <span className="text-[11px] text-muted-foreground">{product.category.name}</span>
                      )}
                    </td>
                    {/* Marque */}
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">
                      {product.product_model?.brand?.name ?? "—"}
                    </td>
                    {/* Modèle */}
                    <td className="px-4 py-2.5 text-sm text-muted-foreground">
                      {product.product_model?.name ?? "—"}
                    </td>
                    {/* Couleur */}
                    <td className="px-4 py-2.5">
                      {product.color ? (
                        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                          <span className="w-2.5 h-2.5 rounded-full bg-primary/40 shrink-0" />
                          {product.color}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground/40">—</span>
                      )}
                    </td>
                    {/* Prix Vente */}
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-foreground">
                      {formatPrice(product.price)}
                    </td>
                    {/* Prix Achat */}
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {Number(product.cost_price) > 0 ? formatPrice(product.cost_price) : "—"}
                    </td>
                    {/* Marge */}
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                      {Number(product.cost_price) > 0 ? (
                        <span className={margin > 0 ? "text-emerald-400" : margin < 0 ? "text-red-400" : "text-muted-foreground"}>
                          {formatPrice(margin)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </td>
                    {/* Stock */}
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold ${
                          product.stock_qty > 0
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        {product.stock_qty}
                      </span>
                    </td>
                    {/* Actions */}
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); onSelectProduct?.(product); }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                          title="Voir détail"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(product); }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setDeleteTarget(product); }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            noun="produit"
          />
        </div>
      )}

      {/* Create/Edit — maximized product modal */}
      {modalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          onClick={() => setModalOpen(false)}
          style={{ background: "hsl(var(--overlay-bg))", backdropFilter: "blur(12px)" }}
        >
          <div
            className={`bg-card border border-border overflow-hidden flex flex-col transition-all duration-300 ease-out ${
              maximized
                ? "w-full h-full rounded-none"
                : "w-full max-w-6xl max-h-[92vh] mx-4 rounded-lg"
            }`}
            onClick={(e) => e.stopPropagation()}
            style={{ animation: "fade-in-scale 0.25s ease-out" }}
          >
            {/* ── Header ──────────────────────────────────────── */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-md flex items-center justify-center"
                  style={{ background: "hsl(var(--primary) / 0.12)" }}
                >
                  {editing ? <Pencil size={17} className="text-primary" /> : <Sparkles size={17} className="text-primary" />}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {editing ? "Modifier le produit" : "Nouveau produit"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editing ? "Modifiez les informations du produit ci-dessous" : "Remplissez les détails pour ajouter un produit au catalogue"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMaximized(!maximized)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title={maximized ? "Réduire" : "Agrandir"}
                >
                  {maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* ── Body (scrollable) ───────────────────────────── */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto scrollbar-thin">
              <div className="flex">
              <div className="flex-1 px-6 py-5 space-y-6 min-w-0">

                {/* Error banner */}
                {error && (
                  <div
                    className="flex items-center gap-3 px-4 py-3 rounded-md text-sm"
                    style={{ background: "hsl(var(--destructive) / 0.08)", border: "1px solid hsl(var(--destructive) / 0.25)" }}
                  >
                    <Info size={16} style={{ color: "hsl(var(--destructive))" }} className="shrink-0" />
                    <span style={{ color: "hsl(var(--destructive))" }}>{error}</span>
                  </div>
                )}

                {/* ─── Section: Image du produit ──────────── */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <ImagePlus size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Image du produit</h3>
                    <span className="text-[10px] text-muted-foreground bg-accent px-2 py-0.5 rounded-full">Optionnel</span>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setImageFile(file);
                        setImagePreview(URL.createObjectURL(file));
                      }
                      e.target.value = "";
                    }}
                  />

                  {imagePreview ? (
                    <div className="flex items-start gap-4">
                      <div className="relative group/img">
                        <img
                          src={imagePreview}
                          alt="Aperçu"
                          className="w-32 h-32 rounded-md object-cover border border-border"
                        />
                        <div className="absolute inset-0 bg-black/50 rounded-md opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors"
                            title="Changer l'image"
                          >
                            <Upload size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setImageFile(null);
                              setImagePreview(null);
                            }}
                            className="w-8 h-8 rounded-lg bg-red-500/30 flex items-center justify-center text-white hover:bg-red-500/50 transition-colors"
                            title="Supprimer l'image"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">Image actuelle</p>
                        {imageFile && (
                          <p className="text-xs text-foreground font-medium truncate max-w-[200px]">{imageFile.name}</p>
                        )}
                        <p className="text-[11px] text-muted-foreground/70">JPG, PNG ou WebP · Max 5 Mo</p>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex flex-col items-center gap-3 py-8 rounded-md border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all group/upload"
                    >
                      <div className="w-12 h-12 rounded-md flex items-center justify-center bg-accent group-hover/upload:bg-primary/10 transition-colors">
                        <ImagePlus size={20} className="text-muted-foreground group-hover/upload:text-primary transition-colors" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-medium text-muted-foreground group-hover/upload:text-foreground transition-colors">
                          Cliquez pour ajouter une image
                        </p>
                        <p className="text-[11px] text-muted-foreground/70 mt-0.5">JPG, PNG ou WebP · Max 5 Mo</p>
                      </div>
                    </button>
                  )}
                </section>

                <div className="border-t border-border" />

                {/* ─── Section 2: Informations générales ──────── */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Info size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Informations générales</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Package size={12} />
                        Nom du produit
                      </label>
                      <input
                        value={form.name ?? ""}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        autoFocus
                        placeholder={selectedCategoryType === "serialized" ? "ex: iPhone 15 Pro Max 256Go Noir" : "ex: Coque Silicone iPhone 15"}
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      />
                      <p className="text-[11px] text-muted-foreground/70">Nom affiché sur les tickets et factures</p>
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Barcode size={12} />
                        Code-barres
                      </label>
                      <input
                        value={form.barcode ?? ""}
                        onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                        placeholder="EAN-13, UPC ou code interne"
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground/70">Scanner le code-barre du produit ou saisir manuellement</p>
                    </div>
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* ─── Section 3: Classification ─────────────── */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Layers size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Classification</h3>
                    <span className="text-[10px] text-muted-foreground bg-accent px-2 py-0.5 rounded-full">Optionnel</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Tag size={12} />
                        Marque
                      </label>
                      <select
                        value={formBrandId ?? ""}
                        onChange={(e) => {
                          const val = e.target.value ? Number(e.target.value) : undefined;
                          setFormBrandId(val);
                          setForm({ ...form, product_model_id: null });
                        }}
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                      >
                        <option value="">— Sélectionner —</option>
                        {brands.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Cpu size={12} />
                        Modèle
                      </label>
                      <select
                        value={form.product_model_id ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, product_model_id: e.target.value ? Number(e.target.value) : null })
                        }
                        disabled={!formBrandId}
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <option value="">{formBrandId ? "— Sélectionner —" : "Choisir une marque d'abord"}</option>
                        {formModels.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      {formBrandId && formModels.length === 0 && (
                        <p className="text-[11px] text-orange-400/80">Aucun modèle pour cette marque</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Layers size={12} />
                        Catégorie
                      </label>
                      <select
                        value={form.category_id ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
                        }
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
                      >
                        <option value="">— Sélectionner —</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* ─── Section 4: Spécifications techniques ──── */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <HardDrive size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Spécifications techniques</h3>
                    <span className="text-[10px] text-muted-foreground bg-accent px-2 py-0.5 rounded-full">Optionnel</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Palette size={12} />
                        Couleur
                      </label>
                      <input
                        value={form.color ?? ""}
                        onChange={(e) => setForm({ ...form, color: e.target.value })}
                        placeholder="ex: Noir Titane"
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <MemoryStick size={12} />
                        Mémoire RAM
                      </label>
                      <input
                        value={form.ram ?? ""}
                        onChange={(e) => setForm({ ...form, ram: e.target.value })}
                        placeholder="ex: 8 Go"
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <HardDrive size={12} />
                        Capacité stockage
                      </label>
                      <input
                        value={form.storage ?? ""}
                        onChange={(e) => setForm({ ...form, storage: e.target.value })}
                        placeholder="ex: 256 Go"
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      />
                    </div>
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* ─── Section 5: Tarification ───────────────── */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CircleDollarSign size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Tarification</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <CircleDollarSign size={12} />
                        Prix de vente (TND)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={form.price}
                          onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                          required
                          placeholder="0.000"
                          className="w-full px-4 py-3 pr-16 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums font-semibold"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">TND</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground/70">Prix affiché au client (TTC)</p>
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <CircleDollarSign size={12} />
                        Prix d'achat (TND)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={form.cost_price ?? 0}
                          onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })}
                          placeholder="0.000"
                          className="w-full px-4 py-3 pr-16 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums font-semibold"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">TND</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground/70">Coût d'acquisition du produit</p>
                    </div>
                    <div>
                      {form.price > 0 && (
                        <div className="h-full flex items-center">
                          <div className="flex items-center gap-4 px-5 py-3 rounded-md bg-muted/30 border border-border">
                            <div>
                              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Marge</div>
                              <div className={`text-lg font-bold tabular-nums mt-0.5 ${form.price - (form.cost_price ?? 0) > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                {formatPrice(form.price - (form.cost_price ?? 0))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                <div className="border-t border-border" />

                {/* ─── Section 6: TVA ───────────────────────── */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Percent size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">TVA</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Percent size={12} />
                        TVA à la vente (Collectée)
                      </label>
                      <select
                        value={form.sale_tax_id ?? ""}
                        onChange={(e) => setForm({ ...form, sale_tax_id: e.target.value ? Number(e.target.value) : null })}
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      >
                        <option value="">— Aucune —</option>
                        {saleTaxes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({Number(t.rate)}%)
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground/70">TVA appliquée lors de la vente</p>
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Percent size={12} />
                        TVA à l'achat (Déductible)
                      </label>
                      <select
                        value={form.purchase_tax_id ?? ""}
                        onChange={(e) => setForm({ ...form, purchase_tax_id: e.target.value ? Number(e.target.value) : null })}
                        className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                      >
                        <option value="">— Aucune —</option>
                        {purchaseTaxes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({Number(t.rate)}%)
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground/70">TVA appliquée lors de l'achat</p>
                    </div>
                  </div>
                </section>

              </div>

              {/* ── Live Preview Panel ────────────────────────── */}
              <div className="w-[340px] shrink-0 border-l border-border">
                <div className="sticky top-0 p-5 space-y-5">
                  {/* Preview header */}
                  <div className="flex items-center gap-2">
                    <Eye size={14} className="text-primary" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Aperçu de l'article</h3>
                  </div>

                  {/* Card preview */}
                  <div className="rounded-lg border border-border overflow-hidden bg-background/60">
                    {/* Image area */}
                    <div className="aspect-[4/3] bg-accent/20 flex items-center justify-center overflow-hidden">
                      {imagePreview ? (
                        <img src={imagePreview} alt="Aperçu" className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-muted-foreground/30">
                          <Package size={40} strokeWidth={1} />
                          <span className="text-[11px]">Aucune image</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-3">
                      {/* Product name */}
                      <h4 className={`text-sm font-semibold leading-snug ${form.name ? "text-foreground" : "text-muted-foreground/40 italic"}`}>
                        {form.name || "Nom du produit"}
                      </h4>

                      {/* Brand · Model */}
                      {(formBrandId || form.product_model_id) && (
                        <p className="text-xs text-muted-foreground">
                          {[
                            formBrandId ? brands.find(b => b.id === formBrandId)?.name : null,
                            form.product_model_id ? allModels.find(m => m.id === form.product_model_id)?.name : null,
                          ].filter(Boolean).join(" · ")}
                        </p>
                      )}

                      {/* Tags */}
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                          style={{
                            background: selectedCategoryType === "serialized" ? "hsl(var(--orange) / 0.1)" : "hsl(var(--info) / 0.1)",
                            color: selectedCategoryType === "serialized" ? "hsl(var(--orange))" : "hsl(var(--info))",
                          }}
                        >
                          {selectedCategoryType === "serialized" ? "Sérialisé" : "Standard"}
                        </span>
                        {form.category_id && (() => {
                          const catName = categories.find(c => c.id === form.category_id)?.name;
                          return catName ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-accent text-foreground">{catName}</span>
                          ) : null;
                        })()}
                      </div>

                      {/* Specs row */}
                      {(form.color || form.ram || form.storage) && (
                        <div className="flex flex-wrap gap-1.5">
                          {form.color && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted/50 text-muted-foreground">
                              <Palette size={10} /> {form.color}
                            </span>
                          )}
                          {form.ram && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted/50 text-muted-foreground">
                              <MemoryStick size={10} /> {form.ram}
                            </span>
                          )}
                          {form.storage && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted/50 text-muted-foreground">
                              <HardDrive size={10} /> {form.storage}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Barcode */}
                      {form.barcode && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent/40 border border-border/50">
                          <Barcode size={12} className="text-muted-foreground shrink-0" />
                          <span className="text-xs font-mono text-muted-foreground truncate">{form.barcode}</span>
                        </div>
                      )}

                      {/* Price */}
                      <div className="pt-3 border-t border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Prix de vente</div>
                            <div className={`text-xl font-bold tabular-nums ${form.price > 0 ? "text-primary" : "text-muted-foreground/30"}`}>
                              {form.price > 0 ? formatPrice(form.price) : "0.000 TND"}
                            </div>
                          </div>
                          {(form.cost_price ?? 0) > 0 && (
                            <div className="text-right">
                              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Marge</div>
                              <div className={`text-sm font-bold tabular-nums ${form.price - (form.cost_price ?? 0) > 0 ? "text-emerald-400" : "text-red-400"}`}>
                                {formatPrice(form.price - (form.cost_price ?? 0))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Completion indicator */}
                  {(() => {
                    const filled = [form.name, form.barcode, form.price > 0, form.product_model_id, form.category_id, form.color, form.ram, form.storage, imagePreview].filter(Boolean).length;
                    const total = 9;
                    const pct = Math.round((filled / total) * 100);
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Complétude</span>
                          <span className="text-[11px] font-semibold text-foreground tabular-nums">{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-accent overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground">{filled}/{total} champs remplis</p>
                      </div>
                    );
                  })()}
                </div>
              </div>
              </div>

              {/* ── Footer (sticky) ─────────────────────────── */}
              <div className="sticky bottom-0 px-6 py-4 border-t border-border bg-background/80 backdrop-blur-md flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted border border-border transition-all"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={createMut.isPending || updateMut.isPending}
                  className="px-8 py-2.5 rounded-md font-semibold text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {(createMut.isPending || updateMut.isPending) ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <>
                      {editing ? "Enregistrer les modifications" : "Créer le produit"}
                      <ChevronRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={trashEnabled ? "Mettre à la corbeille" : "Supprimer le produit"}
        message={
          trashEnabled
            ? `"${deleteTarget ? productLabel(deleteTarget) : ""}" sera déplacé dans la corbeille. Vous pourrez le restaurer ultérieurement.`
            : `Êtes-vous sûr de vouloir supprimer "${deleteTarget ? productLabel(deleteTarget) : ""}" ? Cette action est irréversible.`
        }
        loading={deleteMut.isPending}
      />
    </>
  );
}
