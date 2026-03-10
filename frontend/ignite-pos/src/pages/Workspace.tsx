import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import {
  LogOut, Rocket, Store, User, Shield, Sun, Moon,
  ArrowRight, Activity,
} from "lucide-react";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { useTheme } from "next-themes";

export default function Workspace() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div
      className="flex flex-col min-h-screen"
      style={{ background: "hsl(var(--background))" }}
    >
      {/* ── Top bar ───────────────────────────────────────────── */}
      <header className="h-14 border-b border-border bg-card/80 backdrop-blur-sm px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-md flex items-center justify-center"
          >
            <BrandLogo className="w-8 h-8" />
          </div>
          <span className="text-sm font-semibold text-foreground tracking-tight">
            Mahal Tn
          </span>
          <span className="text-xs text-muted-foreground">/ Espace de travail</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title={theme === "dark" ? "Mode clair" : "Mode sombre"}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <div className="h-4 w-px bg-border mx-1" />

          {/* User info */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-semibold text-primary">
              {user?.username?.charAt(0).toUpperCase() ?? "?"}
            </div>
            <div className="hidden sm:block">
              <div className="text-xs font-medium text-foreground leading-tight">
                {user?.username ?? "—"}
              </div>
              <div className="text-[11px] text-muted-foreground leading-tight">
                {user?.role ?? "—"}
              </div>
            </div>
          </div>

          <div className="h-4 w-px bg-border mx-1" />

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Déconnexion"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      {/* ── Main content ──────────────────────────────────────── */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl space-y-6">
          {/* Welcome heading */}
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              Espace de travail
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Gérez votre boutique et accédez à vos outils
            </p>
          </div>

          {/* Cards grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Shop Info Card */}
            <div className="bg-card border border-border rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
                  <Store size={18} className="text-primary" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Boutique</h2>
                  <p className="text-[11px] text-muted-foreground">Informations du magasin</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Nom</span>
                  <span className="text-xs font-medium text-foreground">
                    {user?.shop_name ?? "—"}
                  </span>
                </div>
                <div className="h-px bg-border" />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Statut</span>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-success" />
                    <span className="text-xs font-medium text-success">Actif</span>
                  </div>
                </div>
              </div>
            </div>

            {/* User Info Card */}
            <div className="bg-card border border-border rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
                  <User size={18} className="text-primary" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Utilisateur</h2>
                  <p className="text-[11px] text-muted-foreground">Votre compte</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Nom d'utilisateur</span>
                  <span className="text-xs font-medium text-foreground">
                    {user?.username ?? "—"}
                  </span>
                </div>
                <div className="h-px bg-border" />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Rôle</span>
                  <div className="flex items-center gap-1.5">
                    <Shield size={11} className="text-primary" />
                    <span className="text-xs font-medium text-foreground capitalize">
                      {user?.role ?? "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Launchpad Card */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
                <Activity size={18} className="text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Applications</h2>
                <p className="text-[11px] text-muted-foreground">
                  Accédez à vos outils de gestion
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate("/pos")}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-lg border border-border bg-muted/30 hover:bg-primary/5 hover:border-primary/30 transition-all group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-md flex items-center justify-center shadow-sm"
                  style={{
                    background:
                      "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary-glow, var(--primary))))",
                  }}
                >
                  <Rocket size={20} className="text-primary-foreground" />
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-foreground">
                    Lancer Mahal Tn
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Point de vente, stock, catalogue, achats…
                  </div>
                </div>
              </div>
              <ArrowRight
                size={16}
                className="text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all"
              />
            </button>
          </div>
        </div>
      </main>

      {/* ── Footer ────────────────────────────────────────────── */}
      <footer className="py-4 text-center border-t border-border">
        <p className="text-[11px] text-muted-foreground">
          Mahal Tn © {new Date().getFullYear()} — Tous droits réservés
        </p>
      </footer>
    </div>
  );
}
