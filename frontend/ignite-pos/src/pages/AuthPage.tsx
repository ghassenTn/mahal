import { useState, type FormEvent } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff, Loader2, ArrowRight, Lock, Store, User, Sun, Moon, Copy, Check } from "lucide-react";
import { useTheme } from "next-themes";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { useAuth } from "@/hooks/use-auth";
import type { ApiError } from "@/lib/api";

export default function AuthPage() {
  const location = useLocation();
  const initialTab = location.pathname === "/register" ? "register" : "login";

  const { login, register } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<"login" | "register">(initialTab);

  /* ── Login state ── */
  const [loginShopCode, setLoginShopCode] = useState("");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginShowPw, setLoginShowPw] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  /* ── Register state ── */
  const [shopName, setShopName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regShowPw, setRegShowPw] = useState(false);
  const [regError, setRegError] = useState("");
  const [regLoading, setRegLoading] = useState(false);

  /* ── Post-register success ── */
  const [registeredShopCode, setRegisteredShopCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  const passwordsMatch = regPassword === regConfirm;
  const regIsValid =
    shopName.trim().length > 0 &&
    regUsername.trim().length > 0 &&
    regPassword.length >= 8 &&
    passwordsMatch;

  /* ── Handlers ── */
  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const me = await login(loginShopCode.trim(), loginUsername.trim(), loginPassword);
      const dest = me.role === "cashier" ? "/pos" : "/workspace";
      navigate(dest, { replace: true });
    } catch (err) {
      const apiErr = err as ApiError;
      setLoginError(apiErr.detail ?? "Échec de la connexion.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!regIsValid) return;
    setRegError("");
    setRegLoading(true);
    try {
      const result = await register(regUsername.trim(), regPassword, shopName.trim());
      setRegisteredShopCode(result.shopCode);
    } catch (err) {
      const apiErr = err as ApiError;
      setRegError(apiErr.detail ?? "Échec de l'inscription.");
    } finally {
      setRegLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!registeredShopCode) return;
    await navigator.clipboard.writeText(registeredShopCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const switchTab = (tab: "login" | "register") => {
    setActiveTab(tab);
    window.history.replaceState(null, "", tab === "login" ? "/login" : "/register");
  };

  const formVariants: Variants = {
    hidden: { opacity: 0, x: -20, filter: "blur(4px)" },
    visible: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.4, ease: "easeOut", staggerChildren: 0.1 } },
    exit: { opacity: 0, x: 20, filter: "blur(4px)", transition: { duration: 0.3, ease: "easeIn" } },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground overflow-hidden selection:bg-primary/30">
      {/* ── Left: Form side ─────────────────────────── */}
      <div className="relative flex flex-col w-full lg:w-[50%] xl:w-[45%] min-h-screen z-10">

        {/* Subtle background glow for left side */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden -z-10">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
        </div>

        {/* Top bar */}
        <div className="flex items-center justify-between px-8 pt-8">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-2"
          >
            <BrandLogo className="w-10 h-10 drop-shadow-sm" />
            <span className="font-extrabold tracking-tight text-xl">Mahal Tn</span>
          </motion.div>

          {/* Theme toggle */}
          <motion.button
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-10 h-10 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground bg-muted/30 hover:bg-muted/60 border border-border/50 backdrop-blur-md transition-all hover:scale-105 active:scale-95"
            title={theme === "dark" ? "Mode clair" : "Mode sombre"}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={theme === "dark" ? "dark" : "light"}
                initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
                transition={{ duration: 0.2 }}
              >
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </motion.div>
            </AnimatePresence>
          </motion.button>
        </div>

        {/* Centered form */}
        <div className="flex-1 flex items-center justify-center px-6 sm:px-12">
          <div className="w-full max-w-[420px]">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground bg-gradient-to-br from-foreground to-foreground/70 bg-clip-text text-transparent mb-2">
                {activeTab === "login" ? "Bon retour ! 👋" : "Commençons ! 🚀"}
              </h1>
              <p className="text-muted-foreground text-[15px] mb-8">
                {activeTab === "login"
                  ? "Connectez-vous à votre espace de gestion Mahal Tn."
                  : "Créez votre boutique et simplifiez votre quotidien."}
              </p>

              {/* Tab switcher (Pill style) */}
              <div className="relative flex rounded-xl bg-muted/40 p-1.5 mb-8 backdrop-blur-sm border border-border/50">
                <div className="absolute inset-0 flex p-1.5 pointer-events-none">
                  <motion.div
                    className="w-1/2 h-full bg-background rounded-lg shadow-sm border border-border/50"
                    layout
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    animate={{ translateX: activeTab === "login" ? "0%" : "100%" }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => switchTab("login")}
                  className={`relative flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors z-10 ${activeTab === "login" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("register")}
                  className={`relative flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors z-10 ${activeTab === "register" ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  Créer un compte
                </button>
              </div>
            </motion.div>

            <div className="relative">
              <AnimatePresence mode="wait">
                {/* ── Login form ── */}
                {activeTab === "login" && (
                  <motion.form
                    key="login"
                    variants={formVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    onSubmit={handleLogin}
                    className="space-y-5"
                  >
                    {loginError && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                        animate={{ opacity: 1, height: "auto", marginBottom: 20 }}
                        className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm bg-destructive/10 border border-destructive/20 text-destructive shadow-sm"
                      >
                        <span className="shrink-0">✕</span>
                        <span>{loginError}</span>
                      </motion.div>
                    )}

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <Store size={13} className="opacity-70" />
                        <span>Code Boutique</span>
                      </label>
                      <input
                        type="text"
                        value={loginShopCode}
                        onChange={(e) => setLoginShopCode(e.target.value.toUpperCase())}
                        required
                        autoFocus
                        placeholder="ex: A3K7B2"
                        maxLength={10}
                        className="w-full px-4 py-3.5 rounded-xl bg-background border border-input text-foreground text-[15px] font-mono tracking-[0.2em] placeholder:text-muted-foreground/40 placeholder:font-sans placeholder:tracking-normal outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                      />
                    </motion.div>

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <User size={13} className="opacity-70" />
                        <span>Nom d'utilisateur</span>
                      </label>
                      <input
                        type="text"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        required
                        placeholder="ex: mehdi"
                        className="w-full px-4 py-3.5 rounded-xl bg-background border border-input text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                      />
                    </motion.div>

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <Lock size={13} className="opacity-70" />
                        <span>Mot de passe</span>
                      </label>
                      <div className="relative">
                        <input
                          type={loginShowPw ? "text" : "password"}
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          required
                          placeholder="••••••••"
                          className="w-full px-4 py-3.5 pr-12 rounded-xl bg-background border border-input text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setLoginShowPw(!loginShowPw)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-foreground transition-colors p-2 rounded-full hover:bg-muted/50"
                        >
                          {loginShowPw ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </motion.div>

                    <motion.div variants={itemVariants} className="pt-2">
                      <motion.button
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={loginLoading || !loginShopCode || !loginUsername || !loginPassword}
                        className="w-full py-3.5 rounded-xl font-bold text-[15px] flex items-center justify-center gap-2 transition-all shadow-lg shadow-primary/20 bg-primary leading-none text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed group"
                      >
                        {loginLoading ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : (
                          <>
                            <span>Se connecter</span>
                            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                          </>
                        )}
                      </motion.button>
                    </motion.div>
                  </motion.form>
                )}

                {/* ── Register form / Success ── */}
                {activeTab === "register" && registeredShopCode && (
                  <motion.div
                    key="register-success"
                    variants={formVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="space-y-6 text-center"
                  >
                    <motion.div variants={itemVariants} className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center">
                        <Check size={32} className="text-green-500" />
                      </div>
                      <h3 className="text-xl font-bold text-foreground">Boutique créée avec succès !</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed max-w-[340px]">
                        Voici votre <strong>Code Boutique</strong>. Communiquez-le à vos employés pour qu'ils puissent se connecter.
                      </p>
                    </motion.div>

                    <motion.div variants={itemVariants} className="flex flex-col items-center gap-3">
                      <span className="text-[13px] font-semibold text-muted-foreground/80 uppercase tracking-wider">Code Boutique</span>
                      <div className="flex items-center gap-3">
                        <span className="text-3xl font-mono font-extrabold tracking-[0.3em] text-foreground bg-muted/50 border border-input rounded-xl px-6 py-3 select-all">
                          {registeredShopCode}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="p-3 rounded-xl border border-input hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                          title="Copier le code"
                        >
                          {codeCopied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                        </button>
                      </div>
                      <p className="text-[12px] text-muted-foreground/60 mt-1">Ce code est aussi visible dans les paramètres de votre boutique.</p>
                    </motion.div>

                    <motion.div variants={itemVariants} className="pt-2">
                      <motion.button
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => navigate("/workspace")}
                        className="w-full py-3.5 rounded-xl font-bold text-[15px] flex items-center justify-center gap-2 transition-all shadow-lg shadow-primary/20 bg-primary leading-none text-primary-foreground hover:opacity-90 group"
                      >
                        <span>Accéder à mon espace</span>
                        <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                      </motion.button>
                    </motion.div>
                  </motion.div>
                )}

                {activeTab === "register" && !registeredShopCode && (
                  <motion.form
                    key="register"
                    variants={formVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    onSubmit={handleRegister}
                    className="space-y-5"
                  >
                    {regError && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                        animate={{ opacity: 1, height: "auto", marginBottom: 20 }}
                        className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm bg-destructive/10 border border-destructive/20 text-destructive shadow-sm"
                      >
                        <span className="shrink-0">✕</span>
                        <span>{regError}</span>
                      </motion.div>
                    )}

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <Store size={13} className="opacity-70" />
                        <span>Nom de la boutique</span>
                      </label>
                      <input
                        type="text"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        required
                        autoFocus
                        placeholder="ex: TechPhone Sousse"
                        className="w-full px-4 py-3.5 rounded-xl bg-background border border-input text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                      />
                    </motion.div>

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <User size={13} className="opacity-70" />
                        <span>Nom d'utilisateur</span>
                      </label>
                      <input
                        type="text"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        required
                        placeholder="ex: mehdi"
                        className="w-full px-4 py-3.5 rounded-xl bg-background border border-input text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                      />
                    </motion.div>

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <Lock size={13} className="opacity-70" />
                        <span>Mot de passe</span>
                      </label>
                      <div className="relative">
                        <input
                          type={regShowPw ? "text" : "password"}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                          placeholder="Minimum 8 caractères"
                          className="w-full px-4 py-3.5 pr-12 rounded-xl bg-background border border-input text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/10 hover:border-primary/40 shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setRegShowPw(!regShowPw)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-foreground transition-colors p-2 rounded-full hover:bg-muted/50"
                        >
                          {regShowPw ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <AnimatePresence>
                        {regPassword.length > 0 && regPassword.length < 8 && (
                          <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="text-[12px] text-orange-500 ml-1 mt-1 font-medium"
                          >
                            Le mot de passe doit contenir au moins 8 caractères
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    <motion.div variants={itemVariants} className="space-y-2 group">
                      <label className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground/80 group-focus-within:text-foreground transition-colors ml-1 uppercase tracking-wider">
                        <Lock size={13} className="opacity-70" />
                        <span>Confirmer le mot de passe</span>
                      </label>
                      <input
                        type={regShowPw ? "text" : "password"}
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        required
                        placeholder="Retapez le mot de passe"
                        className={`w-full px-4 py-3.5 rounded-xl bg-background border text-foreground text-[15px] placeholder:text-muted-foreground/40 outline-none transition-all hover:border-primary/40 shadow-sm ${regConfirm && !passwordsMatch
                          ? "border-destructive focus:border-destructive focus:ring-4 focus:ring-destructive/10"
                          : "border-input focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
                          }`}
                      />
                      <AnimatePresence>
                        {regConfirm && !passwordsMatch && (
                          <motion.p
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="text-[12px] text-destructive ml-1 mt-1 font-medium"
                          >
                            Les mots de passe ne correspondent pas
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    <motion.div variants={itemVariants} className="pt-2">
                      <motion.button
                        whileHover={regIsValid ? { scale: 1.01 } : {}}
                        whileTap={regIsValid ? { scale: 0.98 } : {}}
                        type="submit"
                        disabled={regLoading || !regIsValid}
                        className="w-full py-3.5 rounded-xl font-bold text-[15px] flex items-center justify-center gap-2 transition-all shadow-lg shadow-primary/20 bg-primary leading-none text-primary-foreground hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed group"
                      >
                        {regLoading ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : (
                          <>
                            <BrandLogo className="w-5 h-5 drop-shadow-sm" />
                            <span>Créer mon compte</span>
                            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                          </>
                        )}
                      </motion.button>
                    </motion.div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 pb-8 text-center">
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="text-[12px] text-muted-foreground/60 font-medium"
          >
            Mahal Tn — Gestion intelligente pour votre boutique
          </motion.span>
        </div>
      </div>

      {/* ── Right: Decorative brand side ─────────── */}
      <div className="hidden lg:flex w-[50%] xl:w-[55%] relative overflow-hidden items-center justify-center border-l border-border/20 bg-muted/10">

        {/* Modern animated radial mesh gradient */}
        <div className="absolute inset-0 bg-background/5" />

        {/* Floating Abstract Glows */}
        <motion.div
          animate={{ y: [-20, 20, -20], x: [-10, 10, -10], rotate: [0, 5, -5, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[15%] right-[20%] w-[400px] h-[400px] bg-primary/20 rounded-full blur-[100px] pointer-events-none"
        />
        <motion.div
          animate={{ x: [-30, 30, -30], y: [-15, 15, -15], scale: [1, 1.05, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-[10%] left-[10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none"
        />

        {/* CSS Grid Pattern Background matching other pages */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.04] dark:opacity-[0.02]"
          style={{
            backgroundImage: "linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)",
            backgroundSize: "32px 32px"
          }}
        />

        {/* Main Visually Engaging Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
          className="relative z-10 flex flex-col items-center max-w-[520px] text-center"
        >
          <div className="relative mb-12 w-48 h-48 md:w-56 md:h-56">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 rounded-full bg-gradient-to-tr from-primary via-primary/40 to-transparent opacity-20 blur-2xl"
            />
            <div className="relative w-full h-full bg-background/40 backdrop-blur-xl border border-white/10 dark:border-white/5 rounded-3xl p-10 flex items-center justify-center shadow-2xl backdrop-saturate-150">
              <BrandLogo className="w-full h-full drop-shadow-[0_0_20px_rgba(var(--primary),0.6)]" />
            </div>
          </div>

          <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-6 text-foreground leading-[1.1] drop-shadow-sm">
            Gérez votre <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-500/80">boutique</span> <br />du bout des doigts
          </h2>
          <p className="text-lg lg:text-xl text-muted-foreground/80 font-medium px-6 leading-relaxed">
            Un point de vente conçu pour la rapidité, la fluidité et une efficacité sans faille au quotidien.
          </p>

          <div className="mt-12 flex gap-4">
            <motion.div
              whileHover={{ y: -5 }}
              className="flex flex-col items-center gap-2 px-8 py-5 rounded-2xl bg-background/40 border border-white/10 dark:border-white/5 backdrop-blur-md shadow-xl"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-1 shadow-inner">
                <Store size={22} className="drop-shadow-sm" />
              </div>
              <span className="font-bold text-[15px] text-foreground tracking-wide">Multi-PDV</span>
            </motion.div>
            <motion.div
              whileHover={{ y: -5 }}
              className="flex flex-col items-center gap-2 px-8 py-5 rounded-2xl bg-background/40 border border-white/10 dark:border-white/5 backdrop-blur-md shadow-xl"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-1 shadow-inner">
                <Lock size={22} className="drop-shadow-sm" />
              </div>
              <span className="font-bold text-[15px] text-foreground tracking-wide">Sécurisé</span>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

