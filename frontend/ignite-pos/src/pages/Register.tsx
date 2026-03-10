import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, ArrowRight, Store, Copy, Check } from "lucide-react";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { useAuth } from "@/hooks/use-auth";
import type { ApiError } from "@/lib/api";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [shopName, setShopName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // After registration, show the shop code
  const [shopCode, setShopCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const passwordsMatch = password === confirmPassword;
  const isValid =
    shopName.trim().length > 0 &&
    username.trim().length > 0 &&
    password.length >= 8 &&
    passwordsMatch;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    setError("");
    setLoading(true);

    try {
      const result = await register(username.trim(), password, shopName.trim());
      setShopCode(result.shopCode);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.detail ?? "Échec de l'inscription.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!shopCode) return;
    await navigator.clipboard.writeText(shopCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
              Inscription sur <span className="text-foreground font-medium">Mahal Tn</span>
            </span>
          </div>
          <div className="w-10" /> {/* spacer */}
        </div>

        {/* Centered form */}
        <div className="flex-1 flex items-center justify-center px-6">
          {shopCode ? (
            /* ── Success: Show shop code ── */
            <div
              className="w-full max-w-sm text-center"
              style={{ animation: "fade-in-scale 0.45s ease-out" }}
            >
              <div className="mb-6">
                <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                  <Check size={32} className="text-green-500" />
                </div>
                <h1 className="text-2xl font-bold text-foreground mb-2">
                  Compte créé avec succès !
                </h1>
                <p className="text-sm text-muted-foreground">
                  Voici le <span className="font-semibold text-foreground">Code Boutique</span> de votre magasin.
                  <br />
                  Partagez-le avec vos caissiers pour qu'ils puissent se connecter.
                </p>
              </div>

              {/* Shop code display */}
              <div className="relative mb-6">
                <div className="px-6 py-5 rounded-xl border-2 border-dashed border-foreground/20 bg-muted/30">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-2">
                    Code Boutique
                  </span>
                  <span className="text-3xl font-mono font-bold tracking-[0.3em] text-foreground">
                    {shopCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all bg-muted hover:bg-muted/80 text-foreground"
                >
                  {copied ? (
                    <>
                      <Check size={14} className="text-green-500" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copier le code</span>
                    </>
                  )}
                </button>
              </div>

              <div
                className="px-4 py-3 rounded-lg text-xs text-muted-foreground mb-6"
                style={{
                  background: "hsl(var(--muted) / 0.5)",
                  border: "1px solid hsl(var(--border) / 0.5)",
                }}
              >
                <Store size={14} className="inline mr-1.5 -mt-0.5" />
                Vous pouvez aussi retrouver ce code dans <span className="font-medium text-foreground">Paramètres</span>.
              </div>

              <button
                onClick={() => navigate("/workspace", { replace: true })}
                className="w-full py-3.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 bg-foreground text-background hover:opacity-90 active:scale-[0.98]"
              >
                <span>Accéder à mon espace</span>
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
          <div
            className="w-full max-w-sm"
            style={{ animation: "fade-in-scale 0.45s ease-out" }}
          >
            <h1 className="text-2xl font-bold text-foreground text-center mb-8">
              Créez votre compte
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

              {/* Shop Name */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Nom de la boutique
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    required
                    autoFocus
                    placeholder="ex: TechPhone Sousse"
                    className="w-full px-4 py-3 pl-11 rounded-lg bg-transparent border border-border/70 text-foreground text-sm placeholder:text-muted-foreground/60 outline-none transition-all focus:border-foreground/40 focus:ring-1 focus:ring-foreground/10 hover:border-border"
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
                    placeholder="Minimum 8 caractères"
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
                {password.length > 0 && password.length < 8 && (
                  <p className="text-xs text-warning" style={{ animation: "slide-up 0.2s ease-out" }}>
                    Le mot de passe doit contenir au moins 8 caractères
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Confirmer le mot de passe
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Retapez le mot de passe"
                  className={`w-full px-4 py-3 rounded-lg bg-transparent border text-foreground text-sm placeholder:text-muted-foreground/60 outline-none transition-all hover:border-border ${
                    confirmPassword && !passwordsMatch
                      ? "border-destructive focus:border-destructive focus:ring-1 focus:ring-destructive/30"
                      : "border-border/70 focus:border-foreground/40 focus:ring-1 focus:ring-foreground/10"
                  }`}
                />
                {confirmPassword && !passwordsMatch && (
                  <p className="text-xs text-destructive" style={{ animation: "slide-up 0.2s ease-out" }}>
                    Les mots de passe ne correspondent pas
                  </p>
                )}
              </div>

              {/* Submit */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading || !isValid}
                  className="w-full py-3.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 bg-foreground text-background hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <BrandLogo className="w-4 h-4" />
                      <span>Créer mon compte</span>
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

            {/* Login link */}
            <div className="text-center">
              <span className="text-sm text-muted-foreground">Déjà un compte ? </span>
              <Link
                to="/login"
                className="text-sm font-semibold text-foreground hover:underline transition-colors"
              >
                Se connecter
              </Link>
            </div>
          </div>
          )}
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
