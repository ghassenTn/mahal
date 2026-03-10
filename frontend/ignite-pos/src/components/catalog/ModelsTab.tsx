import { useState, useMemo, type FormEvent } from "react";
import {
  Plus, Pencil, Trash2, Loader2, Search, Cpu, ChevronRight, Eye,
  ChevronDown, Package,
} from "lucide-react";
import {
  useProductModels,
  useBrands,
  useCreateProductModel,
  useUpdateProductModel,
  useDeleteProductModel,
  type ProductModel,
  type ProductModelIn,
} from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "./CategoriesTab";
import { useTablePagination, TablePagination } from "./TablePagination";
import type { ApiError } from "@/lib/api";

interface ModelsTabProps {
  onSelectModel?: (model: ProductModel) => void;
}

export function ModelsTab({ onSelectModel }: ModelsTabProps) {
  const { data: models = [], isLoading } = useProductModels();
  const { data: brands = [] } = useBrands();
  const createMut = useCreateProductModel();
  const updateMut = useUpdateProductModel();
  const deleteMut = useDeleteProductModel();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductModel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductModel | null>(null);
  const [form, setForm] = useState<ProductModelIn>({ name: "", brand_id: 0, description: "" });
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState<number | undefined>();
  const [showAllBrands, setShowAllBrands] = useState(false);

  const filtered = models
    .filter((m) => !brandFilter || m.brand.id === brandFilter)
    .filter(
      (m) =>
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.brand.name.toLowerCase().includes(search.toLowerCase()),
    );

  const pagination = useTablePagination(filtered);

  // Count models per brand for the filter badges
  const brandModelCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const m of models) {
      counts.set(m.brand.id, (counts.get(m.brand.id) || 0) + 1);
    }
    return counts;
  }, [models]);

  // Show max 10 brand pills initially, expandable
  const BRAND_PILL_LIMIT = 10;
  const visibleBrands = showAllBrands ? brands : brands.slice(0, BRAND_PILL_LIMIT);
  const hasMoreBrands = brands.length > BRAND_PILL_LIMIT;

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", brand_id: brands[0]?.id ?? 0, description: "" });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (model: ProductModel) => {
    setEditing(model);
    setForm({ name: model.name, brand_id: model.brand.id, description: model.description });
    setError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, data: form });
      } else {
        await createMut.mutateAsync(form);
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
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un modèle..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>
        <button
          onClick={openCreate}
          disabled={brands.length === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0 disabled:opacity-50"
        >
          <Plus size={15} />
          <span>Ajouter</span>
        </button>
      </div>

      {/* Brand filter pills — compact with overflow */}
      {brands.length > 0 && (
        <div className="flex items-center gap-1.5 mb-4 flex-wrap">
          <button
            onClick={() => setBrandFilter(undefined)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
              !brandFilter
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent"
            }`}
          >
            Tous
            <span className="ml-1 opacity-70">{models.length}</span>
          </button>
          {visibleBrands.map((b) => {
            const count = brandModelCounts.get(b.id) || 0;
            return (
              <button
                key={b.id}
                onClick={() => setBrandFilter(brandFilter === b.id ? undefined : b.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                  brandFilter === b.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent"
                }`}
              >
                {b.name}
                {count > 0 && <span className="ml-1 opacity-60">{count}</span>}
              </button>
            );
          })}
          {hasMoreBrands && (
            <button
              onClick={() => setShowAllBrands(!showAllBrands)}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-primary hover:bg-primary/10 transition-all flex items-center gap-1"
            >
              {showAllBrands ? "Réduire" : `+${brands.length - BRAND_PILL_LIMIT} marques`}
              <ChevronDown size={12} className={`transition-transform ${showAllBrands ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Cpu size={24} />} label="Aucun modèle" sublabel="Créez d'abord une marque, puis ajoutez des modèles" />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Modèle</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Marque</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold max-w-[200px]">Description</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Produits</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Créé le</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold w-[100px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {pagination.paginatedItems.map((model, i) => (
                <tr
                  key={model.id}
                  className="group hover:bg-muted/30 transition-colors cursor-pointer"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.02}s both` }}
                  onClick={() => onSelectModel?.(model)}
                >
                  {/* Model name */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                        style={{ background: "hsl(var(--purple) / 0.1)" }}
                      >
                        <Cpu size={14} style={{ color: "hsl(var(--purple))" }} />
                      </div>
                      <span className="font-medium text-foreground">{model.name}</span>
                    </div>
                  </td>
                  {/* Brand */}
                  <td className="px-4 py-2.5">
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{ background: "hsl(var(--info) / 0.1)", color: "hsl(var(--info))" }}
                    >
                      {model.brand.name}
                    </span>
                  </td>
                  {/* Description */}
                  <td className="px-4 py-2.5 max-w-[200px]">
                    <span className="text-muted-foreground truncate block">
                      {model.description || "—"}
                    </span>
                  </td>
                  {/* Product count */}
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center gap-1 min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold ${
                        model.product_count > 0
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Package size={10} />
                      {model.product_count}
                    </span>
                  </td>
                  {/* Created */}
                  <td className="px-4 py-2.5 text-muted-foreground text-xs tabular-nums">
                    {new Date(model.created_at).toLocaleDateString("fr-TN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  {/* Actions */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); onSelectModel?.(model); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="Voir détail"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); openEdit(model); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDeleteTarget(model); }}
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
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            noun="modèle"
          />
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier le modèle" : "Nouveau modèle"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom du modèle</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              autoFocus
              placeholder="ex: iPhone 15 Pro"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Marque</label>
            <select
              value={form.brand_id}
              onChange={(e) => setForm({ ...form, brand_id: Number(e.target.value) })}
              required
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all appearance-none"
            >
              <option value={0} disabled>Sélectionner une marque</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description optionnelle..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending || form.brand_id === 0}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {(createMut.isPending || updateMut.isPending) ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                {editing ? "Enregistrer" : "Créer"}
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </form>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer le modèle"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.name}" ? Tous les produits associés seront supprimés.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
