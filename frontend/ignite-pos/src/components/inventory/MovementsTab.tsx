import { useState } from "react";
import {
  Search, ArrowRightLeft,
  Filter, Clock, Package, MapPin,
} from "lucide-react";
import {
  useMovements,
  useEmplacements,
  type StockMovement,
} from "@/hooks/use-inventory";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";

const TYPE_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  purchase:   { label: "Achat",      bg: "hsl(var(--success) / 0.1)",      fg: "hsl(var(--success))" },
  sale:       { label: "Vente",      bg: "hsl(var(--info) / 0.1)",         fg: "hsl(var(--info))" },
  transfer:   { label: "Transfert",  bg: "hsl(var(--purple) / 0.1)",       fg: "hsl(var(--purple))" },
  adjustment: { label: "Ajustement", bg: "hsl(var(--orange) / 0.1)",       fg: "hsl(var(--orange))" },
  return:     { label: "Retour",     bg: "hsl(var(--destructive) / 0.1)",  fg: "hsl(var(--destructive))" },
};

const TYPE_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "purchase", label: "Achat" },
  { value: "sale", label: "Vente" },
  { value: "transfer", label: "Transfert" },
  { value: "adjustment", label: "Ajustement" },
  { value: "return", label: "Retour" },
];

export function MovementsTab() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState<number | undefined>();

  const { data: emplacements = [] } = useEmplacements();
  const { data: movements = [], isLoading } = useMovements({
    movement_type: typeFilter || undefined,
    location_id: locationFilter,
  });

  const filtered = movements.filter((m) =>
    m.product_name.toLowerCase().includes(search.toLowerCase()) ||
    m.reference.toLowerCase().includes(search.toLowerCase()) ||
    m.notes.toLowerCase().includes(search.toLowerCase()),
  );

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  const movementColumns: ColumnDef<StockMovement>[] = [
    {
      key: "date",
      header: "Date",
      render: (mv) => (
        <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
          {formatDate(mv.created_at)}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (mv) => {
        const t = TYPE_MAP[mv.movement_type] ?? TYPE_MAP.adjustment;
        return (
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap"
            style={{ background: t.bg, color: t.fg }}
          >
            {t.label}
          </span>
        );
      },
    },
    {
      key: "product",
      header: "Produit",
      render: (mv) => (
        <div className="flex items-center gap-2">
          <Package size={14} className="text-primary shrink-0" />
          <span className="font-medium text-foreground">{mv.product_name}</span>
        </div>
      ),
    },
    {
      key: "quantity",
      header: "Qté",
      align: "right",
      render: (mv) => (
        <span className="font-semibold tabular-nums text-foreground">
          {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
        </span>
      ),
    },
    {
      key: "locations",
      header: "De → Vers",
      render: (mv) => <LocationFlow movement={mv} emplacements={emplacements} />,
    },
    {
      key: "reference",
      header: "Référence",
      render: (mv) =>
        mv.reference ? (
          <span className="text-xs font-mono text-muted-foreground px-2 py-0.5 rounded bg-muted/50">
            {mv.reference}
          </span>
        ) : mv.notes ? (
          <span className="text-xs text-muted-foreground truncate max-w-[150px] block">
            {mv.notes}
          </span>
        ) : (
          <span className="text-muted-foreground/40">—</span>
        ),
    },
  ];

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par produit ou référence..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        {/* Type filter pills */}
        <div className="flex items-center gap-1 flex-wrap">
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTypeFilter(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                typeFilter === opt.value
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
          <Clock size={13} />
          <span>{filtered.length} mouvement{filtered.length !== 1 ? "s" : ""}</span>
        </div>
      </div>

      {/* Table */}
      <DataTable<StockMovement>
        columns={movementColumns}
        data={filtered}
        rowKey={(mv) => mv.id}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={<ArrowRightLeft size={24} />}
            label="Aucun mouvement"
            sublabel="L'historique des mouvements de stock apparaîtra ici"
          />
        }
        pageSize={10}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// From → To location display
// ---------------------------------------------------------------------------
function LocationFlow({
  movement,
  emplacements,
}: {
  movement: StockMovement;
  emplacements: { id: number; name: string }[];
}) {
  const getName = (id: number | null) => {
    if (!id) return null;
    return emplacements.find((e) => e.id === id)?.name ?? `#${id}`;
  };

  const from = getName(movement.from_location_id);
  const to = getName(movement.to_location_id);

  if (!from && !to) return <span className="text-muted-foreground/40">—</span>;

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {from && (
        <span className="flex items-center gap-1">
          <MapPin size={10} />
          {from}
        </span>
      )}
      {from && to && <span className="text-muted-foreground/50">→</span>}
      {to && (
        <span className="flex items-center gap-1">
          <MapPin size={10} />
          {to}
        </span>
      )}
    </div>
  );
}
