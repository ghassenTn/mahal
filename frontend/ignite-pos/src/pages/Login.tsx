import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, ArrowRight, Store } from "lucide-react";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { useAuth } from "@/hooks/use-auth";
import type { ApiError } from "@/lib/api";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [shopCode, setShopCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const me = await login(shopCode.trim(), username.trim(), password);
      const dest = me.role === "cashier" ? "/pos" : "/workspace";
      navigate(dest, { replace: true });
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.detail ?? "Échec de la connexion.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen" style={{ background: "hsl(var(--background))" }}>
      {/* ── Left: Form side ─────────────────────────── */}
      <div className="relative flex flex-col w-full lg:w-[55%] min-h-screen">
        {/* Top bar */}
        <div className="flex items-center justify-between px-8 pt-6">
          <BrandLogo className="w-10 h-10" />
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-border/60 bg-muted/30">
            <BrandLogo className="w-4 h-4" />
            <span className="text-xs text-muted-foreground">
              Connexion à <span className="text-foreground font-medium">Mahal Tn</span>
            </span>
          </div>
          <div className="w-10" /> {/* spacer */}
        </div>

        {/* Centered form */}
        <div className="flex-1 flex items-center justify-center px-6">
          <div
            className="w-full max-w-sm"
            style={{ animation: "fade-in-scale 0.45s ease-out" }}
          >
            <h1 className="text-2xl font-bold text-foreground text-center mb-10">
              Connectez-vous
            </h1>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Error */}
              {error && (
                <div
                  className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm"
                  style={{
                    background: "hsl(var(--destructive) / 0.08)",
                    border: "1px solid hsl(var(--destructive) / 0.25)",
                    color: "hsl(var(--destructive))",
                    animation: "slide-up 0.3s ease-out",
                  }}
                >
                  <span className="shrink-0">✕</span>
                  <span>{error}</span>
                </div>
              )}

              {/* Shop Code */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Code Boutique
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={shopCode}
                    onChange={(e) => setShopCode(e.target.value.toUpperCase())}
                    required
                    autoFocus
                    placeholder="ex: A3K7B2"
                    maxLength={10}
                    className="w-full px-4 py-3 pl-11 rounded-lg bg-transparent border border-border/70 text-foreground text-sm placeholder:text-muted-foreground/60 outline-none transition-all focus:border-foreground/40 focus:ring-1 focus:ring-foreground/10 hover:border-border font-mono tracking-widest"
                  />
                  <Store size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
                </div>
              </div>

              {/* Username */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Nom d'utilisateur
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="ex: mehdi"
                  className="w-full px-4 py-3 rounded-lg bg-transparent border border-border/70 text-foreground text-sm placeholder:text-muted-foreground/60 outline-none transition-all focus:border-foreground/40 focus:ring-1 focus:ring-foreground/10 hover:border-border"
                />
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full px-4 py-3 pr-11 rounded-lg bg-transparent border border-border/70 text-foreground text-sm placeholder:text-muted-foreground/60 outline-none transition-all focus:border-foreground/40 focus:ring-1 focus:ring-foreground/10 hover:border-border"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading || !shopCode || !username || !password}
                  className="w-full py-3.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 bg-foreground text-background hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <span>Se connecter</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Divider */}
            <div className="relative my-7">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border/50" />
              </div>
            </div>

            {/* Register link */}
            <div className="text-center">
              <span className="text-sm text-muted-foreground">Pas encore de compte ? </span>
              <Link
                to="/register"
                className="text-sm font-semibold text-foreground hover:underline transition-colors"
              >
                Créer un compte
              </Link>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 pb-6 text-center">
          <span className="text-[11px] text-muted-foreground/60">
            Mahal Tn — Gestion intelligente pour votre boutique
          </span>
        </div>
      </div>

      {/* ── Right: Decorative brand side ─────────── */}
      <div className="hidden lg:flex w-[45%] relative overflow-hidden items-center justify-center"
        style={{
          background: "linear-gradient(160deg, hsl(222 20% 9%), hsl(222 25% 5%))",
        }}
      >
        {/* Subtle radial glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse 70% 50% at 50% 45%, hsl(213 94% 56% / 0.06), transparent)",
          }}
        />
        {/* Brand logo — large & faded */}
        <BrandLogo
          className="w-[420px] h-[420px] opacity-30 select-none"
          style={{ filter: "drop-shadow(0 0 80px hsl(213 94% 56% / 0.12))" }}
        />
        {/* Grid overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
      </div>
    </div>
  );
}
