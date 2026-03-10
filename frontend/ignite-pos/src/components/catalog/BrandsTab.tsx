import { useState, type FormEvent } from "react";
import {
  Plus, Pencil, Trash2, Loader2, Search, Bookmark, ChevronRight, Eye, Cpu,
} from "lucide-react";
import {
  useBrands,
  useCategories,
  useCreateBrand,
  useUpdateBrand,
  useDeleteBrand,
  type Brand,
  type BrandIn,
} from "@/hooks/use-catalog";
import { Modal, ConfirmDialog, EmptyState } from "./CategoriesTab";
import { useTablePagination, TablePagination } from "./TablePagination";
import type { ApiError } from "@/lib/api";

interface BrandsTabProps {
  onSelectBrand?: (brand: Brand) => void;
}

export function BrandsTab({ onSelectBrand }: BrandsTabProps) {
  const { data: brands = [], isLoading } = useBrands();
  const { data: categories = [] } = useCategories();
  const createMut = useCreateBrand();
  const updateMut = useUpdateBrand();
  const deleteMut = useDeleteBrand();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);
  const [form, setForm] = useState<BrandIn>({ name: "", category_ids: [] });
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const filtered = brands.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase()),
  );

  const pagination = useTablePagination(filtered);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", category_ids: [] });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (brand: Brand) => {
    setEditing(brand);
    setForm({ name: brand.name, category_ids: brand.categories.map((c) => c.id) });
    setError("");
    setModalOpen(true);
  };

  const toggleCategory = (id: number) => {
    setForm((prev) => ({
      ...prev,
      category_ids: prev.category_ids?.includes(id)
        ? prev.category_ids.filter((c) => c !== id)
        : [...(prev.category_ids ?? []), id],
    }));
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
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une marque..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0"
        >
          <Plus size={15} />
          <span>Ajouter</span>
        </button>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Bookmark size={24} />} label="Aucune marque" sublabel="Créez votre première marque (Apple, Samsung...)" />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Marque</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Catégories</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Modèles</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Créée le</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold w-[100px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {pagination.paginatedItems.map((brand, i) => (
                <tr
                  key={brand.id}
                  className="group hover:bg-muted/30 transition-colors cursor-pointer"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.02}s both` }}
                  onClick={() => onSelectBrand?.(brand)}
                >
                  {/* Name + icon */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                        style={{ background: "hsl(var(--info) / 0.1)" }}
                      >
                        <Bookmark size={14} style={{ color: "hsl(var(--info))" }} />
                      </div>
                      <span className="font-medium text-foreground">{brand.name}</span>
                    </div>
                  </td>
                  {/* Categories */}
                  <td className="px-4 py-2.5">
                    {brand.categories.length > 0 ? (
                      <div className="flex items-center gap-1 flex-wrap">
                        {brand.categories.slice(0, 3).map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium"
                            style={{ background: "hsl(var(--primary) / 0.1)", color: "hsl(var(--primary))" }}
                          >
                            {c.name}
                          </span>
                        ))}
                        {brand.categories.length > 3 && (
                          <span className="text-[10px] text-muted-foreground font-medium">
                            +{brand.categories.length - 3}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  {/* Model count */}
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center gap-1 min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold ${
                        brand.model_count > 0
                          ? "bg-purple-500/15 text-purple-500"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Cpu size={10} />
                      {brand.model_count}
                    </span>
                  </td>
                  {/* Created */}
                  <td className="px-4 py-2.5 text-muted-foreground text-xs tabular-nums">
                    {new Date(brand.created_at).toLocaleDateString("fr-TN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  {/* Actions */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); onSelectBrand?.(brand); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="Voir détail"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); openEdit(brand); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDeleteTarget(brand); }}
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
            noun="marque"
          />
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier la marque" : "Nouvelle marque"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="px-4 py-2.5 rounded-md text-xs" style={{ background: "hsl(var(--destructive) / 0.1)", border: "1px solid hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              autoFocus
              placeholder="ex: Apple"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>

          {/* Category selection */}
          {categories.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Catégories</label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const selected = form.category_ids?.includes(cat.id);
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
            disabled={createMut.isPending || updateMut.isPending}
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
        title="Supprimer la marque"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.name}" ? Tous les modèles associés seront supprimés.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
