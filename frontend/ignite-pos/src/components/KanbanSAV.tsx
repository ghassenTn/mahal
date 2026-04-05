import { useState, useMemo } from "react";
import { Plus, Search, Edit, Eye, Trash2, X, Loader2 } from "lucide-react";
import {
  useReparations,
  useCreateReparation,
  useChangeReparationStatus,
  useUpdateReparation,
  useDeleteReparation,
  useReparationStats,
  type Reparation,
  type ReparationStatus,
  type ReparationIn,
  type ReparationUpdateIn,
  type ReparationPriority,
} from "@/hooks/use-sav";
import { toast } from "sonner";

/* ── Column definitions ─────────────────────────────────── */
const COLUMNS: { id: ReparationStatus; label: string; color: string; glow: string }[] = [
  { id: "attente", label: "En attente", color: "hsl(var(--warning))", glow: "hsl(var(--warning) / 0.2)" },
  { id: "diagnostic", label: "Diagnostic", color: "hsl(var(--info, 210 80% 60%))", glow: "hsl(var(--info, 210 80% 60%) / 0.2)" },
  { id: "en_attente_piece", label: "Attente pièce", color: "hsl(var(--orange, 30 90% 55%))", glow: "hsl(var(--orange, 30 90% 55%) / 0.2)" },
  { id: "en_cours", label: "En cours", color: "hsl(var(--primary))", glow: "hsl(var(--primary) / 0.2)" },
  { id: "termine", label: "Terminé", color: "hsl(var(--purple, 270 60% 60%))", glow: "hsl(var(--purple, 270 60% 60%) / 0.2)" },
  { id: "livre", label: "Livré ✓", color: "hsl(var(--success))", glow: "hsl(var(--success) / 0.2)" },
];

const PRIORITY_COLORS: Record<ReparationPriority, string> = {
  low: "text-muted-foreground",
  normal: "text-foreground",
  high: "text-orange-500",
  urgent: "text-red-500",
};

const PRIORITY_LABELS: Record<ReparationPriority, string> = {
  low: "Basse",
  normal: "Normale",
  high: "Haute",
  urgent: "Urgente",
};

/* ── Helper to format dates ──────────────────────────────── */
function fmtDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const dayMs = 86400000;
  if (diff < dayMs && d.getDate() === now.getDate()) {
    return `Aujourd'hui ${d.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit" })}`;
  }
  if (diff < 2 * dayMs) return `Hier ${d.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit" })}`;
  return d.toLocaleDateString("fr-TN", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit" });
}

/* ── Main component ──────────────────────────────────────── */
export function KanbanSAV() {
  const { data: reparations = [], isLoading } = useReparations();
  const { data: stats } = useReparationStats();
  const changeStatus = useChangeReparationStatus();
  const createRep = useCreateReparation();
  const updateRep = useUpdateReparation();
  const deleteRep = useDeleteReparation();

  const [dragging, setDragging] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<ReparationStatus | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingRep, setEditingRep] = useState<Reparation | null>(null);
  const [viewingRep, setViewingRep] = useState<Reparation | null>(null);

  // Group reparations by status
  const grouped = useMemo(() => {
    const map: Record<ReparationStatus, Reparation[]> = {
      attente: [], diagnostic: [], en_attente_piece: [], en_cours: [],
      termine: [], livre: [], annule: [],
    };
    const q = search.toLowerCase();
    for (const r of reparations) {
      if (q && !r.client_name.toLowerCase().includes(q) &&
          !r.device_brand.toLowerCase().includes(q) &&
          !r.device_model.toLowerCase().includes(q) &&
          !r.issue_description.toLowerCase().includes(q) &&
          !r.technician.toLowerCase().includes(q)) continue;
      map[r.status]?.push(r);
    }
    return map;
  }, [reparations, search]);

  const handleDrop = (targetCol: ReparationStatus) => {
    if (dragging === null) return;
    const card = reparations.find((r) => r.id === dragging);
    if (!card || card.status === targetCol) {
      setDragging(null);
      setDragOver(null);
      return;
    }
    changeStatus.mutate(
      { id: dragging, status: targetCol },
      {
        onSuccess: () => toast.success("Statut mis à jour"),
        onError: (e) => toast.error(e.message || "Erreur"),
      }
    );
    setDragging(null);
    setDragOver(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-3 bg-card/35 border border-border rounded-lg p-4">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 shrink-0 px-1">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Rechercher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{stats?.total ?? reparations.length}</span> tickets
        </div>

        <button
          onClick={() => { setEditingRep(null); setShowForm(true); }}
          className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium flex items-center gap-2 hover:bg-primary/90 transition-colors"
        >
          <Plus size={16} />
          Nouveau ticket
        </button>
      </div>

      {/* Kanban board */}
      <div className="flex gap-3 flex-1 overflow-x-auto pb-3">
        {COLUMNS.map((col) => (
          <div
            key={col.id}
            className="flex-shrink-0 w-72 flex flex-col rounded-md overflow-hidden transition-all duration-200"
            style={{
              background: dragOver === col.id ? col.glow : "hsl(var(--card))",
              border: `1px solid ${dragOver === col.id ? col.color : "hsl(var(--border))"}`,
              boxShadow: dragOver === col.id ? `0 0 20px ${col.glow}` : "none",
            }}
            onDragOver={(e) => { e.preventDefault(); setDragOver(col.id); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={() => handleDrop(col.id)}
          >
            {/* Column header */}
            <div
              className="flex items-center justify-between px-4 py-3 border-b border-border"
              style={{ borderBottom: `1px solid ${col.color}30` }}
            >
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: col.color, boxShadow: `0 0 6px ${col.color}` }} />
                <span className="text-sm font-semibold text-foreground">{col.label}</span>
              </div>
              <span
                className="w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold"
                style={{ background: `${col.color}20`, color: col.color }}
              >
                {grouped[col.id]?.length ?? 0}
              </span>
            </div>

            {/* Cards */}
            <div className="flex-1 p-3 space-y-2 overflow-y-auto scrollbar-thin">
              {(grouped[col.id] ?? []).map((card) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => setDragging(card.id)}
                  onDragEnd={() => { setDragging(null); setDragOver(null); }}
                  className={`p-3 rounded-lg border border-border bg-muted/30 cursor-grab active:cursor-grabbing transition-all duration-200 group ${
                    dragging === card.id ? "opacity-40 scale-95" : "hover:border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">{card.client_name}</div>
                      <div className="text-xs text-muted-foreground truncate">{card.device_brand} {card.device_model}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {card.estimated_cost > 0 && (
                        <span
                          className="text-xs font-bold px-1.5 py-0.5 rounded"
                          style={{ background: `${col.color}15`, color: col.color }}
                        >
                          {Number(card.estimated_cost).toFixed(0)} DT
                        </span>
                      )}
                      {/* Actions */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-0.5">
                        <button
                          onClick={() => setViewingRep(card)}
                          className="p-1 rounded hover:bg-muted/80"
                          title="Voir"
                        >
                          <Eye size={12} className="text-muted-foreground" />
                        </button>
                        <button
                          onClick={() => { setEditingRep(card); setShowForm(true); }}
                          className="p-1 rounded hover:bg-muted/80"
                          title="Modifier"
                        >
                          <Edit size={12} className="text-muted-foreground" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Supprimer ce ticket ?")) {
                              deleteRep.mutate(card.id, {
                                onSuccess: () => toast.success("Ticket supprimé"),
                                onError: (e) => toast.error(e.message),
                              });
                            }
                          }}
                          className="p-1 rounded hover:bg-muted/80"
                          title="Supprimer"
                        >
                          <Trash2 size={12} className="text-destructive" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                    <span className="w-1 h-1 rounded-full bg-muted-foreground" />
                    <span className="truncate">{card.issue_description}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{fmtDate(card.received_at)}</span>
                    <div className="flex items-center gap-1.5">
                      {card.priority !== "normal" && (
                        <span className={`text-[10px] font-bold ${PRIORITY_COLORS[card.priority]}`}>
                          {PRIORITY_LABELS[card.priority]}
                        </span>
                      )}
                      {card.technician && (
                        <span
                          className="px-1.5 py-0.5 rounded-full"
                          style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
                        >
                          {card.technician}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {(grouped[col.id]?.length ?? 0) === 0 && (
                <div className="text-center py-6 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                  {search ? "Aucun résultat" : "Glisser ici"}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit form overlay */}
      {showForm && (
        <RepairFormOverlay
          repair={editingRep}
          onClose={() => { setShowForm(false); setEditingRep(null); }}
          onCreate={(data) => {
            createRep.mutate(data, {
              onSuccess: () => { toast.success("Ticket créé"); setShowForm(false); },
              onError: (e) => toast.error(e.message || "Erreur"),
            });
          }}
          onUpdate={(id, data) => {
            updateRep.mutate({ id, data }, {
              onSuccess: () => { toast.success("Ticket mis à jour"); setShowForm(false); setEditingRep(null); },
              onError: (e) => toast.error(e.message || "Erreur"),
            });
          }}
          isSubmitting={createRep.isPending || updateRep.isPending}
        />
      )}

      {/* Detail view overlay */}
      {viewingRep && (
        <RepairDetailOverlay
          repair={viewingRep}
          onClose={() => setViewingRep(null)}
          onEdit={() => { setEditingRep(viewingRep); setShowForm(true); setViewingRep(null); }}
        />
      )}
    </div>
  );
}

/* ── Repair form overlay ─────────────────────────────────── */
function RepairFormOverlay({
  repair,
  onClose,
  onCreate,
  onUpdate,
  isSubmitting,
}: {
  repair: Reparation | null;
  onClose: () => void;
  onCreate: (data: ReparationIn) => void;
  onUpdate: (id: number, data: ReparationUpdateIn) => void;
  isSubmitting: boolean;
}) {
  const isEdit = !!repair;
  const [form, setForm] = useState({
    client_name: repair?.client_name ?? "",
    client_phone: repair?.client_phone ?? "",
    device_type: repair?.device_type ?? "",
    device_brand: repair?.device_brand ?? "",
    device_model: repair?.device_model ?? "",
    device_serial: repair?.device_serial ?? "",
    device_password: repair?.device_password ?? "",
    device_condition: repair?.device_condition ?? "",
    issue_description: repair?.issue_description ?? "",
    diagnostic: repair?.diagnostic ?? "",
    solution: repair?.solution ?? "",
    technician: repair?.technician ?? "",
    priority: (repair?.priority ?? "normal") as ReparationPriority,
    estimated_cost: repair?.estimated_cost?.toString() ?? "0",
    final_cost: repair?.final_cost?.toString() ?? "0",
    deposit_amount: repair?.deposit_amount?.toString() ?? "0",
    notes: repair?.notes ?? "",
  });

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_name.trim() || !form.issue_description.trim()) {
      toast.error("Nom client et description requises");
      return;
    }
    if (isEdit && repair) {
      onUpdate(repair.id, {
        ...form,
        estimated_cost: parseFloat(form.estimated_cost) || 0,
        final_cost: parseFloat(form.final_cost) || 0,
        deposit_amount: parseFloat(form.deposit_amount) || 0,
      });
    } else {
      onCreate({
        ...form,
        estimated_cost: parseFloat(form.estimated_cost) || 0,
        deposit_amount: parseFloat(form.deposit_amount) || 0,
      });
    }
  };

  const inputCls = "w-full h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "text-xs font-medium text-muted-foreground mb-1 block";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-card border border-border rounded-xl shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-base font-semibold text-foreground">
            {isEdit ? "Modifier le ticket" : "Nouveau ticket SAV"}
          </h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-muted">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Client info */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nom client *</label>
              <input className={inputCls} value={form.client_name} onChange={(e) => set("client_name", e.target.value)} required />
            </div>
            <div>
              <label className={labelCls}>Téléphone</label>
              <input className={inputCls} value={form.client_phone} onChange={(e) => set("client_phone", e.target.value)} />
            </div>
          </div>

          {/* Device info */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Type appareil</label>
              <input className={inputCls} placeholder="Smartphone, Tablette…" value={form.device_type} onChange={(e) => set("device_type", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Marque</label>
              <input className={inputCls} placeholder="Apple, Samsung…" value={form.device_brand} onChange={(e) => set("device_brand", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Modèle</label>
              <input className={inputCls} value={form.device_model} onChange={(e) => set("device_model", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>IMEI / N° série</label>
              <input className={inputCls} value={form.device_serial} onChange={(e) => set("device_serial", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Code déverrouillage</label>
              <input className={inputCls} value={form.device_password} onChange={(e) => set("device_password", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Priorité</label>
              <select className={inputCls} value={form.priority} onChange={(e) => set("priority", e.target.value)}>
                <option value="low">Basse</option>
                <option value="normal">Normale</option>
                <option value="high">Haute</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
          </div>

          {/* Condition */}
          <div>
            <label className={labelCls}>État de l'appareil</label>
            <textarea
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              rows={2}
              value={form.device_condition}
              onChange={(e) => set("device_condition", e.target.value)}
              placeholder="Rayures, bosses, état général…"
            />
          </div>

          {/* Issue */}
          <div>
            <label className={labelCls}>Description du problème *</label>
            <textarea
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              rows={2}
              value={form.issue_description}
              onChange={(e) => set("issue_description", e.target.value)}
              required
            />
          </div>

          {/* Diagnostic & Solution (edit only) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Diagnostic</label>
              <textarea
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                rows={2}
                value={form.diagnostic}
                onChange={(e) => set("diagnostic", e.target.value)}
              />
            </div>
            {isEdit && (
              <div>
                <label className={labelCls}>Solution</label>
                <textarea
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  rows={2}
                  value={form.solution}
                  onChange={(e) => set("solution", e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Technicien */}
          <div>
            <label className={labelCls}>Technicien</label>
            <input className={inputCls} value={form.technician} onChange={(e) => set("technician", e.target.value)} />
          </div>

          {/* Financial */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Coût estimé</label>
              <input type="number" step="0.001" className={inputCls} value={form.estimated_cost} onChange={(e) => set("estimated_cost", e.target.value)} />
            </div>
            {isEdit && (
              <div>
                <label className={labelCls}>Coût final</label>
                <input type="number" step="0.001" className={inputCls} value={form.final_cost} onChange={(e) => set("final_cost", e.target.value)} />
              </div>
            )}
            <div>
              <label className={labelCls}>Acompte</label>
              <input type="number" step="0.001" className={inputCls} value={form.deposit_amount} onChange={(e) => set("deposit_amount", e.target.value)} />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes internes</label>
            <textarea
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              rows={2}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-9 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              {isEdit ? "Enregistrer" : "Créer le ticket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Detail view overlay ─────────────────────────────────── */
function RepairDetailOverlay({
  repair,
  onClose,
  onEdit,
}: {
  repair: Reparation;
  onClose: () => void;
  onEdit: () => void;
}) {
  const row = (label: string, value: string | number | null | undefined) => {
    if (!value && value !== 0) return null;
    return (
      <div className="flex items-baseline justify-between py-1.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-sm text-foreground font-medium text-right max-w-[60%] break-words">{value}</span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-base font-semibold text-foreground">
            Ticket #{repair.id}
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={onEdit} className="p-1.5 rounded hover:bg-muted" title="Modifier">
              <Edit size={14} />
            </button>
            <button onClick={onClose} className="p-1.5 rounded hover:bg-muted">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-1 divide-y divide-border/50">
          <div className="pb-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Client</div>
            {row("Nom", repair.client_name)}
            {row("Téléphone", repair.client_phone)}
          </div>
          <div className="py-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Appareil</div>
            {row("Type", repair.device_type)}
            {row("Marque", repair.device_brand)}
            {row("Modèle", repair.device_model)}
            {row("IMEI / Série", repair.device_serial)}
            {row("État", repair.device_condition)}
          </div>
          <div className="py-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Réparation</div>
            {row("Problème", repair.issue_description)}
            {row("Diagnostic", repair.diagnostic)}
            {row("Solution", repair.solution)}
            {row("Technicien", repair.technician)}
            {row("Priorité", PRIORITY_LABELS[repair.priority])}
          </div>
          <div className="py-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Financier</div>
            {row("Coût estimé", `${Number(repair.estimated_cost).toFixed(3)} DT`)}
            {row("Coût final", `${Number(repair.final_cost).toFixed(3)} DT`)}
            {row("Acompte", `${Number(repair.deposit_amount).toFixed(3)} DT`)}
            {row("Payé", repair.is_paid ? "Oui" : "Non")}
          </div>
          <div className="py-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Dates</div>
            {row("Réception", fmtDate(repair.received_at))}
            {repair.completed_at && row("Terminé", fmtDate(repair.completed_at))}
            {repair.delivered_at && row("Livré", fmtDate(repair.delivered_at))}
          </div>
          {repair.notes && (
            <div className="pt-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Notes</div>
              <p className="text-sm text-foreground whitespace-pre-wrap">{repair.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
