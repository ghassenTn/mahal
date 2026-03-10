import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "next-themes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LogOut,
  Sun,
  Moon,
  Bell,
  Users,
  Settings,
  ShoppingCart,
  Rocket,
  CreditCard,
  Menu,
  Activity,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { useState } from "react";
import { StoreSwitcher, type ShopEntry } from "@/components/StoreSwitcher";
import { CreateShopDrawer } from "@/components/CreateShopDrawer";
import { apiListShops, apiSwitchShop, MEDIA_BASE, type ShopInfo } from "@/lib/api";
import { useSettings } from "@/hooks/use-settings";
import { TrialBanner } from "@/components/TrialBanner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function WorkspaceLayout() {
  const { user, logout, replaceTokensAndRefresh } = useAuth();
  const { data: settings } = useSettings();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  const location = useLocation();

  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    queryClient.clear();
    logout();
    navigate("/login", { replace: true });
  };

  const { data: shops = [] } = useQuery<ShopInfo[]>({
    queryKey: ["user-shops", user?.id],
    queryFn: apiListShops,
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  const shopEntries: ShopEntry[] = shops.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    code: s.code,
    role: s.role,
  }));

  const handleSwitchShop = async (shop: ShopEntry) => {
    if (shop.id === user?.shop_id) return;
    setSwitchingTo(shop.id);
    try {
      const result = await apiSwitchShop(shop.id);
      await replaceTokensAndRefresh(result.access, result.refresh);
      queryClient.invalidateQueries();
    } catch (err) {
      console.error("Failed to switch shop:", err);
    } finally {
      setSwitchingTo(null);
    }
  };

  const handleShopCreated = async (result: { access: string; refresh: string; shop: ShopInfo }) => {
    await replaceTokensAndRefresh(result.access, result.refresh);
    queryClient.invalidateQueries();
  };

  const navLinks = [
    { name: "Vue d'ensemble", path: "/workspace", icon: Activity },
    { name: "Équipe", path: "/workspace/users", icon: Users },
    { name: "Facturation", path: "/workspace/billing", icon: CreditCard },
    { name: "Paramètres", path: "/workspace/settings", icon: Settings },
  ];

  const currentPageParams = navLinks.find((link) =>
    link.path === "/workspace"
      ? location.pathname === "/workspace"
      : location.pathname.includes(link.path)
  );

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-muted/20 text-foreground font-sans tracking-tight">
      <TrialBanner />

      <div className="flex flex-1 overflow-hidden relative">
        {/* ── Sidebar (Desktop) ── */}
        <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-border bg-background overflow-y-auto z-20">

          <div className="h-14 flex items-center px-6 border-b border-border/50 sticky top-0 bg-background/95 backdrop-blur-sm z-10 shrink-0">
            <div className="flex items-center gap-2">
              <BrandLogo className="w-5 h-5 text-foreground" />
              <span className="font-bold text-[15px] tracking-tight text-foreground">Ignite POS</span>
            </div>
          </div>



          <div className="px-3 py-2 flex-1">
            <nav className="space-y-1">
              {navLinks.map((link) => {
                const isActive = link.path === "/workspace"
                  ? location.pathname === "/workspace"
                  : location.pathname.includes(link.path) && link.path !== "/workspace";
                const Icon = link.icon;
                return (
                  <button
                    key={link.name}
                    onClick={() => navigate(link.path)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-[13px] font-medium ${isActive
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      }`}
                  >
                    <Icon size={16} className={isActive ? "text-foreground" : "text-muted-foreground"} />
                    {link.name}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-border shrink-0">
            <div className="flex items-center gap-3 mb-4 px-2">
              <div className="w-8 h-8 rounded-md bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
                {settings?.icon ? (
                  <img src={`${MEDIA_BASE}${settings.icon}`} alt={user?.shop_name ?? "Shop"} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-semibold text-muted-foreground">
                    {user?.shop_name?.charAt(0).toUpperCase() ?? "S"}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="truncate text-[13px] font-semibold text-foreground">
                  {user?.shop_name || "Boutique"}
                </div>
                <div className="truncate text-[11px] text-muted-foreground font-medium">
                  {user?.role === "owner" ? "Propriétaire" : "Membre"}
                </div>
              </div>
            </div>
            <StoreSwitcher
              currentShopId={user?.shop_id ?? null}
              currentShopName={user?.shop_name ?? null}
              shops={shopEntries}
              onSwitch={handleSwitchShop}
              onCreate={() => setCreateDrawerOpen(true)}
            />
          </div>

          <div className="p-4 border-t border-border/50 shrink-0">
            <button
              onClick={() => navigate("/pos")}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[13px] font-semibold text-primary-foreground bg-foreground hover:bg-foreground/90 transition-colors shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Rocket size={16} />
                <span>Ouvrir Point de Vente</span>
              </div>
            </button>
          </div>
        </aside>

        {/* ── Main Content Area ── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">

          <header className="h-14 border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-30 px-6 max-md:px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden w-8 h-8 flex items-center justify-center text-muted-foreground hover:bg-muted rounded-md -ml-2"
              >
                <Menu size={18} />
              </button>

              <div className="flex items-center text-[13px] font-medium text-muted-foreground">
                <span className="hover:text-foreground cursor-pointer transition-colors" onClick={() => navigate("/workspace")}>Ignite Workspace</span>
                <ChevronRight size={14} className="mx-1.5 opacity-50" />
                <span className="text-foreground">{currentPageParams?.name ?? "..."}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground rounded-full transition-colors"
              >
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>

              <button className="relative w-8 h-8 flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground rounded-full transition-colors">
                <Bell size={15} />
                <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-blue-500 ring-2 ring-background" />
              </button>

              <div className="w-px h-4 bg-border mx-1" />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center justify-center w-8 h-8 rounded-full bg-muted border border-border text-[11px] font-bold text-foreground hover:bg-muted/80 transition-colors ml-1 outline-none">
                    {user?.username?.charAt(0).toUpperCase() ?? "?"}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 mt-2 rounded-[10px] shadow-lg border-border">
                  <DropdownMenuLabel className="font-normal px-3 py-2.5">
                    <div className="flex flex-col space-y-1">
                      <p className="text-[13px] font-semibold text-foreground leading-none">{user?.username}</p>
                      <p className="text-[12px] text-muted-foreground leading-none">{user?.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => navigate("/pos")} className="cursor-pointer text-[13px] py-2">
                      <ShoppingCart size={14} className="mr-2.5 text-muted-foreground" />
                      <span>Point de Vente</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/workspace/settings")} className="cursor-pointer text-[13px] py-2">
                      <Settings size={14} className="mr-2.5 text-muted-foreground" />
                      <span>Paramètres profil</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-[13px] py-2 text-destructive focus:bg-destructive/10">
                    <LogOut size={14} className="mr-2.5" />
                    <span>Se déconnecter</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Mobile Menu Dropdown */}
          {mobileMenuOpen && (
            <div className="md:hidden absolute inset-x-0 top-14 bg-background border-b border-border z-40 p-4 shadow-xl flex flex-col gap-1">
              {navLinks.map((link) => {
                const isActive = link.path === "/workspace"
                  ? location.pathname === "/workspace"
                  : location.pathname.includes(link.path) && link.path !== "/workspace";
                const Icon = link.icon;
                return (
                  <button
                    key={link.name}
                    onClick={() => {
                      navigate(link.path);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-colors text-[13px] font-medium ${isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      }`}
                  >
                    <Icon size={16} />
                    {link.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Scrollable Viewport */}
          <main className="flex-1 overflow-y-auto px-4 md:px-8 lg:px-12 py-8 relative">
            <div className="mx-auto w-full pb-16">
              <Outlet />
            </div>
          </main>

        </div>
      </div>

      <CreateShopDrawer
        open={createDrawerOpen}
        onOpenChange={setCreateDrawerOpen}
        onCreated={handleShopCreated}
      />
    </div>
  );
}
