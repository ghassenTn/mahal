import { useState, useMemo, useRef, type FormEvent } from "react";
import {
  ArrowLeft, Package, Loader2,
  Pencil, ChevronRight, Barcode, Tag,
  Palette, HardDrive, MemoryStick, Cpu, CircleDollarSign,
  ImagePlus, Trash, Upload, Layers, TrendingUp, ShoppingCart, Percent,
} from "lucide-react";
import {
  useCategories,
  useBrands,
  useProductModels,
  useUpdateProduct,
  useUploadProductImage,
  useDeleteProductImage,
  useCatalogTaxes,
  type Product,
  type ProductIn,
} from "@/hooks/use-catalog";
import { Modal } from "./CategoriesTab";
import { MEDIA_BASE, type ApiError } from "@/lib/api";

function formatPrice(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { style: "currency", currency: "TND" });
}

function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${MEDIA_BASE}${path}`;
}

interface ProductDetailViewProps {
  product: Product;
  onBack: () => void;
  onProductUpdated?: (updated: Product) => void;
}

export function ProductDetailView({ product, onBack, onProductUpdated }: ProductDetailViewProps) {
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands();
  const { data: allModels = [] } = useProductModels();
  const updateMut = useUpdateProduct();
  const uploadImageMut = useUploadProductImage();
  const deleteImageMut = useDeleteProductImage();
  const { data: saleTaxes = [] } = useCatalogTaxes("collectee");
  const { data: purchaseTaxes = [] } = useCatalogTaxes("deductible");

  // ── Edit state ─────────────────────────────────────
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<ProductIn>({
    barcode: product.barcode,
    name: product.name,
    product_model_id: product.product_model?.id ?? null,
    category_id: product.category?.id ?? null,
    price: Number(product.price),
    cost_price: Number(product.cost_price),
    color: product.color,
    ram: product.ram,
    storage: product.storage,
    sale_tax_id: product.sale_tax?.id ?? null,
    purchase_tax_id: product.purchase_tax?.id ?? null,
  });
  const [formBrandId, setFormBrandId] = useState<number | undefined>(product.product_model?.brand?.id);
  const [error, setError] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(mediaUrl(product.image));
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formModels = useMemo(
    () => (formBrandId ? allModels.filter((m) => m.brand.id === formBrandId) : allModels),
    [formBrandId, allModels],
  );

  const selectedCategoryType = useMemo(() => {
    if (!form.category_id) return product.product_type;
    const cat = categories.find((c) => c.id === form.category_id);
    return cat?.product_type ?? "standard";
  }, [form.category_id, categories, product.product_type]);

  const openEdit = () => {
    setForm({
      barcode: product.barcode,
      name: product.name,
      product_model_id: product.product_model?.id ?? null,
      category_id: product.category?.id ?? null,
      price: Number(product.price),
      cost_price: Number(product.cost_price),
      color: product.color,
      ram: product.ram,
      storage: product.storage,
      sale_tax_id: product.sale_tax?.id ?? null,
      purchase_tax_id: product.purchase_tax?.id ?? null,
    });
    setFormBrandId(product.product_model?.brand?.id);
    setError("");
    setImageFile(null);
    setImagePreview(mediaUrl(product.image));
    setEditOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const updated = await updateMut.mutateAsync({ id: product.id, data: form });
      if (imageFile) {
        await uploadImageMut.mutateAsync({ id: product.id, file: imageFile });
      }
      if (product.image && !imagePreview && !imageFile) {
        await deleteImageMut.mutateAsync(product.id);
      }
      setEditOpen(false);
      onProductUpdated?.(updated);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  const sell = Number(product.price);
  const cost = Number(product.cost_price);
  const margin = sell - cost;
  const imgSrc = mediaUrl(product.image);

  return (
    <div className="space-y-5">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux produits
      </button>

      {/* ── Hero header card ────────────────────────── */}
      <div className="bg-slate-50/80 border border-border rounded-lg p-6">
        <div className="flex gap-6">
          {/* Product image */}
          <div className="flex-shrink-0">
            {imgSrc ? (
              <img
                src={imgSrc}
                alt={product.name}
                className="w-32 h-32 rounded-xl object-cover border border-border shadow-sm"
              />
            ) : (
              <div
                className="w-32 h-32 rounded-xl flex flex-col items-center justify-center gap-1.5 border border-border"
                style={{
                  background: product.product_type === "serialized" ? "hsl(var(--orange) / 0.06)" : "hsl(var(--success) / 0.06)",
                }}
              >
                <Package
                  size={28}
                  strokeWidth={1.2}
                  style={{
                    color: product.product_type === "serialized" ? "hsl(var(--orange) / 0.4)" : "hsl(var(--success) / 0.4)",
                  }}
                />
                <span className="text-[10px] text-muted-foreground/50">Aucune image</span>
              </div>
            )}
          </div>

          {/* Identity */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-foreground leading-tight">
                  {product.name || product.barcode || `#${product.id}`}
                </h2>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide"
                    style={{
                      background: product.product_type === "serialized" ? "hsl(var(--orange) / 0.1)" : "hsl(var(--info) / 0.1)",
                      color: product.product_type === "serialized" ? "hsl(var(--orange))" : "hsl(var(--info))",
                    }}
                  >
                    {product.product_type === "serialized" ? "Sérialisé" : "Standard"}
                  </span>
                  {product.barcode && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                      <Barcode size={12} />
                      {product.barcode}
                    </span>
                  )}
                </div>
                {/* Classification breadcrumb */}
                <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
                  {product.category && (
                    <>
                      <span className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">{product.category.name}</span>
                      <ChevronRight size={10} />
                    </>
                  )}
                  {product.product_model?.brand && (
                    <>
                      <span className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">{product.product_model.brand.name}</span>
                      <ChevronRight size={10} />
                    </>
                  )}
                  {product.product_model && (
                    <span className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">{product.product_model.name}</span>
                  )}
                  {!product.category && !product.product_model && (
                    <span className="text-muted-foreground/50">Non classifié</span>
                  )}
                </div>
              </div>
              <button
                onClick={openEdit}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex-shrink-0"
              >
                <Pencil size={14} />
                Modifier
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Stats ribbon (4 columns) ────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Stock */}
        <div className="bg-slate-50/80 border border-border rounded-lg p-4 flex items-center gap-4">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${product.stock_qty > 0 ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
            <ShoppingCart size={18} className={product.stock_qty > 0 ? "text-emerald-500" : "text-red-500"} />
          </div>
          <div>
            <div className={`text-2xl font-bold tabular-nums leading-none ${product.stock_qty > 0 ? "text-emerald-400" : "text-red-400"}`}>
              {product.stock_qty}
            </div>
            <div className="text-xs text-muted-foreground mt-1">En stock</div>
          </div>
        </div>
        {/* Sell price */}
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <Tag size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{formatPrice(sell)}</div>
            <div className="text-xs text-muted-foreground mt-1">Prix vente</div>
          </div>
        </div>
        {/* Cost price */}
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center flex-shrink-0">
            <CircleDollarSign size={18} className="text-orange-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">
              {cost > 0 ? formatPrice(cost) : "—"}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Prix achat</div>
          </div>
        </div>
        {/* Margin */}
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${margin > 0 ? "bg-emerald-500/10" : margin < 0 ? "bg-red-500/10" : "bg-muted"}`}>
            <TrendingUp size={18} className={margin > 0 ? "text-emerald-500" : margin < 0 ? "text-red-500" : "text-muted-foreground"} />
          </div>
          <div>
            <div className={`text-2xl font-bold tabular-nums leading-none ${margin > 0 ? "text-emerald-400" : margin < 0 ? "text-red-400" : "text-muted-foreground"}`}>
              {cost > 0 ? formatPrice(margin) : "—"}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Marge</div>
          </div>
        </div>
      </div>

      {/* ── Two-column detail cards ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Classification */}
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Layers size={15} className="text-primary" />
            </div>
            <h3 className="text-base font-bold text-foreground">Classification</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Catégorie</span>
              {product.category ? (
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}
                >
                  {product.category.name}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground/50">Non définie</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Marque</span>
              {product.product_model?.brand ? (
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ background: "hsl(var(--info) / 0.1)", color: "hsl(var(--info))" }}
                >
                  {product.product_model.brand.name}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground/50">Non définie</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Modèle</span>
              {product.product_model ? (
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ background: "hsl(var(--purple) / 0.1)", color: "hsl(var(--purple))" }}
                >
                  {product.product_model.name}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground/50">Non défini</span>
              )}
            </div>
          </div>
        </div>

        {/* Spécifications techniques */}
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <HardDrive size={15} className="text-primary" />
            </div>
            <h3 className="text-base font-bold text-foreground">Spécifications</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Palette size={13} className="text-muted-foreground" />
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Couleur</span>
              </div>
              {product.color ? (
                <span className="text-sm font-medium text-foreground">{product.color}</span>
              ) : (
                <span className="text-xs text-muted-foreground/50">—</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <div className="flex items-center gap-2">
                <MemoryStick size={13} className="text-muted-foreground" />
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Mémoire RAM</span>
              </div>
              <span className={`text-sm ${product.ram ? "font-medium text-foreground" : "text-muted-foreground/50"}`}>
                {product.ram || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-2">
                <HardDrive size={13} className="text-muted-foreground" />
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Stockage</span>
              </div>
              <span className={`text-sm ${product.storage ? "font-medium text-foreground" : "text-muted-foreground/50"}`}>
                {product.storage || "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── TVA info ────────────────────────────────── */}
      {(product.sale_tax || product.purchase_tax) && (
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Percent size={15} className="text-primary" />
            </div>
            <h3 className="text-base font-bold text-foreground">TVA</h3>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">TVA Vente</span>
              {product.sale_tax ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600">
                  {product.sale_tax.name} ({Number(product.sale_tax.rate)}%)
                </span>
              ) : (
                <span className="text-xs text-muted-foreground/50">—</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2.5 border-b border-border/50">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">TVA Achat</span>
              {product.purchase_tax ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-500/10 text-orange-600">
                  {product.purchase_tax.name} ({Number(product.purchase_tax.rate)}%)
                </span>
              ) : (
                <span className="text-xs text-muted-foreground/50">—</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Product edit modal ──────────────────────── */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Modifier le produit"
      >
        <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto scrollbar-thin pr-1">
          {error && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {error}
            </div>
          )}

          {/* Image */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Image</label>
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
              <div className="flex items-center gap-3">
                <div className="relative group/img">
                  <img src={imagePreview} alt="Aperçu" className="w-20 h-20 rounded-md object-cover border border-border" />
                  <div className="absolute inset-0 bg-black/50 rounded-md opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1">
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors"><Upload size={12} /></button>
                    <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); }} className="w-7 h-7 rounded-lg bg-red-500/30 flex items-center justify-center text-white hover:bg-red-500/50 transition-colors"><Trash size={12} /></button>
                  </div>
                </div>
                {imageFile && <span className="text-xs text-foreground truncate max-w-[140px]">{imageFile.name}</span>}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-md border border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm text-muted-foreground"
              >
                <ImagePlus size={16} />
                Ajouter une image
              </button>
            )}
          </div>

          {/* Name + Barcode */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom</label>
              <input
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus
                placeholder="Nom du produit"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Code-barres</label>
              <input
                value={form.barcode ?? ""}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                placeholder="EAN-13, UPC..."
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm font-mono placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>

          {/* Classification */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Marque</label>
              <select
                value={formBrandId ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : undefined;
                  setFormBrandId(val);
                  setForm({ ...form, product_model_id: null });
                }}
                className="w-full px-3 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
              >
                <option value="">—</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Modèle</label>
              <select
                value={form.product_model_id ?? ""}
                onChange={(e) => setForm({ ...form, product_model_id: e.target.value ? Number(e.target.value) : null })}
                disabled={!formBrandId}
                className="w-full px-3 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none disabled:opacity-40"
              >
                <option value="">—</option>
                {formModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Catégorie</label>
              <select
                value={form.category_id ?? ""}
                onChange={(e) => setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })}
                className="w-full px-3 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
              >
                <option value="">—</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Couleur</label>
              <input
                value={form.color ?? ""}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                placeholder="ex: Noir"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">RAM</label>
              <input
                value={form.ram ?? ""}
                onChange={(e) => setForm({ ...form, ram: e.target.value })}
                placeholder="ex: 8 Go"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Stockage</label>
              <input
                value={form.storage ?? ""}
                onChange={(e) => setForm({ ...form, storage: e.target.value })}
                placeholder="ex: 256 Go"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>

          {/* Prices */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Prix de vente (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                required
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums font-semibold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Prix d'achat (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={form.cost_price ?? 0}
                onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })}
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums font-semibold"
              />
            </div>
          </div>

          {/* Margin preview */}
          {form.price > 0 && (form.cost_price ?? 0) > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-md bg-muted/30 border border-border">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Marge</div>
              <div className={`text-sm font-bold tabular-nums ${form.price - (form.cost_price ?? 0) > 0 ? "text-emerald-400" : "text-red-400"}`}>
                {formatPrice(form.price - (form.cost_price ?? 0))}
              </div>
            </div>
          )}

          {/* TVA */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">TVA Vente</label>
              <select
                value={form.sale_tax_id ?? ""}
                onChange={(e) => setForm({ ...form, sale_tax_id: e.target.value ? Number(e.target.value) : null })}
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              >
                <option value="">— Aucune —</option>
                {saleTaxes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({Number(t.rate)}%)</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">TVA Achat</label>
              <select
                value={form.purchase_tax_id ?? ""}
                onChange={(e) => setForm({ ...form, purchase_tax_id: e.target.value ? Number(e.target.value) : null })}
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              >
                <option value="">— Aucune —</option>
                {purchaseTaxes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({Number(t.rate)}%)</option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={updateMut.isPending || uploadImageMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {(updateMut.isPending || uploadImageMut.isPending) ? (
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
