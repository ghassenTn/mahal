import { useState } from "react";
import {
  Loader2, Search, Smartphone, MapPin, Filter,
  ArrowUpDown, Hash,
} from "lucide-react";
import {
  useSerialUnits,
  useEmplacements,
  useUpdateSerialUnit,
  type SerialUnit,
  type SerialUnitUpdateIn,
} from "@/hooks/use-inventory";
import { Modal, EmptyState } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  in_stock:  { label: "En stock",   bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  sold:      { label: "Vendu",      bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  returned:  { label: "Retourné",   bg: "hsl(var(--orange) / 0.1)",  fg: "hsl(var(--orange))" },
  defective: { label: "Défectueux", bg: "hsl(var(--destructive) / 0.1)", fg: "hsl(var(--destructive))" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "in_stock", label: "En stock" },
  { value: "sold", label: "Vendu" },
  { value: "returned", label: "Retourné" },
  { value: "defective", label: "Défectueux" },
];

export function SerialUnitsTab() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState<number | undefined>();
  const [sortField, setSortField] = useState<"sn" | "product" | "status" | "location">("sn");
  const [sortAsc, setSortAsc] = useState(true);

  // Edit modal
  const [editTarget, setEditTarget] = useState<SerialUnit | null>(null);
  const [editForm, setEditForm] = useState<SerialUnitUpdateIn>({});
  const [editError, setEditError] = useState("");

  const { data: emplacements = [] } = useEmplacements();
  const { data: serialUnits = [], isLoading } = useSerialUnits({
    status: statusFilter || undefined,
    location_id: locationFilter,
    search: search || undefined,
  });
  const updateMut = useUpdateSerialUnit();

  const sorted = [...serialUnits].sort((a, b) => {
    let cmp = 0;
    if (sortField === "sn") cmp = a.serial_number.localeCompare(b.serial_number);
    else if (sortField === "product") cmp = a.product_name.localeCompare(b.product_name);
    else if (sortField === "status") cmp = a.status.localeCompare(b.status);
    else cmp = (a.location_name ?? "").localeCompare(b.location_name ?? "");
    return sortAsc ? cmp : -cmp;
  });

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else { setSortField(field); setSortAsc(true); }
  };

  const openEdit = (unit: SerialUnit) => {
    setEditTarget(unit);
    setEditForm({
      status: unit.status,
      location_id: unit.location_id,
      cost_price: unit.cost_price ? Number(unit.cost_price) : null,
      notes: unit.notes,
    });
    setEditError("");
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError("");
    try {
      await updateMut.mutateAsync({ id: editTarget.id, data: editForm });
      setEditTarget(null);
    } catch (err) {
      setEditError((err as ApiError).detail ?? "Erreur");
    }
  };

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par n° série ou produit..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        {/* Status filter pills */}
        <div className="flex items-center gap-1">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === opt.value
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Location filter */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Filter size={14} className="text-muted-foreground" />
          <select
            value={locationFilter ?? ""}
            onChange={(e) => setLocationFilter(e.target.value ? Number(e.target.value) : undefined)}
            className="bg-transparent text-sm text-foreground outline-none cursor-pointer"
          >
            <option value="">Tous les emplacements</option>
            {emplacements.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Hash size={13} />
          <span>{sorted.length} unité{sorted.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          En stock:
          <span className="font-semibold text-foreground">
            {sorted.filter((s) => s.status === "in_stock").length}
          </span>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={<Smartphone size={24} />}
          label="Aucune unité sérialisée"
          sublabel="Les unités avec IMEI/SN apparaîtront ici"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th
                  className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort("sn")}
                >
                  <span className="flex items-center gap-1">
                    N° Série
                    <ArrowUpDown size={11} className={sortField === "sn" ? "text-primary" : "opacity-30"} />
                  </span>
                </th>
                <th
                  className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort("product")}
                >
                  <span className="flex items-center gap-1">
                    Produit
                    <ArrowUpDown size={11} className={sortField === "product" ? "text-primary" : "opacity-30"} />
                  </span>
                </th>
                <th
                  className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort("location")}
                >
                  <span className="flex items-center gap-1">
                    Emplacement
                    <ArrowUpDown size={11} className={sortField === "location" ? "text-primary" : "opacity-30"} />
                  </span>
                </th>
                <th
                  className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer select-none"
                  onClick={() => handleSort("status")}
                >
                  <span className="flex items-center gap-1">
                    Statut
                    <ArrowUpDown size={11} className={sortField === "status" ? "text-primary" : "opacity-30"} />
                  </span>
                </th>
                <th className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider text-right">
                  Coût
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((unit, i) => {
                const st = STATUS_MAP[unit.status] ?? STATUS_MAP.in_stock;
                return (
                  <tr
                    key={unit.id}
                    className="border-b border-border/50 hover:bg-muted/20 transition-colors cursor-pointer"
                    style={{ animation: `slide-up 0.3s ease-out ${i * 0.02}s both` }}
                    onClick={() => openEdit(unit)}
                  >
                    <td className="py-3 pr-4">
                      <span className="font-mono text-xs px-2 py-1 rounded-md bg-muted/50 text-foreground">
                        {unit.serial_number}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Smartphone size={14} className="text-primary shrink-0" />
                        <span className="font-medium text-foreground">{unit.product_name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      {unit.location_name ? (
                        <div className="flex items-center gap-2">
                          <MapPin size={12} className="text-muted-foreground" />
                          <span className="text-muted-foreground">{unit.location_name}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
                        style={{ background: st.bg, color: st.fg }}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {unit.cost_price ? `${Number(unit.cost_price).toFixed(2)} DT` : "—"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Serial Unit Modal */}
      <Modal
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Modifier — ${editTarget?.serial_number ?? ""}`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && (
            <div
              className="px-4 py-2.5 rounded-md text-xs"
              style={{
                background: "hsl(var(--destructive) / 0.1)",
                border: "1px solid hsl(var(--destructive) / 0.3)",
                color: "hsl(var(--destructive))",
              }}
            >
              {editError}
            </div>
          )}

          {/* Product (read-only) */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Produit
            </label>
            <input
              value={editTarget?.product_name ?? ""}
              readOnly
              className="w-full px-4 py-3 rounded-md bg-muted/30 border border-border text-foreground/60 text-sm outline-none cursor-not-allowed"
            />
          </div>

          {/* Status */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Statut
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUS_MAP).map(([value, { label, fg }]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setEditForm({ ...editForm, status: value })}
                  className={`p-2.5 rounded-md border-2 text-xs font-semibold text-left transition-all ${
                    editForm.status === value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-muted-foreground/40"
                  }`}
                  style={editForm.status === value ? { color: fg } : {}}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Emplacement
            </label>
            <select
              value={editForm.location_id ?? ""}
              onChange={(e) =>
                setEditForm({ ...editForm, location_id: e.target.value ? Number(e.target.value) : null })
              }
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            >
              <option value="">Aucun emplacement</option>
              {emplacements.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>

          {/* Cost price */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Prix coûtant (DT)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={editForm.cost_price ?? ""}
              onChange={(e) =>
                setEditForm({ ...editForm, cost_price: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="0.00"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Notes
            </label>
            <textarea
              value={editForm.notes ?? ""}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              placeholder="Notes optionnelles..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={updateMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateMut.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              "Enregistrer"
            )}
          </button>
        </form>
      </Modal>
    </>
  );
}
