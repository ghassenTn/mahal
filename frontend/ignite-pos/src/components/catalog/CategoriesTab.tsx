import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  Plus, Pencil, Trash2, X, Loader2, Search, Tag,
  ChevronRight, AlertTriangle, Box, Smartphone, Eye, Package,
} from "lucide-react";
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  type Category,
  type CategoryIn,
} from "@/hooks/use-catalog";
import type { ApiError } from "@/lib/api";
import { useTablePagination, TablePagination } from "./TablePagination";

// ---------------------------------------------------------------------------
// Modal shell (reused across catalog)
// ---------------------------------------------------------------------------
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      onClick={onClose}
      style={{ background: "hsl(var(--overlay-bg))", backdropFilter: "blur(4px)" }}
    >
      <div
        className="w-full max-w-md mx-4 bg-card border border-border rounded-lg shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "fade-in-scale 0.2s ease-out" }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Confirm delete dialog
// ---------------------------------------------------------------------------
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  loading,
  confirmLabel = "Supprimer",
  variant = "destructive",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  loading?: boolean;
  confirmLabel?: string;
  variant?: "destructive" | "primary";
}) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      onClick={onClose}
      style={{ background: "hsl(var(--overlay-bg))", backdropFilter: "blur(4px)" }}
    >
      <div
        className="w-full max-w-sm mx-4 bg-card border border-border rounded-lg shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "fade-in-scale 0.15s ease-out" }}
      >
        <div className="p-6 text-center space-y-4">
          <div
            className="w-12 h-12 rounded-lg mx-auto flex items-center justify-center"
            style={{ background: variant === "destructive" ? "hsl(var(--destructive) / 0.15)" : "hsl(var(--primary) / 0.15)" }}
          >
            <AlertTriangle size={24} style={{ color: variant === "destructive" ? "hsl(var(--destructive))" : "hsl(var(--primary))" }} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground mt-1">{message}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-md text-sm font-medium bg-muted text-foreground hover:bg-accent transition-colors"
            >
              Annuler
            </button>
            <button
              onClick={onConfirm}
              disabled={loading}
              className={`flex-1 py-2.5 rounded-md text-sm font-medium hover:opacity-90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${
                variant === "destructive"
                  ? "bg-destructive text-destructive-foreground"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
export function EmptyState({ icon, label, sublabel }: { icon: React.ReactNode; label: string; sublabel?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-lg bg-muted/50 border border-border flex items-center justify-center mb-4 text-muted-foreground">
        {icon}
      </div>
      <p className="text-sm font-medium text-foreground">{label}</p>
      {sublabel && <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Categories Tab
// ---------------------------------------------------------------------------
export function CategoriesTab({ onSelectCategory }: { onSelectCategory?: (cat: Category) => void }) {
  const { data: categories = [], isLoading } = useCategories();
  const createMut = useCreateCategory();
  const updateMut = useUpdateCategory();
  const deleteMut = useDeleteCategory();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryIn>({ name: "", description: "", product_type: "standard" });
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const filtered = categories.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  const pagination = useTablePagination(filtered);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", description: "", product_type: "standard" });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description, product_type: cat.product_type });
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
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une catégorie..."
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
        <EmptyState icon={<Tag size={24} />} label="Aucune catégorie" sublabel="Créez votre première catégorie pour organiser vos produits" />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Catégorie</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Type</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold max-w-[240px]">Description</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Produits</th>
                <th className="text-left px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">Créée le</th>
                <th className="text-center px-4 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold w-[100px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {pagination.paginatedItems.map((cat, i) => (
                <tr
                  key={cat.id}
                  className="group hover:bg-muted/30 transition-colors cursor-pointer"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.02}s both` }}
                  onClick={() => onSelectCategory?.(cat)}
                >
                  {/* Name + icon */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          background: cat.product_type === "serialized"
                            ? "hsl(var(--orange) / 0.1)"
                            : "hsl(var(--primary) / 0.1)",
                        }}
                      >
                        {cat.product_type === "serialized" ? (
                          <Smartphone size={14} style={{ color: "hsl(var(--orange))" }} />
                        ) : (
                          <Box size={14} className="text-primary" />
                        )}
                      </div>
                      <span className="font-medium text-foreground">{cat.name}</span>
                    </div>
                  </td>
                  {/* Type badge */}
                  <td className="px-4 py-2.5">
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                      style={{
                        background: cat.product_type === "serialized" ? "hsl(var(--orange) / 0.1)" : "hsl(var(--info) / 0.1)",
                        color: cat.product_type === "serialized" ? "hsl(var(--orange))" : "hsl(var(--info))",
                      }}
                    >
                      {cat.product_type === "serialized" ? "Sérialisé" : "Standard"}
                    </span>
                  </td>
                  {/* Description */}
                  <td className="px-4 py-2.5 max-w-[240px]">
                    <span className="text-muted-foreground truncate block">
                      {cat.description || "—"}
                    </span>
                  </td>
                  {/* Product count */}
                  <td className="px-4 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center justify-center gap-1 min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold ${
                        cat.product_count > 0
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Package size={10} />
                      {cat.product_count}
                    </span>
                  </td>
                  {/* Created */}
                  <td className="px-4 py-2.5 text-muted-foreground text-xs tabular-nums">
                    {new Date(cat.created_at).toLocaleDateString("fr-TN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  {/* Actions */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); onSelectCategory?.(cat); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="Voir détail"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); openEdit(cat); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDeleteTarget(cat); }}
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
            noun="catégorie"
          />
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier la catégorie" : "Nouvelle catégorie"}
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
              placeholder="ex: Téléphones"
              className="w-full px-3.5 py-2.5 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description optionnelle..."
              rows={2}
              className="w-full px-3.5 py-2.5 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Type d'article</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, product_type: "standard" })}
                className={`flex items-center gap-2.5 p-3 rounded-md border text-left transition-all ${
                  form.product_type === "standard"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-muted-foreground/40"
                }`}
              >
                <Box size={16} className={form.product_type === "standard" ? "text-primary" : "text-muted-foreground"} />
                <div>
                  <div className={`text-xs font-semibold ${form.product_type === "standard" ? "text-primary" : "text-foreground"}`}>Standard</div>
                  <div className="text-[10px] text-muted-foreground">Géré par quantité</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, product_type: "serialized" })}
                className={`flex items-center gap-2.5 p-3 rounded-md border text-left transition-all ${
                  form.product_type === "serialized"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-muted-foreground/40"
                }`}
              >
                <Smartphone size={16} className={form.product_type === "serialized" ? "text-orange-400" : "text-muted-foreground"} />
                <div>
                  <div className={`text-xs font-semibold ${form.product_type === "serialized" ? "text-orange-400" : "text-foreground"}`}>Sérialisé</div>
                  <div className="text-[10px] text-muted-foreground">Suivi par IMEI/SN</div>
                </div>
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground">Détermine si les produits de cette catégorie sont suivis par numéro de série</p>
          </div>
          <button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending}
            className="w-full py-2.5 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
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
        title="Supprimer la catégorie"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.name}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
