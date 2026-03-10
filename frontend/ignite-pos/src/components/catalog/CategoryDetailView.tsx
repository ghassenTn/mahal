import { useState, useMemo, type FormEvent } from "react";
import {
  ArrowLeft, Layers, Loader2, Plus,
  Pencil, Trash2, ChevronRight,
  ChevronLeft, Bookmark, Package, Tag,
} from "lucide-react";
import {
  useBrands,
  useCategories,
  useProducts,
  useCreateBrand,
  useUpdateBrand,
  useDeleteBrand,
  useUpdateCategory,
  type Category,
  type Brand,
  type BrandIn,
  type CategoryIn,
} from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "./CategoriesTab";
import type { ApiError } from "@/lib/api";

interface CategoryDetailViewProps {
  category: Category;
  onBack: () => void;
  /** Called after a successful category edit so the parent can refresh its state. */
  onCategoryUpdated?: (updated: Category) => void;
}

export function CategoryDetailView({ category, onBack, onCategoryUpdated }: CategoryDetailViewProps) {
  const { data: brands = [], isLoading: brandsLoading } = useBrands(category.id);
  const { data: allCategories = [] } = useCategories();
  const { data: products = [] } = useProducts({ category_id: category.id });
  const createBrandMut = useCreateBrand();
  const updateBrandMut = useUpdateBrand();
  const deleteBrandMut = useDeleteBrand();
  const updateCategoryMut = useUpdateCategory();

  // ── Category edit state ────────────────────────────
  const [catEditOpen, setCatEditOpen] = useState(false);
  const [catForm, setCatForm] = useState<CategoryIn>({
    name: category.name,
    description: category.description,
    product_type: category.product_type,
  });
  const [catError, setCatError] = useState("");

  // ── Brand CRUD state ───────────────────────────────
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [deleteBrandTarget, setDeleteBrandTarget] = useState<Brand | null>(null);
  const [brandForm, setBrandForm] = useState<BrandIn>({ name: "", category_ids: [category.id] });
  const [brandError, setBrandError] = useState("");

  // Product count per brand
  const productCountByBrand = useMemo(() => {
    const map: Record<number, number> = {};
    for (const p of products) {
      const brandId = p.product_model?.brand?.id;
      if (brandId) {
        map[brandId] = (map[brandId] ?? 0) + 1;
      }
    }
    return map;
  }, [products]);

  // ── Pagination ─────────────────────────────────
  const PAGE_SIZE = 5;
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(brands.length / PAGE_SIZE));
  const paginatedBrands = useMemo(
    () => brands.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [brands, page],
  );

  // ── Category edit handlers ─────────────────────────
  const openCatEdit = () => {
    setCatForm({ name: category.name, description: category.description, product_type: category.product_type });
    setCatError("");
    setCatEditOpen(true);
  };

  const handleCatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCatError("");
    try {
      const updated = await updateCategoryMut.mutateAsync({ id: category.id, data: catForm });
      setCatEditOpen(false);
      onCategoryUpdated?.(updated);
    } catch (err) {
      setCatError((err as ApiError).detail ?? "Erreur");
    }
  };

  // ── Brand handlers ─────────────────────────────────
  const openCreateBrand = () => {
    setEditingBrand(null);
    setBrandForm({ name: "", category_ids: [category.id] });
    setBrandError("");
    setBrandModalOpen(true);
  };

  const openEditBrand = (brand: Brand) => {
    setEditingBrand(brand);
    setBrandForm({ name: brand.name, category_ids: brand.categories.map((c) => c.id) });
    setBrandError("");
    setBrandModalOpen(true);
  };

  const handleBrandSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBrandError("");
    try {
      if (editingBrand) {
        await updateBrandMut.mutateAsync({ id: editingBrand.id, data: brandForm });
      } else {
        await createBrandMut.mutateAsync(brandForm);
      }
      setBrandModalOpen(false);
    } catch (err) {
      setBrandError((err as ApiError).detail ?? "Erreur");
    }
  };

  const handleDeleteBrand = async () => {
    if (!deleteBrandTarget) return;
    try {
      await deleteBrandMut.mutateAsync(deleteBrandTarget.id);
      setDeleteBrandTarget(null);
    } catch (err) {
      setBrandError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const toggleCategory = (id: number) => {
    setBrandForm((prev) => ({
      ...prev,
      category_ids: prev.category_ids?.includes(id)
        ? prev.category_ids.filter((c) => c !== id)
        : [...(prev.category_ids ?? []), id],
    }));
  };

  return (
    <div className="space-y-5">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux catégories
      </button>

      {/* ── Header card ─────────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Layers size={22} className="text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-foreground">{category.name}</h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style={{
                    background: category.product_type === "serialized"
                      ? "hsl(var(--primary) / 0.1)"
                      : "hsl(var(--muted))",
                    color: category.product_type === "serialized"
                      ? "hsl(var(--primary))"
                      : "hsl(var(--muted-foreground))",
                  }}
                >
                  {category.product_type === "serialized" ? "Sérialisé (IMEI/SN)" : "Standard"}
                </span>
              </div>
              {category.description ? (
                <p className="text-xs text-muted-foreground mt-0.5">{category.description}</p>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5">Aucune description</p>
              )}
            </div>
          </div>
          <button
            onClick={openCatEdit}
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
            <Bookmark size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{brands.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Marques</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
            <Package size={18} className="text-emerald-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{products.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Produits</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center flex-shrink-0">
            <Tag size={18} className="text-violet-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">
              {category.product_type === "serialized" ? "IMEI" : "QTÉ"}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Type de suivi</div>
          </div>
        </div>
      </div>

      {/* ── Marques table ───────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground">Marques</h3>
          <button
            onClick={openCreateBrand}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98]"
          >
            <Plus size={15} />
            <span>Ajouter</span>
          </button>
        </div>

        {brandsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 size={20} className="animate-spin text-muted-foreground" />
          </div>
        ) : brands.length === 0 ? (
          <EmptyState
            icon={<Layers size={22} />}
            label="Aucune marque"
            sublabel="Ajoutez une marque à cette catégorie"
          />
        ) : (
          <>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-3 py-2.5 font-semibold">Nom</th>
                <th className="text-left px-3 py-2.5 font-semibold">Produits</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {paginatedBrands.map((brand, i) => (
                <tr
                  key={brand.id}
                  className="group hover:bg-muted/30 transition-colors"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                >
                  <td className="px-3 py-3">
                    <span className="text-sm font-medium text-primary">{brand.name}</span>
                  </td>
                  <td className="px-3 py-3 text-sm text-muted-foreground tabular-nums">
                    {productCountByBrand[brand.id] ?? 0}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEditBrand(brand)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => setDeleteBrandTarget(brand)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Page {page + 1} sur {totalPages} · {brands.length} marque{brands.length > 1 ? "s" : ""}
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

      {/* ── Category edit modal ─────────────────────── */}
      <Modal
        open={catEditOpen}
        onClose={() => setCatEditOpen(false)}
        title="Modifier la catégorie"
      >
        <form onSubmit={handleCatSubmit} className="space-y-4">
          {catError && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {catError}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom</label>
            <input
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              required
              autoFocus
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
            <textarea
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              placeholder="Description optionnelle..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={updateCategoryMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateCategoryMut.isPending ? (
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

      {/* ── Brand create/edit modal ─────────────────── */}
      <Modal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title={editingBrand ? "Modifier la marque" : "Nouvelle marque"}
      >
        <form onSubmit={handleBrandSubmit} className="space-y-4">
          {brandError && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {brandError}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom</label>
            <input
              value={brandForm.name}
              onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
              required
              autoFocus
              placeholder="ex: Apple"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>

          {/* Category selection */}
          {allCategories.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Catégories</label>
              <div className="flex flex-wrap gap-2">
                {allCategories.map((cat) => {
                  const selected = brandForm.category_ids?.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={createBrandMut.isPending || updateBrandMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {(createBrandMut.isPending || updateBrandMut.isPending) ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                {editingBrand ? "Enregistrer" : "Créer"}
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </form>
      </Modal>

      {/* ── Brand delete confirm ────────────────────── */}
      <ConfirmDialog
        open={!!deleteBrandTarget}
        onClose={() => setDeleteBrandTarget(null)}
        onConfirm={handleDeleteBrand}
        title="Supprimer la marque"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteBrandTarget?.name}" ?`}
        loading={deleteBrandMut.isPending}
      />
    </div>
  );
}
