/**
 * CommandPalette — Global search bar (⌘K).
 *
 * • Searches products, customers & suppliers from the API (debounced).
 * • Quick-navigation actions to any page.
 * • Keyboard-navigable (↑↓ to move, Enter to select, Escape to close).
 */
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Search,
  X,
  ShoppingCart,
  Smartphone,
  BarChart3,
  Wrench,
  Package,
  Users,
  Settings,
  ChevronRight,
  Zap,
  History,
  Layers,
  Truck,
  Loader2,
  Hash,
  User,
  Building2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Product } from "@/hooks/use-catalog";
import type { Customer } from "@/hooks/use-sales";

/* ── Types ────────────────────────────────────────────────── */
interface Supplier {
  id: number;
  name: string;
  phone: string;
  email: string;
}

interface SearchResult {
  id: string;
  type: "product" | "customer" | "supplier" | "action";
  label: string;
  sublabel?: string;
  shortcut?: string;
  icon: React.ReactNode;
  onSelect?: () => void;
}

/* ── Quick-navigation actions ─────────────────────────────── */
function buildActions(onNavigate: (page: string) => void): SearchResult[] {
  return [
    { id: "a:pos", type: "action", label: "Point de vente", sublabel: "Ouvrir le POS", shortcut: "F1", icon: <ShoppingCart size={16} />, onSelect: () => onNavigate("pos") },
    { id: "a:hist", type: "action", label: "Historique des ventes", sublabel: "Voir les ventes passées", icon: <History size={16} />, onSelect: () => onNavigate("historique") },
    { id: "a:catalog", type: "action", label: "Catalogue", sublabel: "Gérer catégories, marques, produits", shortcut: "F2", icon: <Layers size={16} />, onSelect: () => onNavigate("catalog:categories") },
    { id: "a:stock", type: "action", label: "Stock & Inventaire", sublabel: "Emplacements, mouvements", shortcut: "F5", icon: <Package size={16} />, onSelect: () => onNavigate("stock:emplacements") },
    { id: "a:achat", type: "action", label: "Achats", sublabel: "Bons d'achat, fournisseurs", shortcut: "F6", icon: <Truck size={16} />, onSelect: () => onNavigate("achats:purchases") },
    { id: "a:dash", type: "action", label: "Tableau de bord", sublabel: "Vue d'ensemble de l'activité", icon: <BarChart3 size={16} />, onSelect: () => onNavigate("dashboard") },
    { id: "a:sav", type: "action", label: "SAV / Réparations", sublabel: "Suivi des réparations", icon: <Wrench size={16} />, onSelect: () => onNavigate("sav") },
    { id: "a:clients", type: "action", label: "Clients", sublabel: "Gérer les clients", icon: <Users size={16} />, onSelect: () => onNavigate("clients") },
    { id: "a:settings", type: "action", label: "Paramètres", sublabel: "Configuration de la boutique", icon: <Settings size={16} />, onSelect: () => onNavigate("settings") },
  ];
}

/* ── Helpers ───────────────────────────────────────────────── */
function formatPrice(p: string | number) {
  return `${Number(p).toLocaleString("fr-TN")} DT`;
}

const TYPE_LABELS: Record<string, string> = {
  product: "Produit",
  customer: "Client",
  supplier: "Fournisseur",
  action: "Navigation",
};
const TYPE_COLORS: Record<string, string> = {
  product: "text-primary",
  customer: "text-warning",
  supplier: "text-success",
  action: "text-muted-foreground",
};

/* ── Debounce hook ────────────────────────────────────────── */
function useDebouncedValue<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/* ── Props ────────────────────────────────────────────────── */
interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (page: string) => void;
}

/* ── Component ────────────────────────────────────────────── */
export function CommandPalette({ isOpen, onClose, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [apiResults, setApiResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebouncedValue(query.trim(), 250);

  const nav = useCallback((page: string) => {
    onNavigate?.(page);
    onClose();
  }, [onNavigate, onClose]);

  const actions = useMemo(() => buildActions(nav), [nav]);

  /* ── API search ─────────────────────────────────────────── */
  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setApiResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const qs = encodeURIComponent(debouncedQuery);

    Promise.allSettled([
      apiFetch<Product[]>(`/catalog/products?search=${qs}`),
      apiFetch<Customer[]>(`/sales/customers?search=${qs}`),
      apiFetch<Supplier[]>(`/achat/suppliers?search=${qs}`),
    ]).then(([prodR, custR, supR]) => {
      if (cancelled) return;

      const results: SearchResult[] = [];

      // Products (max 5)
      if (prodR.status === "fulfilled") {
        for (const p of prodR.value.slice(0, 5)) {
          const sub = [
            p.product_model?.brand?.name,
            p.product_model?.name,
            p.color,
            p.storage,
            formatPrice(p.price),
          ]
            .filter(Boolean)
            .join(" · ");
          results.push({
            id: `p:${p.id}`,
            type: "product",
            label: p.name,
            sublabel: sub || formatPrice(p.price),
            icon: <Smartphone size={16} />,
          });
        }
      }

      // Customers (max 4)
      if (custR.status === "fulfilled") {
        for (const c of custR.value.slice(0, 4)) {
          const sub = [c.phone || c.mobile, c.customer_type].filter(Boolean).join(" · ");
          results.push({
            id: `c:${c.id}`,
            type: "customer",
            label: c.name,
            sublabel: sub,
            icon: <User size={16} />,
            onSelect: () => nav("clients"),
          });
        }
      }

      // Suppliers (max 3)
      if (supR.status === "fulfilled") {
        for (const s of supR.value.slice(0, 3)) {
          const sub = [s.phone, s.email].filter(Boolean).join(" · ");
          results.push({
            id: `s:${s.id}`,
            type: "supplier",
            label: s.name,
            sublabel: sub,
            icon: <Building2 size={16} />,
            onSelect: () => nav("achats:suppliers"),
          });
        }
      }

      setApiResults(results);
      setLoading(false);
    });

    return () => { cancelled = true; };
  }, [debouncedQuery, nav]);

  /* ── Build final results list ───────────────────────────── */
  const filteredActions = query
    ? actions.filter(
        (a) =>
          a.label.toLowerCase().includes(query.toLowerCase()) ||
          a.sublabel?.toLowerCase().includes(query.toLowerCase()),
      )
    : actions;

  const allResults = query.length >= 2 ? [...apiResults, ...filteredActions] : filteredActions;

  /* ── Keyboard nav ───────────────────────────────────────── */
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, allResults.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = allResults[selected];
        if (item?.onSelect) {
          item.onSelect();
        }
      } else if (e.key === "Escape") {
        onClose();
      }
    },
    [isOpen, allResults, selected, onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  // Scroll selected into view
  useEffect(() => {
    const el = listRef.current?.children[selected] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  // Reset on open/close
  useEffect(() => {
    setQuery("");
    setSelected(0);
    setApiResults([]);
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [isOpen]);

  // Reset selection when results change
  useEffect(() => {
    setSelected(0);
  }, [allResults.length]);

  if (!isOpen) return null;

  /* ── Group results by type for section headers ──────────── */
  const grouped: { type: string; items: SearchResult[] }[] = [];
  for (const r of allResults) {
    const last = grouped[grouped.length - 1];
    if (last && last.type === r.type) {
      last.items.push(r);
    } else {
      grouped.push({ type: r.type, items: [r] });
    }
  }

  // Flat index for keyboard nav
  let flatIdx = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]"
      onClick={onClose}
      style={{ background: "hsl(var(--overlay-bg))", backdropFilter: "blur(6px)" }}
    >
      <div
        className="w-full max-w-[560px] bg-card/35 border border-border rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "fade-in-scale 0.15s ease-out" }}
      >
        {/* ── Search input ──────────────────────────────── */}
        <div className="flex items-center gap-3 px-4 h-12 border-b border-border">
          {loading ? (
            <Loader2 size={17} className="text-primary shrink-0 animate-spin" />
          ) : (
            <Search size={17} className="text-muted-foreground shrink-0" />
          )}
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher produits, clients, fournisseurs…"
            className="flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X size={13} />
            </button>
          )}
          <span className="text-[10px] text-muted-foreground/60 font-mono border border-border/60 rounded px-1.5 py-0.5">
            ESC
          </span>
        </div>

        {/* ── Results ───────────────────────────────────── */}
        <div ref={listRef} className="max-h-[360px] overflow-y-auto py-1">
          {allResults.length === 0 && query.length >= 2 && !loading ? (
            <div className="px-4 py-10 text-center">
              <Hash size={28} className="mx-auto mb-2 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">
                Aucun résultat pour "<span className="text-foreground font-medium">{query}</span>"
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Essayez un autre terme ou vérifiez l'orthographe
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.type}>
                {/* Section header */}
                {query.length >= 2 && (
                  <div className="px-4 pt-2.5 pb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50">
                      {TYPE_LABELS[group.type] ?? group.type}
                    </span>
                  </div>
                )}

                {group.items.map((item) => {
                  const idx = flatIdx++;
                  const isSelected = idx === selected;

                  return (
                    <button
                      key={item.id}
                      className={`
                        w-full flex items-center gap-3 px-4 py-2 text-left transition-colors
                        ${isSelected ? "bg-primary/8 dark:bg-primary/10" : "hover:bg-muted/40"}
                      `}
                      onMouseEnter={() => setSelected(idx)}
                      onClick={() => {
                        item.onSelect?.();
                        if (!item.onSelect) onClose();
                      }}
                    >
                      {/* Icon */}
                      <span
                        className={`
                          shrink-0 w-8 h-8 rounded-lg flex items-center justify-center
                          ${
                            isSelected
                              ? "bg-primary/15 text-primary"
                              : "bg-muted/60 " + TYPE_COLORS[item.type]
                          }
                        `}
                      >
                        {item.icon}
                      </span>

                      {/* Text */}
                      <div className="flex-1 min-w-0">
                        <div className={`text-[13px] font-medium truncate ${isSelected ? "text-foreground" : "text-foreground/90"}`}>
                          {item.label}
                        </div>
                        {item.sublabel && (
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {item.sublabel}
                          </div>
                        )}
                      </div>

                      {/* Right side */}
                      <div className="flex items-center gap-2 shrink-0">
                        {item.shortcut && (
                          <span className="text-[10px] text-muted-foreground/50 font-mono border border-border/40 rounded px-1.5 py-0.5">
                            {item.shortcut}
                          </span>
                        )}
                        {isSelected && (
                          <ChevronRight size={13} className="text-primary/60" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}

          {/* Loading skeleton */}
          {loading && apiResults.length === 0 && (
            <div className="px-4 py-3 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-lg bg-muted/60" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-muted/60 rounded w-1/3" />
                    <div className="h-2.5 bg-muted/40 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Footer ────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-border/60 text-[11px] text-muted-foreground/50">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="font-mono border border-border/40 rounded px-1 py-px text-[9px]">↑↓</span>
              naviguer
            </span>
            <span className="flex items-center gap-1">
              <span className="font-mono border border-border/40 rounded px-1 py-px text-[9px]">↵</span>
              sélectionner
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Zap size={10} className="text-primary/60" />
            <span>Mahal Tn</span>
          </div>
        </div>
      </div>
    </div>
  );
}
