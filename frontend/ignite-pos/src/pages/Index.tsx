import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, Bell, Sun, Moon, Loader2, X, ScanBarcode, Check, AlertCircle } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/hooks/use-auth";
import { FloatingSidebar } from "@/components/FloatingSidebar";
import { CommandPalette } from "@/components/CommandPalette";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { ProductCard, type CartItem } from "@/components/ProductCard";
import { SaleTicket } from "@/components/SaleTicket";
import { IMEIScanModal } from "@/components/IMEIScanModal";
import { KanbanSAV } from "@/components/KanbanSAV";
import { Dashboard } from "@/components/Dashboard";
import { CatalogPage } from "@/components/CatalogPage";
import { InventoryPage } from "@/components/InventoryPage";
import { AchatPage } from "@/components/AchatPage";
import { TreasuryPage } from "@/components/TreasuryPage";
import { ComptabilitePage } from "@/components/ComptabilitePage";
import { OpenRegisterScreen } from "@/components/OpenRegisterScreen";
import { SalesHistoryPage } from "@/components/SalesHistoryPage";
import { SettingsPage } from "@/components/SettingsPage";
import { ClientsPage } from "@/components/clients/ClientsPage";
import { TabBar, getPageMeta, type Tab } from "@/components/TabBar";
import { useSettings } from "@/hooks/use-settings";
import { useProducts, useBrands } from "@/hooks/use-catalog";
import type { Product } from "@/hooks/use-catalog";
import type { SerialUnit } from "@/hooks/use-inventory";
import type { CashSession } from "@/hooks/use-treasury";
import { apiFetch } from "@/lib/api";
import { toast } from "sonner";
import { beepSuccess, beepError, beepTick } from "@/lib/beep";
import { TrialBanner } from "@/components/TrialBanner";
import { useCanCreate } from "@/hooks/use-subscription";

function Clock12() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="text-xs font-mono text-muted-foreground tabular-nums">
      {time.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
    </span>
  );
}

const Index = () => {
  const [activePage, _setActivePage] = useState("pos");
  const [openTabs, setOpenTabs] = useState<Tab[]>([{ id: "pos", label: "Point de vente" }]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState<string>("");
  const [imeiModalProduct, setImeiModalProduct] = useState<Product | null>(null);
  const [scanFeedback, setScanFeedback] = useState<"idle" | "scanning" | "success" | "error">("idle");
  const searchRef = useRef<HTMLInputElement>(null);
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: settings } = useSettings();
  const purchaseWorkflow = settings?.purchase_workflow ?? "simplified";
  const tabsEnabled = settings?.tabs_enabled ?? false;

  // ── Cash session gate — POS is blocked until a session is open ──
  const [posSession, setPosSession] = useState<CashSession | null>(null);

  /**
   * Remember the last active sub-tab for grouped pages so that when
   * these pages are hidden (tab switched), their initialTab prop stays
   * stable and doesn't reset to the default.
   *
   * Updated SYNCHRONOUSLY during render (not in useEffect) so that
   * the correct value is available on the same render that mounts
   * or shows the child component.
   */
  const lastCatalogTab = useRef<string>("categories");
  const lastStockTab = useRef<string>("emplacements");
  const lastAchatTab = useRef<string>(purchaseWorkflow === "classic" ? "orders" : "purchases");
  const lastTreasuryTab = useRef<string>("overview");
  const lastComptaTab = useRef<string>("plan");

  // Synchronous ref update during render — must happen before JSX evaluates
  const currentPage = activePage.split("::")[0];
  if (currentPage.startsWith("catalog:")) {
    lastCatalogTab.current = currentPage.split(":")[1];
  } else if (currentPage.startsWith("stock:")) {
    lastStockTab.current = currentPage.split(":")[1];
  } else if (currentPage.startsWith("achats:")) {
    lastAchatTab.current = currentPage.split(":")[1];
  } else if (currentPage.startsWith("treasury:")) {
    lastTreasuryTab.current = currentPage.split(":")[1];
  } else if (currentPage.startsWith("compta:")) {
    lastComptaTab.current = currentPage.split(":")[1];
  }

  /**
   * Derive the "page group" used for keep-alive rendering.
   * e.g. "achats:invoices" → "achats", "catalog:brands" → "catalog", "pos::xyz" → "pos"
   */
  const getPageGroup = useCallback((pageId: string): string => {
    const base = pageId.split("::")[0]; // strip unique-tab suffix
    if (base.startsWith("achats")) return "achats";
    if (base.startsWith("catalog")) return "catalog";
    if (base.startsWith("stock")) return "stock";
    if (base.startsWith("treasury")) return "treasury";
    if (base.startsWith("compta")) return "compta";
    return base; // pos, dashboard, sav, historique, clients, settings
  }, []);

  /**
   * Track which page groups have been visited so we can keep them mounted.
   * Starts with "pos" since it's always the default.
   */
  const [mountedGroups, setMountedGroups] = useState<Set<string>>(new Set(["pos"]));

  /* ── Navigation wrapper (manages tabs automatically) ────── */
  const setActivePage = useCallback(
    (pageId: string) => {
      _setActivePage(pageId);
      if (tabsEnabled) {
        // Mark the page group as mounted so it stays alive
        const group = getPageGroup(pageId);
        setMountedGroups((prev) => {
          if (prev.has(group)) return prev;
          return new Set(prev).add(group);
        });

        setOpenTabs((prev) => {
          if (prev.some((t) => t.id === pageId)) return prev;
          const meta = getPageMeta(pageId);
          return [...prev, { id: pageId, label: meta.label }];
        });
      }
    },
    [tabsEnabled, getPageGroup],
  );

  const closeTab = useCallback(
    (tabId: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((t) => t.id !== tabId);
        if (next.length === 0) {
          // Always keep at least POS open
          _setActivePage("pos");
          setMountedGroups(new Set(["pos"]));
          return [{ id: "pos", label: "Point de vente" }];
        }
        // If we closed the active tab, switch to the last remaining tab
        if (tabId === activePage) {
          _setActivePage(next[next.length - 1].id);
        }
        // If no remaining tab belongs to this page group, unmount it
        const closedGroup = getPageGroup(tabId);
        const groupStillOpen = next.some((t) => getPageGroup(t.id) === closedGroup);
        if (!groupStillOpen) {
          setMountedGroups((prev) => {
            const ns = new Set(prev);
            ns.delete(closedGroup);
            return ns;
          });
        }
        return next;
      });
    },
    [activePage, getPageGroup],
  );

  // Fetch real data
  const { data: products = [], isLoading: productsLoading } = useProducts({ search: search || undefined });
  const { data: brands = [] } = useBrands();

  // Global keyboard shortcuts
  const handleGlobalKey = useCallback((e: KeyboardEvent) => {
    // Ctrl+K → Command palette
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      setCommandOpen(true);
    }
    // F1 → POS
    if (e.key === "F1") { e.preventDefault(); setActivePage("pos"); }
    if (e.key === "F2") { e.preventDefault(); setActivePage("catalog:categories"); }
    if (e.key === "F5") { e.preventDefault(); setActivePage("stock:emplacements"); }
    if (e.key === "F6") { e.preventDefault(); setActivePage("achats:purchases"); }
    if (e.key === "F7") { e.preventDefault(); setActivePage("treasury:overview"); }
    if (e.key === "F8") { e.preventDefault(); setActivePage("compta:plan"); }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, [handleGlobalKey]);

  // Navigate to a specific page if passed via router state (e.g. from workspace settings)
  useEffect(() => {
    const target = (location.state as any)?.page;
    if (target && typeof target === "string") {
      setActivePage(target);
      // Clear state so it doesn't re-trigger on re-renders
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]);

  // ── Cart logic ────────────────────────────────────────────────
  const addToCart = (product: Product) => {
    // Serialized products open the IMEI modal instead of direct add
    if (product.is_serialized) {
      setImeiModalProduct(product);
      return;
    }
    beepTick();
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id && !i.serialUnitId);
      if (existing) {
        if (existing.qty >= product.stock_qty) return prev;
        return prev.map((i) =>
          i.product.id === product.id && !i.serialUnitId ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const addSerializedToCart = (product: Product, unit: SerialUnit) => {
    beepSuccess();
    setCart((prev) => [...prev, {
      product,
      qty: 1,
      serialUnitId: unit.id,
      serialNumber: unit.serial_number,
    }]);
    setImeiModalProduct(null);
  };

  const updateCartQty = (productId: number, newQty: number) => {
    setCart((prev) => {
      if (newQty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => {
        if (i.product.id !== productId) return i;
        const capped = Math.min(newQty, i.product.stock_qty);
        return { ...i, qty: capped };
      });
    });
  };

  /** Remove a cart line by its unique key (productId or productId+serialUnitId) */
  const removeFromCart = (productId: number, serialUnitId?: number) => {
    setCart((prev) =>
      prev.filter((i) => {
        if (serialUnitId) return !(i.product.id === productId && i.serialUnitId === serialUnitId);
        return i.product.id !== productId;
      })
    );
  };

  const clearCart = () => setCart([]);

  // Build a map of product id → total qty currently in cart
  const cartQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.product.id, (map.get(item.product.id) ?? 0) + item.qty);
    }
    return map;
  }, [cart]);

  // Set of serial unit IDs already in cart (for IMEI modal exclusion)
  const cartSerialIds = useMemo(
    () => new Set(cart.filter((i) => i.serialUnitId).map((i) => i.serialUnitId!)),
    [cart]
  );

  // ── IMEI scan from search bar ───────────────────────────────
  const handleSearchKeyDown = useCallback(
    async (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter") return;
      const raw = search.trim();
      if (!raw) return;

      // Heuristic: treat as IMEI/serial if mostly digits and >= 8 chars
      const isImeiLike = /^\d{8,}$/.test(raw) || (raw.length >= 8 && /\d/.test(raw));
      if (!isImeiLike) return; // let it just be a normal product search

      e.preventDefault();
      setScanFeedback("scanning");

      try {
        const units = await apiFetch<SerialUnit[]>(
          `/inventory/serial-units?search=${encodeURIComponent(raw)}&status=in_stock`
        );

        // Find exact match first, fallback to first result
        const exact = units.find(
          (u) => u.serial_number.toLowerCase() === raw.toLowerCase()
        );
        const unit = exact ?? units[0];

        if (!unit) {
          beepError();
          setScanFeedback("error");
          toast.error("IMEI introuvable", {
            description: `Aucune unité en stock avec le numéro "${raw}"`,
            duration: 1000,
          });
          setTimeout(() => setScanFeedback("idle"), 2000);
          return;
        }

        // Check if already in cart
        if (cartSerialIds.has(unit.id)) {
          beepError();
          setScanFeedback("error");
          toast.error("Déjà dans le panier", {
            description: `IMEI ${unit.serial_number} est déjà ajouté`,
            duration: 1000,
          });
          setTimeout(() => setScanFeedback("idle"), 2000);
          return;
        }

        // Find the matching product from loaded products, or fetch it
        let matchedProduct = products.find((p) => p.id === unit.product_id);
        if (!matchedProduct) {
          // Product might not be in current filtered list — fetch all to find it
          try {
            const allProducts = await apiFetch<Product[]>("/catalog/products");
            matchedProduct = allProducts.find((p) => p.id === unit.product_id);
          } catch {
            // ignore
          }
        }

        if (!matchedProduct) {
          beepError();
          setScanFeedback("error");
          toast.error("Produit introuvable", {
            description: "Le produit lié à cet IMEI n'a pas été trouvé",
            duration: 1000,
          });
          setTimeout(() => setScanFeedback("idle"), 2000);
          return;
        }

        // Add to cart
        setCart((prev) => [
          ...prev,
          {
            product: matchedProduct!,
            qty: 1,
            serialUnitId: unit.id,
            serialNumber: unit.serial_number,
          },
        ]);

        beepSuccess();
        setScanFeedback("success");
        toast.success("IMEI ajouté au panier", {
          description: `${matchedProduct.name} — ${unit.serial_number}`,
          duration: 1000,
        });
        setSearch("");
        setTimeout(() => {
          setScanFeedback("idle");
          searchRef.current?.focus();
        }, 1500);
      } catch {
        beepError();
        setScanFeedback("error");
        toast.error("Erreur de scan", {
          description: "Impossible de rechercher cet IMEI",
          duration: 1000,
        });
        setTimeout(() => setScanFeedback("idle"), 2000);
      }
    },
    [search, products, cartSerialIds]
  );

  // Filter products by selected brand (search is handled server-side)
  const filteredProducts = selectedBrand
    ? products.filter((p) => p.product_model?.brand?.name === selectedBrand)
    : products;

  return (
    <div
      className="flex flex-col h-screen overflow-hidden"
      style={{ background: "hsl(var(--background))" }}
    >
      {/* Trial Banner */}
      <TrialBanner />

      {/* Command Palette */}
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} onNavigate={setActivePage} />

      {/* IMEI Scan Modal */}
      {imeiModalProduct && (
        <IMEIScanModal
          product={imeiModalProduct}
          excludeIds={cartSerialIds}
          onSelect={(unit) => addSerializedToCart(imeiModalProduct, unit)}
          onClose={() => setImeiModalProduct(null)}
        />
      )}

      {/* Layout */}
      <SidebarProvider className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <FloatingSidebar active={activePage} onNavigate={setActivePage} purchaseWorkflow={purchaseWorkflow} />

        {/* Main content */}
        <SidebarInset className="flex-1 flex flex-col min-w-0 bg-transparent overflow-hidden">
          {(() => {
            // Because we might have "pos::abc12", we strip the unique ID part for rendering the actual page
            const basePage = activePage.split("::")[0];

            return (
              <>
                {/* Top bar */}
                <header className="h-14 border-b border-border bg-card/80 backdrop-blur-sm px-5 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-4">
                    <SidebarTrigger />
                    <h1 className="text-sm font-semibold text-foreground tracking-tight">
                      {basePage === "pos" && "Point de vente"}
                      {basePage === "historique" && "Historique des ventes"}
                      {basePage.startsWith("catalog") && "Catalogue"}
                      {basePage.startsWith("stock") && "Stock & Inventaire"}
                      {basePage.startsWith("achats") && "Achats"}
                      {basePage.startsWith("treasury") && "Trésorerie"}
                      {basePage === "dashboard" && "Tableau de bord"}
                      {basePage === "sav" && "SAV / Réparations"}
                      {basePage === "clients" && "Clients"}
                      {basePage === "settings" && "Paramètres"}
                    </h1>
                    <div className="h-4 w-px bg-border hidden sm:block" />
                    <div className="hidden sm:flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-success" />
                      <span className="text-xs text-muted-foreground">En ligne</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Clock12 />

                    <div className="h-4 w-px bg-border mx-1" />

                    {/* Search / Command */}
                    <button
                      onClick={() => setCommandOpen(true)}
                      className="hidden sm:flex items-center gap-2 w-56 px-3 py-1.5 rounded-lg bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground text-xs transition-all border border-border/50 hover:border-border"
                    >
                      <Search size={13} className="shrink-0" />
                      <span className="flex-1 text-left truncate">Rechercher…</span>
                      <span className="text-[10px] font-mono text-muted-foreground/50 border border-border/40 rounded px-1.5 py-0.5 shrink-0">⌘K</span>
                    </button>

                    <button className="relative w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                      <Bell size={15} />
                      <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-destructive" />
                    </button>

                    {/* Theme toggle */}
                    <button
                      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                      className="w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      title={theme === "dark" ? "Mode clair" : "Mode sombre"}
                    >
                      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                    </button>

                    <div className="h-4 w-px bg-border mx-1 hidden sm:block" />

                    <div className="hidden sm:flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-semibold text-primary">
                        {user?.username?.charAt(0).toUpperCase() ?? "?"}
                      </div>
                      <div>
                        <div className="text-xs font-medium text-foreground leading-tight">{user?.username ?? "—"}</div>
                        <div className="text-[11px] text-muted-foreground leading-tight">{user?.role ?? "—"}</div>
                      </div>
                      {user?.role === "cashier" ? (
                        <button
                          onClick={() => { logout(); navigate("/login", { replace: true }); }}
                          className="ml-1 w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors"
                          title="Déconnexion"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate("/workspace")}
                          className="ml-1 w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                          title="Retour au Hub"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                </header>

                {/* Tab bar (when enabled) */}
                {tabsEnabled && (
                  <TabBar
                    tabs={openTabs}
                    activeTab={activePage}
                    onSelect={(id) => setActivePage(id)}
                    onTabNew={(pageId) => {
                      // Check if a tab for this page already exists
                      const existingTab = openTabs.find(t => t.id.startsWith(pageId));
                      if (existingTab) {
                        setActivePage(existingTab.id);
                        return;
                      }

                      // Determine a unique ID for this new tab session
                      const uniqueId = `${pageId}::${Math.random().toString(36).substring(2, 7)}`;
                      const meta = getPageMeta(pageId);
                      setOpenTabs((prev) => [...prev, { id: uniqueId, label: meta.label }]);
                      setActivePage(uniqueId);
                    }}
                    onClose={closeTab}
                    purchaseWorkflow={purchaseWorkflow}
                  />
                )}

                {/* Page content */}
                <div className="flex-1 overflow-hidden p-4">
                  {/* ── Keep-alive rendering: when tabs are enabled, we keep visited
                       pages mounted (hidden) so their internal state is preserved
                       across tab switches. When tabs are disabled, use normal
                       conditional rendering. ── */}

                  {(tabsEnabled ? mountedGroups.has("pos") : basePage === "pos") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "pos" ? "hidden" : ""}`}>
                      {posSession ? (
                      <div className="flex gap-4 h-full">
                        {/* Left panel — Products */}
                        <div className="flex-[3] flex flex-col gap-3 min-w-0 bg-card border border-border rounded-lg p-4">
                          {/* Search / IMEI Scanner */}
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex items-center gap-2 flex-1 px-3 py-2 rounded-md border transition-colors ${scanFeedback === "success"
                                ? "bg-success/5 border-success/30"
                                : scanFeedback === "error"
                                  ? "bg-destructive/5 border-destructive/30"
                                  : scanFeedback === "scanning"
                                    ? "bg-info/5 border-info/30"
                                    : "bg-muted/40 border-border"
                                }`}
                            >
                              {scanFeedback === "success" ? (
                                <Check size={14} className="text-success shrink-0 animate-in zoom-in" />
                              ) : scanFeedback === "error" ? (
                                <AlertCircle size={14} className="text-destructive shrink-0 animate-in zoom-in" />
                              ) : scanFeedback === "scanning" ? (
                                <Loader2 size={14} className="text-info shrink-0 animate-spin" />
                              ) : (
                                <Search size={14} className="text-muted-foreground shrink-0" />
                              )}
                              <input
                                ref={searchRef}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Rechercher produit ou scanner IMEI…"
                                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                              />
                              {search && (
                                <button onClick={() => setSearch("")} className="text-muted-foreground hover:text-foreground transition-colors">
                                  <X size={12} />
                                </button>
                              )}
                              <div className="flex items-center gap-1 pl-1 border-l border-border">
                                <ScanBarcode size={13} className="text-muted-foreground" />
                                <span className="text-[10px] text-muted-foreground hidden sm:inline">Enter</span>
                              </div>
                            </div>
                          </div>

                          {/* Brand pills */}
                          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin pb-0.5">
                            {[{ id: 0, name: "Tous" }, ...brands].map((brand) => (
                              <button
                                key={brand.id}
                                onClick={() => setSelectedBrand(brand.name === "Tous" ? "" : brand.name)}
                                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${(brand.name === "Tous" && !selectedBrand) || selectedBrand === brand.name
                                  ? "bg-primary text-primary-foreground"
                                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                  }`}
                              >
                                {brand.name}
                              </button>
                            ))}
                          </div>

                          {/* Divider */}
                          <div className="h-px bg-border" />

                          {/* Grid */}
                          <div className="flex-1 overflow-y-auto scrollbar-thin">
                            {productsLoading ? (
                              <div className="flex items-center justify-center h-full">
                                <Loader2 size={20} className="animate-spin text-muted-foreground" />
                              </div>
                            ) : filteredProducts.length === 0 ? (
                              <div className="flex flex-col items-center justify-center h-full text-center">
                                <p className="text-sm text-muted-foreground">Aucun produit trouvé</p>
                                <p className="text-xs text-muted-foreground mt-1">Modifiez votre recherche ou vos filtres</p>
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pb-1">
                                {filteredProducts.map((product, i) => (
                                  <div
                                    key={product.id}
                                    style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                                  >
                                    <ProductCard product={product} cartQty={cartQtyMap.get(product.id) ?? 0} onAddToCart={addToCart} />
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right panel — Ticket */}
                        <div className="flex-[1.2] min-w-[300px] max-w-[380px] shrink-0">
                          <SaleTicket items={cart} onRemove={removeFromCart} onUpdateQty={updateCartQty} onSaleComplete={clearCart} />
                        </div>
                      </div>
                      ) : (
                        <OpenRegisterScreen onSessionReady={setPosSession} />
                      )}
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("dashboard") : basePage === "dashboard") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "dashboard" ? "hidden" : ""}`}>
                      <div className="h-full overflow-y-auto scrollbar-thin pr-1">
                        <Dashboard hideTitle={tabsEnabled} />
                      </div>
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("sav") : basePage === "sav") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "sav" ? "hidden" : ""}`}>
                      <KanbanSAV />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("catalog") : basePage.startsWith("catalog")) && (
                    <div className={`h-full ${tabsEnabled && !basePage.startsWith("catalog") ? "hidden" : ""}`}>
                      <CatalogPage
                        initialTab={
                          lastCatalogTab.current as "categories" | "brands" | "models" | "products"
                        }
                      />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("stock") : basePage.startsWith("stock")) && (
                    <div className={`h-full ${tabsEnabled && !basePage.startsWith("stock") ? "hidden" : ""}`}>
                      <InventoryPage
                        initialTab={
                          lastStockTab.current as "emplacements" | "overview" | "transfers" | "movements"
                        }
                      />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("achats") : basePage.startsWith("achats")) && (
                    <div className={`h-full ${tabsEnabled && !basePage.startsWith("achats") ? "hidden" : ""}`}>
                      <AchatPage
                        purchaseWorkflow={purchaseWorkflow}
                        initialTab={lastAchatTab.current as any}
                      />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("treasury") : basePage.startsWith("treasury")) && (
                    <div className={`h-full ${tabsEnabled && !basePage.startsWith("treasury") ? "hidden" : ""}`}>
                      <TreasuryPage
                        initialTab={lastTreasuryTab.current}
                      />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("compta") : basePage.startsWith("compta")) && (
                    <div className={`h-full ${tabsEnabled && !basePage.startsWith("compta") ? "hidden" : ""}`}>
                      <ComptabilitePage
                        initialTab={lastComptaTab.current}
                      />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("historique") : basePage === "historique") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "historique" ? "hidden" : ""}`}>
                      <SalesHistoryPage hideTitle={tabsEnabled} />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("clients") : basePage === "clients") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "clients" ? "hidden" : ""}`}>
                      <ClientsPage hideTitle={tabsEnabled} />
                    </div>
                  )}

                  {(tabsEnabled ? mountedGroups.has("settings") : basePage === "settings") && (
                    <div className={`h-full ${tabsEnabled && basePage !== "settings" ? "hidden" : ""}`}>
                      <SettingsPage hideTitle={tabsEnabled} />
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};

export default Index;
