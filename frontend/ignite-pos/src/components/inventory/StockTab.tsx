import { useState } from "react";
import {
  Loader2, Search, Package, MapPin, Filter, ArrowUpDown,
} from "lucide-react";
import {
  useStock,
  useEmplacements,
  type StockEntry,
} from "@/hooks/use-inventory";
import { EmptyState } from "@/components/catalog/CategoriesTab";

// ---------------------------------------------------------------------------
// Stock Tab — Shows quantity-based stock per product × location
// ---------------------------------------------------------------------------
export function StockTab() {
  const [locationFilter, setLocationFilter] = useState<number | undefined>();
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<"product" | "location" | "qty">("product");
  const [sortAsc, setSortAsc] = useState(true);

  const { data: emplacements = [] } = useEmplacements();
  const { data: stockEntries = [], isLoading } = useStock({
    location_id: locationFilter,
  });

  // Client-side search + sort
  const filtered = stockEntries
    .filter((s) =>
      s.product_name.toLowerCase().includes(search.toLowerCase()) ||
      s.location_name.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => {
      let cmp = 0;
      if (sortField === "product") cmp = a.product_name.localeCompare(b.product_name);
      else if (sortField === "location") cmp = a.location_name.localeCompare(b.location_name);
      else cmp = a.quantity - b.quantity;
      return sortAsc ? cmp : -cmp;
    });

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else { setSortField(field); setSortAsc(true); }
  };

  const totalQty = filtered.reduce((sum, s) => sum + s.quantity, 0);

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher produit ou emplacement..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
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

      {/* Summary bar */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Package size={13} />
          <span>{filtered.length} entrée{filtered.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Total:</span>
          <span className="font-semibold text-foreground">{totalQty} unités</span>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Package size={24} />}
          label="Aucun stock"
          sublabel="Les entrées de stock apparaîtront ici après les achats"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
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
                  className="pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider text-right cursor-pointer select-none"
                  onClick={() => handleSort("qty")}
                >
                  <span className="flex items-center gap-1 justify-end">
                    Quantité
                    <ArrowUpDown size={11} className={sortField === "qty" ? "text-primary" : "opacity-30"} />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry, i) => (
                <tr
                  key={entry.id}
                  className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                  style={{ animation: `slide-up 0.3s ease-out ${i * 0.02}s both` }}
                >
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: "hsl(var(--primary) / 0.1)" }}
                      >
                        <Package size={14} className="text-primary" />
                      </div>
                      <span className="font-medium text-foreground">{entry.product_name}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <MapPin size={12} className="text-muted-foreground" />
                      <span className="text-muted-foreground">{entry.location_name}</span>
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    <StockBadge qty={entry.quantity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Quantity badge with color-coded thresholds
// ---------------------------------------------------------------------------
function StockBadge({ qty }: { qty: number }) {
  let bg: string;
  let fg: string;
  if (qty <= 0) {
    bg = "hsl(var(--destructive) / 0.1)";
    fg = "hsl(var(--destructive))";
  } else if (qty <= 5) {
    bg = "hsl(var(--orange) / 0.1)";
    fg = "hsl(var(--orange))";
  } else {
    bg = "hsl(var(--success) / 0.1)";
    fg = "hsl(var(--success))";
  }
  return (
    <span
      className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums"
      style={{ background: bg, color: fg }}
    >
      {qty}
    </span>
  );
}
