import { useState, useMemo } from "react";
import {
  Search, Package, ArrowUpDown,
  ImageIcon, Smartphone, MapPin,
} from "lucide-react";
import {
  useStockOverview,
  useEmplacements,
  type StockOverviewRow,
} from "@/hooks/use-inventory";
import { useCategories, useBrands, useProductModels } from "@/hooks/use-catalog";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { MEDIA_BASE } from "@/lib/api";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function imgUrl(path: string | null) {
  if (!path) return null;
  return `${MEDIA_BASE}${path}`;
}

/** Grouped product row — one row per product, all locations merged. */
interface GroupedRow {
  product_id: number;
  designation: string;
  brand: string;
  model: string;
  color: string;
  image: string | null;
  kind: "standard" | "serialized" | "mixed";
  totalQty: number;
  locations: { name: string; qty: number }[];
  serials: { sn: string; status: string; location: string | null }[];
}

function groupRows(rows: StockOverviewRow[]): GroupedRow[] {
  const map = new Map<number, GroupedRow>();

  for (const r of rows) {
    let g = map.get(r.product_id);
    if (!g) {
      g = {
        product_id: r.product_id,
        designation: r.designation,
        brand: r.brand,
        model: r.model,
        color: r.color,
        image: r.image,
        kind: r.kind,
        totalQty: 0,
        locations: [],
        serials: [],
      };
      map.set(r.product_id, g);
    }

    // Update image if missing
    if (!g.image && r.image) g.image = r.image;

    if (r.kind === "serialized") {
      g.serials.push({
        sn: r.serial_number ?? "",
        status: r.serial_status ?? "in_stock",
        location: r.location_name,
      });
      g.totalQty += 1;
      // Track location for serial too
      const loc = r.location_name ?? "Sans empl.";
      const existing = g.locations.find((l) => l.name === loc);
      if (existing) existing.qty += 1;
      else g.locations.push({ name: loc, qty: 1 });
    } else {
      g.totalQty += r.quantity;
      const loc = r.location_name ?? "Sans empl.";
      const existing = g.locations.find((l) => l.name === loc);
      if (existing) existing.qty += r.quantity;
      else g.locations.push({ name: loc, qty: r.quantity });
    }

    // Track kind
    if (g.kind !== r.kind) g.kind = "mixed";
  }

  return Array.from(map.values());
}

// Status for the grouped row
function groupStatus(g: GroupedRow) {
  if (g.totalQty <= 0) return { label: "Rupture", bg: "hsl(var(--destructive) / 0.1)", fg: "hsl(var(--destructive))" };
  if (g.kind !== "serialized" && g.totalQty <= 5)
    return { label: "Faible", bg: "hsl(var(--orange) / 0.1)", fg: "hsl(var(--orange))" };
  return { label: "En stock", bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" };
}

// ---------------------------------------------------------------------------
// Sort types
// ---------------------------------------------------------------------------
type SortField = "designation" | "brand" | "model" | "color" | "quantity";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function StockOverviewTab() {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<number | undefined>();
  const [kindFilter, setKindFilter] = useState<"" | "standard" | "serialized">("");
  const [categoryFilter, setCategoryFilter] = useState<number | undefined>();
  const [brandFilter, setBrandFilter] = useState<number | undefined>();
  const [modelFilter, setModelFilter] = useState<number | undefined>();
  const [sortField, setSortField] = useState<SortField>("designation");
  const [sortAsc, setSortAsc] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const { data: emplacements = [] } = useEmplacements();
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands(categoryFilter);
  const { data: models = [] } = useProductModels(brandFilter);

  const { data: rawRows = [], isLoading } = useStockOverview({
    location_id: locationFilter,
    search: search || undefined,
    category_id: categoryFilter,
    brand_id: brandFilter,
    model_id: modelFilter,
  });

  // Group + filter + sort
  const grouped = useMemo(() => {
    let rows = rawRows;
    if (kindFilter) rows = rows.filter((r) => r.kind === kindFilter);

    const groups = groupRows(rows);

    return groups.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "designation": cmp = a.designation.localeCompare(b.designation); break;
        case "brand": cmp = a.brand.localeCompare(b.brand); break;
        case "model": cmp = a.model.localeCompare(b.model); break;
        case "color": cmp = a.color.localeCompare(b.color); break;
        case "quantity": cmp = a.totalQty - b.totalQty; break;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [rawRows, kindFilter, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else { setSortField(field); setSortAsc(true); }
  };

  const toggleExpand = (pid: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  };

  const totalQty = grouped.reduce((s, g) => s + g.totalQty, 0);
  const uniqueProducts = grouped.length;

  const SortHeader = ({ field, label }: { field: SortField; label: string }) => (
    <span
      className="flex items-center gap-1 cursor-pointer select-none"
      onClick={() => handleSort(field)}
    >
      {label} <ArrowUpDown size={11} className={sortField === field ? "text-primary" : "opacity-30"} />
    </span>
  );

  const stockColumns: ColumnDef<GroupedRow>[] = [
    {
      key: "image",
      header: "Image",
      className: "w-12",
      render: (g) => {
        const src = imgUrl(g.image);
        return (
          <div className="w-9 h-9 rounded-lg overflow-hidden bg-accent/40 flex items-center justify-center shrink-0">
            {src ? (
              <img src={src} alt={g.designation} className="w-full h-full object-cover" loading="lazy" />
            ) : g.kind === "serialized" ? (
              <Smartphone size={14} className="text-orange-400" />
            ) : (
              <ImageIcon size={14} className="text-muted-foreground/40" />
            )}
          </div>
        );
      },
    },
    {
      key: "designation",
      header: <SortHeader field="designation" label="Désignation" />,
      render: (g) => {
        const isOpen = expanded.has(g.product_id);
        const hasSerials = g.serials.length > 0;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">{g.designation}</span>
            {g.kind === "serialized" && (
              <span className="text-[10px] text-orange-400/80">
                {g.serials.length} unité{g.serials.length > 1 ? "s" : ""} sérialisée{g.serials.length > 1 ? "s" : ""}
              </span>
            )}
            {isOpen && hasSerials && (
              <div className="flex flex-wrap gap-1 mt-1.5" onClick={(e) => e.stopPropagation()}>
                {g.serials.map((s) => {
                  const stSn: Record<string, string> = {
                    in_stock: "text-emerald-400 bg-emerald-500/10",
                    sold: "text-sky-400 bg-sky-500/10",
                    returned: "text-amber-400 bg-amber-500/10",
                    defective: "text-red-400 bg-red-500/10",
                  };
                  return (
                    <span
                      key={s.sn}
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${stSn[s.status] ?? stSn.in_stock}`}
                      title={`${s.sn} — ${s.location ?? "?"}`}
                    >
                      {s.sn}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "brand",
      header: <SortHeader field="brand" label="Marque" />,
      render: (g) => <span className="text-sm text-muted-foreground">{g.brand || "—"}</span>,
    },
    {
      key: "model",
      header: <SortHeader field="model" label="Modèle" />,
      render: (g) => <span className="text-sm text-muted-foreground">{g.model || "—"}</span>,
    },
    {
      key: "color",
      header: <SortHeader field="color" label="Couleur" />,
      render: (g) => <span className="text-sm text-muted-foreground">{g.color || "—"}</span>,
    },
    {
      key: "location",
      header: "Emplacement",
      render: (g) => (
        <div className="flex flex-wrap gap-1">
          {g.locations.map((loc) => (
            <span
              key={loc.name}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-muted/50 text-muted-foreground"
            >
              <MapPin size={9} className="shrink-0 opacity-60" />
              {loc.name}
              <span className="font-semibold text-foreground tabular-nums">{loc.qty}</span>
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "quantity",
      header: <SortHeader field="quantity" label="Quantité" />,
      align: "center",
      render: (g) => <span className="text-sm font-bold tabular-nums text-foreground">{g.totalQty}</span>,
    },
    {
      key: "status",
      header: "Statut",
      align: "center",
      render: (g) => {
        const st = groupStatus(g);
        return (
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap"
            style={{ background: st.bg, color: st.fg }}
          >
            {st.label}
          </span>
        );
      },
    },
  ];

  // Cascade resets -------------------------------------------------
  const handleCategoryChange = (v: string) => {
    const val = v ? Number(v) : undefined;
    setCategoryFilter(val);
    setBrandFilter(undefined);
    setModelFilter(undefined);
  };
  const handleBrandChange = (v: string) => {
    const val = v ? Number(v) : undefined;
    setBrandFilter(val);
    setModelFilter(undefined);
  };

  const selectCls =
    "bg-transparent text-sm text-foreground outline-none cursor-pointer w-full truncate appearance-none";

  return (
    <>
      {/* ── Filter bar ─────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
        {/* 1 — Search / barcode */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Code‑barres / IMEI / nom…"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
          />
        </div>

        {/* 2 — Catégorie */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <select
            value={categoryFilter ?? ""}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className={selectCls}
          >
            <option value="">Toutes catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* 3 — Marque */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <select
            value={brandFilter ?? ""}
            onChange={(e) => handleBrandChange(e.target.value)}
            className={selectCls}
          >
            <option value="">Toutes marques</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        {/* 4 — Modèle */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <select
            value={modelFilter ?? ""}
            onChange={(e) => setModelFilter(e.target.value ? Number(e.target.value) : undefined)}
            className={selectCls}
          >
            <option value="">Tous modèles</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        {/* 5 — Emplacement */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <select
            value={locationFilter ?? ""}
            onChange={(e) => setLocationFilter(e.target.value ? Number(e.target.value) : undefined)}
            className={selectCls}
          >
            <option value="">Tous emplacements</option>
            {emplacements.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>

        {/* 6 — Type (standard / sérialisé) */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as "" | "standard" | "serialized")}
            className={selectCls}
          >
            <option value="">Tous types</option>
            <option value="standard">Standard</option>
            <option value="serialized">Sérialisé</option>
          </select>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Package size={13} />
          <span>{uniqueProducts} produit{uniqueProducts !== 1 ? "s" : ""}</span>
        </div>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          Qté totale:
          <span className="font-semibold text-foreground">{totalQty}</span>
        </div>
      </div>

      {/* Table */}
      <DataTable<GroupedRow>
        columns={stockColumns}
        data={grouped}
        rowKey={(g) => g.product_id}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={<Package size={24} />}
            label="Aucun article"
            sublabel="Les articles apparaîtront ici après les achats"
          />
        }
        pageSize={10}
        onRowClick={(g) => {
          const hasMultiLoc = g.locations.length > 1;
          const hasSerials = g.serials.length > 0;
          if (hasMultiLoc || hasSerials) toggleExpand(g.product_id);
        }}
        rowClassName={(g) => {
          const hasMultiLoc = g.locations.length > 1;
          const hasSerials = g.serials.length > 0;
          return hasMultiLoc || hasSerials ? "cursor-pointer" : "";
        }}
      />
    </>
  );
}
