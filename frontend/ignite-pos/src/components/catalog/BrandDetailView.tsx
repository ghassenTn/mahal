import { useState, useMemo, type FormEvent } from "react";
import {
  ArrowLeft, Bookmark, Loader2, Plus,
  Pencil, Trash2, ChevronRight, Cpu,
  ChevronLeft, Package, Layers,
} from "lucide-react";
import {
  useProductModels,
  useBrands,
  useCategories,
  useProducts,
  useCreateProductModel,
  useUpdateProductModel,
  useDeleteProductModel,
  useUpdateBrand,
  type Brand,
  type BrandIn,
  type ProductModel,
  type ProductModelIn,
} from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "./CategoriesTab";
import type { ApiError } from "@/lib/api";

interface BrandDetailViewProps {
  brand: Brand;
  onBack: () => void;
  /** Called after a successful brand edit so the parent can refresh its state. */
  onBrandUpdated?: (updated: Brand) => void;
}

export function BrandDetailView({ brand, onBack, onBrandUpdated }: BrandDetailViewProps) {
  const { data: models = [], isLoading: modelsLoading } = useProductModels(brand.id);
  const { data: allBrands = [] } = useBrands();
  const { data: allCategories = [] } = useCategories();
  const { data: products = [] } = useProducts({ brand_id: brand.id });
  const createModelMut = useCreateProductModel();
  const updateModelMut = useUpdateProductModel();
  const deleteModelMut = useDeleteProductModel();
  const updateBrandMut = useUpdateBrand();

  // ── Brand edit state ───────────────────────────────
  const [brandEditOpen, setBrandEditOpen] = useState(false);
  const [brandForm, setBrandForm] = useState<BrandIn>({
    name: brand.name,
    category_ids: brand.categories.map((c) => c.id),
  });
  const [brandError, setBrandError] = useState("");

  // ── Model CRUD state ──────────────────────────────
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<ProductModel | null>(null);
  const [deleteModelTarget, setDeleteModelTarget] = useState<ProductModel | null>(null);
  const [modelForm, setModelForm] = useState<ProductModelIn>({ name: "", brand_id: brand.id, description: "" });
  const [modelError, setModelError] = useState("");

  // Product count per model
  const productCountByModel = useMemo(() => {
    const map: Record<number, number> = {};
    for (const p of products) {
      const modelId = p.product_model?.id;
      if (modelId) {
        map[modelId] = (map[modelId] ?? 0) + 1;
      }
    }
    return map;
  }, [products]);

  // ── Pagination ─────────────────────────────────
  const PAGE_SIZE = 5;
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(models.length / PAGE_SIZE));
  const paginatedModels = useMemo(
    () => models.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [models, page],
  );

  // ── Brand edit handlers ────────────────────────────
  const openBrandEdit = () => {
    setBrandForm({ name: brand.name, category_ids: brand.categories.map((c) => c.id) });
    setBrandError("");
    setBrandEditOpen(true);
  };

  const handleBrandSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBrandError("");
    try {
      const updated = await updateBrandMut.mutateAsync({ id: brand.id, data: brandForm });
      setBrandEditOpen(false);
      onBrandUpdated?.(updated);
    } catch (err) {
      setBrandError((err as ApiError).detail ?? "Erreur");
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

  // ── Model handlers ────────────────────────────────
  const openCreateModel = () => {
    setEditingModel(null);
    setModelForm({ name: "", brand_id: brand.id, description: "" });
    setModelError("");
    setModelModalOpen(true);
  };

  const openEditModel = (model: ProductModel) => {
    setEditingModel(model);
    setModelForm({ name: model.name, brand_id: model.brand.id, description: model.description });
    setModelError("");
    setModelModalOpen(true);
  };

  const handleModelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setModelError("");
    try {
      if (editingModel) {
        await updateModelMut.mutateAsync({ id: editingModel.id, data: modelForm });
      } else {
        await createModelMut.mutateAsync(modelForm);
      }
      setModelModalOpen(false);
    } catch (err) {
      setModelError((err as ApiError).detail ?? "Erreur");
    }
  };

  const handleDeleteModel = async () => {
    if (!deleteModelTarget) return;
    try {
      await deleteModelMut.mutateAsync(deleteModelTarget.id);
      setDeleteModelTarget(null);
    } catch (err) {
      setModelError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  return (
    <div className="space-y-5">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux marques
      </button>

      {/* ── Header card ─────────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Bookmark size={22} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">{brand.name}</h2>
              {brand.categories.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {brand.categories.map((c) => (
                    <span
                      key={c.id}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                      style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}
                    >
                      {c.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5">Aucune catégorie assignée</p>
              )}
            </div>
          </div>
          <button
            onClick={openBrandEdit}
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
            <Cpu size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{models.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Modèles</div>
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
            <Layers size={18} className="text-violet-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{brand.categories.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Catégories</div>
          </div>
        </div>
      </div>

      {/* ── Modèles table ───────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground">Modèles</h3>
          <button
            onClick={openCreateModel}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98]"
          >
            <Plus size={15} />
            <span>Ajouter</span>
          </button>
        </div>

        {modelsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 size={20} className="animate-spin text-muted-foreground" />
          </div>
        ) : models.length === 0 ? (
          <EmptyState
            icon={<Cpu size={22} />}
            label="Aucun modèle"
            sublabel="Ajoutez un modèle à cette marque"
          />
        ) : (
          <>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-3 py-2.5 font-semibold">Nom</th>
                <th className="text-left px-3 py-2.5 font-semibold">Description</th>
                <th className="text-left px-3 py-2.5 font-semibold">Produits</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {paginatedModels.map((model, i) => (
                <tr
                  key={model.id}
                  className="group hover:bg-muted/30 transition-colors"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                >
                  <td className="px-3 py-3">
                    <span className="text-sm font-medium text-primary">{model.name}</span>
                  </td>
                  <td className="px-3 py-3 text-sm text-muted-foreground truncate max-w-[200px]">
                    {model.description || "—"}
                  </td>
                  <td className="px-3 py-3 text-sm text-muted-foreground tabular-nums">
                    {productCountByModel[model.id] ?? 0}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEditModel(model)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => setDeleteModelTarget(model)}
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
                Page {page + 1} sur {totalPages} · {models.length} modèle{models.length > 1 ? "s" : ""}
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

      {/* ── Brand edit modal ────────────────────────── */}
      <Modal
        open={brandEditOpen}
        onClose={() => setBrandEditOpen(false)}
        title="Modifier la marque"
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
            disabled={updateBrandMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateBrandMut.isPending ? (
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

      {/* ── Model create/edit modal ─────────────────── */}
      <Modal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        title={editingModel ? "Modifier le modèle" : "Nouveau modèle"}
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
            disabled={createModelMut.isPending || updateModelMut.isPending || modelForm.brand_id === 0}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {(createModelMut.isPending || updateModelMut.isPending) ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                {editingModel ? "Enregistrer" : "Créer"}
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </form>
      </Modal>

      {/* ── Model delete confirm ────────────────────── */}
      <ConfirmDialog
        open={!!deleteModelTarget}
        onClose={() => setDeleteModelTarget(null)}
        onConfirm={handleDeleteModel}
        title="Supprimer le modèle"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteModelTarget?.name}" ? Tous les produits associés seront supprimés.`}
        loading={deleteModelMut.isPending}
      />
    </div>
  );
}
