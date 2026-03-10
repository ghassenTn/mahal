import { useState, type FormEvent } from "react";
import {
  Plus, Pencil, Trash2, Loader2, Search,
  MapPin, ChevronRight, Star,
} from "lucide-react";
import {
  useEmplacements,
  useCreateEmplacement,
  useUpdateEmplacement,
  useDeleteEmplacement,
  type Emplacement,
  type EmplacementIn,
} from "@/hooks/use-inventory";
import { Modal, ConfirmDialog, EmptyState } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

export function EmplacementsTab() {
  const { data: emplacements = [], isLoading } = useEmplacements();
  const createMut = useCreateEmplacement();
  const updateMut = useUpdateEmplacement();
  const deleteMut = useDeleteEmplacement();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Emplacement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Emplacement | null>(null);
  const [form, setForm] = useState<EmplacementIn>({ name: "", description: "", is_default: false });
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const filtered = emplacements.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()),
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", description: "", is_default: false });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (emp: Emplacement) => {
    setEditing(emp);
    setForm({ name: emp.name, description: emp.description, is_default: emp.is_default });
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
            placeholder="Rechercher un emplacement..."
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

      {/* List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<MapPin size={24} />}
          label="Aucun emplacement"
          sublabel="Créez votre premier emplacement de stockage"
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((emp, i) => (
            <div
              key={emp.id}
              className="flex items-center gap-3 px-4 py-3 rounded-md bg-card border border-border group"
              style={{ animation: `slide-up 0.3s ease-out ${i * 0.04}s both` }}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background: emp.is_default
                    ? "hsl(var(--success) / 0.1)"
                    : "hsl(var(--primary) / 0.1)",
                }}
              >
                {emp.is_default ? (
                  <Star size={16} style={{ color: "hsl(var(--success))" }} />
                ) : (
                  <MapPin size={16} className="text-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{emp.name}</span>
                  {emp.is_default && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                      style={{ background: "hsl(var(--success) / 0.1)", color: "hsl(var(--success))" }}
                    >
                      Par défaut
                    </span>
                  )}
                </div>
                {emp.description && (
                  <div className="text-xs text-muted-foreground truncate">{emp.description}</div>
                )}
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openEdit(emp)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <Pencil size={13} />
                </button>
                <button
                  onClick={() => setDeleteTarget(emp)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <ChevronRight size={14} className="text-muted-foreground/40" />
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Modifier l'emplacement" : "Nouvel emplacement"}
      >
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
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Nom
            </label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              autoFocus
              placeholder="ex: Vitrine principale"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Description
            </label>
            <textarea
              value={form.description ?? ""}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description optionnelle..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default ?? false}
                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                className="w-4 h-4 rounded border-border accent-primary"
              />
              <div>
                <div className="text-sm font-medium text-foreground">Emplacement par défaut</div>
                <div className="text-[10px] text-muted-foreground">
                  Utilisé automatiquement pour les nouvelles entrées de stock
                </div>
              </div>
            </label>
          </div>
          <button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {createMut.isPending || updateMut.isPending ? (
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
        title="Supprimer l'emplacement"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.name}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
