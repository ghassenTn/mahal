import { useNavigate } from "react-router-dom";
import {
  Zap,
  ScanBarcode,
  Keyboard,
  Building2,
  Check,
  ArrowRight,
  ChevronRight,
  Shield,
  BarChart3,
  Package,
  Star,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "next-themes";
import BrandLogo from "@/components/GsmOsSvgIcon";
import { FadeIn, StaggerContainer, StaggerItem, Marquee } from "./landing/components";

/* ────────────────────────────────────────────────────────────── */
/*  Mahal Tn — Professional Landing Page                          */
/* ────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-purple-500/30 overflow-x-hidden">
      {/* ── Immersive Mesh gradient overlays ── */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[1000px] h-[1000px] rounded-full bg-purple-600/[0.08] blur-[140px]" />
        <div className="absolute top-[30%] right-[-10%] w-[600px] h-[600px] rounded-full bg-blue-600/[0.06] blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[800px] h-[800px] rounded-full bg-indigo-600/[0.05] blur-[120px]" />
      </div>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  NAVBAR                                                */}
      {/* ═══════════════════════════════════════════════════════ */}
      <nav className="sticky top-0 z-50 border-b border-border/80 bg-background/80 backdrop-blur-xl shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          {/* Brand */}
          <a href="#hero" className="flex items-center gap-2.5 group">
            <BrandLogo className="w-8 h-8 group-hover:scale-110 transition-transform duration-300" />
            <span className="text-[16px] font-extrabold tracking-tight">
              MAHAL<span className="text-purple-500">&nbsp;TN</span>
            </span>
          </a>

          {/* Center links — hidden on mobile */}
          <div className="hidden md:flex items-center gap-8">
            {[
              { label: "Fonctionnalités", href: "#features" },
              { label: "Tarifs", href: "#pricing" },
              { label: "Contact", href: "#contact" },
            ].map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-[14px] font-medium text-muted-foreground hover:text-foreground hover:scale-105 transition-all"
              >
                {l.label}
              </a>
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            {/* Theme toggle */}
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent/80 transition-all active:scale-95"
              title={theme === "dark" ? "Mode clair" : "Mode sombre"}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={() => navigate("/login")}
              className="hidden sm:inline-flex text-[14px] font-medium text-muted-foreground hover:text-foreground transition-colors px-4 py-2"
            >
              Se connecter
            </button>
            <button
              onClick={() => navigate("/register")}
              className="relative inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[14px] font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-xl shadow-purple-600/30 hover:shadow-purple-500/50 transition-all hover:-translate-y-0.5 active:translate-y-0"
            >
              Créer un compte
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </nav>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  HERO SECTION                                          */}
      {/* ═══════════════════════════════════════════════════════ */}
      <section id="hero" className="relative z-10 pt-28 sm:pt-36 pb-12 px-5 sm:px-8">
        <StaggerContainer className="mx-auto max-w-4xl text-center">
          {/* Badge */}
          <StaggerItem>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-purple-500/30 bg-purple-500/[0.08] mb-8 backdrop-blur-sm hover:bg-purple-500/[0.12] transition-colors cursor-pointer">
              <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
              <span className="text-[12px] font-semibold text-purple-400 tracking-wide uppercase">
                Mahal Tn 2.0 est disponible
              </span>
            </div>
          </StaggerItem>

          {/* Headline */}
          <StaggerItem>
            <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5rem] font-extrabold tracking-[-0.04em] leading-[1.05]">
              <span className="bg-gradient-to-br from-foreground to-foreground/50 bg-clip-text text-transparent drop-shadow-sm">
                L'OS Ultime pour les
              </span>
              <br />
              <span className="bg-gradient-to-r from-purple-500 via-indigo-500 to-blue-500 bg-clip-text text-transparent drop-shadow-md">
                Boutiques de Téléphonie.
              </span>
            </h1>
          </StaggerItem>

          {/* Sub-headline */}
          <StaggerItem>
            <p className="mt-8 text-lg sm:text-xl text-muted-foreground/90 max-w-2xl mx-auto leading-relaxed font-normal">
              Gérez vos ventes, suivez vos IMEI, et contrôlez plusieurs succursales
              depuis une seule plateforme <strong>ultra-rapide</strong> conçue pour le terrain.
            </p>
          </StaggerItem>

          {/* CTAs */}
          <StaggerItem>
            <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-5">
              <button
                onClick={() => navigate("/register")}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full text-[15px] font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-2xl shadow-purple-600/30 hover:shadow-purple-500/50 transition-all hover:-translate-y-1 active:translate-y-0"
              >
                Démarrer l'essai gratuit de 14 jours
                <ArrowRight size={16} className="group-hover:translate-x-1.5 transition-transform duration-300" />
              </button>
              <button className="group w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full text-[15px] font-semibold text-foreground border-2 border-border/50 bg-background/50 backdrop-blur-md hover:bg-accent hover:border-border transition-all hover:-translate-y-1 active:translate-y-0">
                <span className="w-6 h-6 rounded-full bg-foreground/10 flex items-center justify-center group-hover:bg-foreground/20 transition-colors">
                  <ChevronRight size={14} className="text-foreground ml-0.5" />
                </span>
                Voir la démo en action
              </button>
            </div>
            <div className="mt-4 text-[13px] text-muted-foreground/80 font-medium">
              Aucune carte bancaire requise. Annulation à tout moment.
            </div>
          </StaggerItem>
        </StaggerContainer>

        {/* Hero Dashboard Placeholder with 3D feel */}
        <FadeIn delay={0.6} className="mx-auto max-w-5xl mt-20 sm:mt-24 perspective-[2000px]">
          <div
            className="relative transform-gpu transition-transform duration-700 ease-out hover:rotate-x-[2deg] hover:-translate-y-2 hover:scale-[1.01]"
            style={{ transformStyle: "preserve-3d", transform: "rotateX(6deg) translateY(0) scale(1)" }}
          >
            {/* Deep intense glow behind */}
            <div className="absolute -inset-8 bg-gradient-to-tr from-purple-600/20 via-indigo-600/15 to-blue-500/20 rounded-3xl blur-3xl opacity-70" />

            <div className="relative rounded-t-2xl border border-border/60 bg-card/80 backdrop-blur-2xl overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)]">
              {/* Fake title bar */}
              <div className="flex items-center gap-2 px-6 py-4 border-b border-border/50 bg-background/50 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-400/80 shadow-[0_0_4px_rgba(248,113,113,0.5)]" />
                  <div className="w-3 h-3 rounded-full bg-amber-400/80 shadow-[0_0_4px_rgba(251,191,36,0.5)]" />
                  <div className="w-3 h-3 rounded-full bg-emerald-400/80 shadow-[0_0_4px_rgba(52,211,153,0.5)]" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="px-6 py-1.5 rounded-md bg-foreground/[0.06] border border-border/80 shadow-inner flex items-center gap-2">
                    <Shield size={12} className="text-muted-foreground/60" />
                    <span className="text-[11px] text-muted-foreground font-mono font-medium">app.mahal.tn/pos</span>
                  </div>
                </div>
                <div className="w-16" />
              </div>

              {/* Dashboard skeleton */}
              <div className="p-8 sm:p-10 space-y-8 bg-gradient-to-b from-card/40 to-card">
                {/* Stat cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
                  {[
                    { label: "Ventes aujourd'hui", value: "24", sub: "+12% vs hier", color: "from-purple-500/20 to-purple-500/5", glow: "shadow-purple-500/10" },
                    { label: "Chiffre d'affaires", value: "4,820 TND", sub: "+8% vs hier", color: "from-blue-500/20 to-blue-500/5", glow: "shadow-blue-500/10" },
                    { label: "IMEI en stock", value: "342", sub: "12 alertes", color: "from-indigo-500/20 to-indigo-500/5", glow: "shadow-indigo-500/10" },
                    { label: "Réparations", value: "7", sub: "3 en attente", color: "from-emerald-500/20 to-emerald-500/5", glow: "shadow-emerald-500/10" },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className={`rounded-2xl border border-border bg-gradient-to-br ${s.color} p-5 shadow-lg ${s.glow} backdrop-blur-sm`}
                    >
                      <div className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider">{s.label}</div>
                      <div className="mt-3 text-3xl font-extrabold text-foreground tracking-tight">{s.value}</div>
                      <div className="mt-2 text-[11px] font-medium text-muted-foreground/80">{s.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Table skeleton */}
                <div className="rounded-2xl border border-border bg-card/50 shadow-inner overflow-hidden">
                  <div className="grid grid-cols-4 gap-4 px-6 py-4 border-b border-border/80 bg-muted/20">
                    {["Produit", "IMEI", "Prix", "Statut"].map((h) => (
                      <div key={h} className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{h}</div>
                    ))}
                  </div>
                  {[
                    { product: "iPhone 15 Pro Max", imei: "353912110048210", price: "4,299 TND", status: "En stock" },
                    { product: "Samsung Galaxy S24 Ultra", imei: "490281339877321", price: "3,899 TND", status: "Vendu" },
                    { product: "Xiaomi 14 Pro", imei: "861902441133458", price: "1,699 TND", status: "En stock" },
                  ].map((row, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-4 gap-4 px-6 py-4 border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors"
                    >
                      <div className="text-[13px] text-foreground font-semibold">{row.product}</div>
                      <div className="text-[12px] text-muted-foreground font-mono bg-foreground/5 px-2 py-0.5 rounded w-max">{row.imei}</div>
                      <div className="text-[13px] text-foreground font-medium">{row.price}</div>
                      <div>
                        <span
                          className={`text-[11px] px-2.5 py-1 rounded-full font-bold shadow-sm ${row.status === "En stock"
                            ? "bg-emerald-500/15 text-emerald-500 dark:text-emerald-400"
                            : "bg-foreground/10 text-muted-foreground"
                            }`}
                        >
                          {row.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Dynamic Social proof strip via Marquee */}
        <FadeIn delay={0.8} className="mx-auto max-w-4xl mt-20 pt-10 border-t border-border/30">
          <div className="text-center mb-6">
            <span className="text-[12px] text-muted-foreground uppercase tracking-widest font-bold">Ils propulsent leur croissance avec Mahal Tn</span>
          </div>
          <Marquee speed={30}>
            {["120+ BOUTIQUES RÉSEAU", "8 GOUVERNORATS", "50K+ IMEI SÉCURISÉS", "99.9% UPTIME", "SUPPORT 24/7", "FACTURATION ÉLECTRONIQUE", "SAISIE SANS SOURIS"].map((s, idx) => (
              <div key={idx} className="flex items-center gap-4 text-muted-foreground/60 font-black tracking-wider text-sm sm:text-base">
                <span>{s}</span>
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500/30" />
              </div>
            ))}
          </Marquee>
        </FadeIn>
      </section>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  FEATURES — Premium Bento Grid                         */}
      {/* ═══════════════════════════════════════════════════════ */}
      <section id="features" className="relative z-10 py-32 px-5 sm:px-8 bg-zinc-50/50 dark:bg-black/20">
        <div className="mx-auto max-w-6xl">
          {/* Section header */}
          <FadeIn className="text-center mb-20">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-purple-500/20 bg-purple-500/[0.05] mb-6 shadow-inner tracking-wide uppercase">
              <Zap size={14} className="text-purple-500" />
              <span className="text-[12px] text-primary font-bold">La puissance sous le capot</span>
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight">
              <span className="bg-gradient-to-b from-foreground to-foreground/60 bg-clip-text text-transparent">
                Tout ce qu'il vous faut.
              </span>
              <br />
              <span className="text-muted-foreground">Absolument rien de superflu.</span>
            </h2>
          </FadeIn>

          {/* Premium Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
            {/* Feature 1: IMEI Tracking — spans 4 cols */}
            <FadeIn delay={0.1} direction="up" className="md:col-span-4 group relative rounded-3xl border border-border/60 bg-card p-8 sm:p-12 overflow-hidden hover:border-purple-500/30 hover:shadow-2xl hover:shadow-purple-500/10 transition-all duration-500">
              {/* Decorative glow */}
              <div className="absolute top-0 right-0 w-80 h-80 bg-purple-500/[0.05] rounded-full blur-[100px] group-hover:bg-purple-500/[0.12] transition-colors duration-700" />

              <div className="relative z-10">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-purple-500/10 border border-purple-500/20 mb-6 shadow-inner group-hover:bg-purple-500 group-hover:text-white transition-colors duration-300 text-purple-500">
                  <ScanBarcode size={24} />
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-4">
                  Traçabilité absolue.
                </h3>
                <p className="text-base text-muted-foreground leading-relaxed max-w-md">
                  Chaque smartphone est tracé par son numéro IMEI unique. Historique complet, statut de garantie millimétré,
                  et localisation en temps réel dans vos emplacements.
                </p>

                {/* Mini IMEI card visual */}
                <div className="mt-10 flex gap-4">
                  {[
                    { label: "IMEI", val: "353912110048210", status: "Sous Garantie" },
                    { label: "IMEI", val: "490281339877321", status: "Garantie Expirée" },
                  ].map((card, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-xl border border-border bg-background p-4 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">{card.label}</div>
                      <div className="mt-2 text-[13px] font-mono text-foreground font-semibold">{card.val}</div>
                      <div className="mt-3">
                        <span
                          className={`text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider ${card.status === "Sous Garantie"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            }`}
                        >
                          {card.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>

            {/* Feature 2: Lightning POS — spans 2 cols */}
            <FadeIn delay={0.2} direction="up" className="md:col-span-2 group relative rounded-3xl border border-border/60 bg-card p-8 sm:p-10 overflow-hidden hover:border-blue-500/30 hover:shadow-2xl hover:shadow-blue-500/10 transition-all duration-500">
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/[0.04] rounded-full blur-[80px] group-hover:bg-blue-500/[0.1] transition-colors duration-700" />

              <div className="relative z-10 flex flex-col h-full">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 mb-6 shadow-inner group-hover:bg-blue-500 group-hover:text-white transition-colors duration-300 text-blue-500">
                  <Keyboard size={24} />
                </div>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mb-3">
                  Caisse Éclair.
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed flex-1">
                  Une interface Point de Vente 100% clavier. Scannez un IMEI, validez, encaissez. Adieu la souris, vos caissiers vont adorer.
                </p>

                {/* Keyboard shortcut hints */}
                <div className="mt-8 flex flex-wrap gap-2.5">
                  {["⌘K Recherche", "F2 Catalogue", "⏎ Valider", "F12 Ticket"].map((key) => (
                    <kbd
                      key={key}
                      className="px-3 py-1.5 rounded-lg border border-border/80 bg-muted/40 text-[11px] font-bold font-mono text-muted-foreground shadow-sm group-hover:border-blue-500/30 group-hover:text-foreground transition-all duration-300"
                    >
                      {key}
                    </kbd>
                  ))}
                </div>
              </div>
            </FadeIn>

            {/* Feature 3: Multi-shop — spans 3 cols */}
            <FadeIn delay={0.3} direction="up" className="md:col-span-3 group relative rounded-3xl border border-border/60 bg-card p-8 sm:p-12 overflow-hidden hover:border-indigo-500/30 hover:shadow-2xl hover:shadow-indigo-500/10 transition-all duration-500">
              <div className="absolute top-0 left-0 w-80 h-80 bg-indigo-500/[0.04] rounded-full blur-[100px] group-hover:bg-indigo-500/[0.1] transition-colors duration-700" />

              <div className="relative z-10 flex h-full gap-6 flex-col sm:flex-row">
                <div className="flex-1">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 mb-6 shadow-inner group-hover:bg-indigo-500 group-hover:text-white transition-colors duration-300 text-indigo-500">
                    <Building2 size={24} />
                  </div>
                  <h3 className="text-2xl font-bold tracking-tight text-foreground mb-3">
                    Multi-Boutiques natif.
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Gérez votre chaîne de magasins depuis un seul compte. Basculez de l'une à l'autre d'un clic, autorisez ou bloquez les transferts de stock avec une validation stricte en deux étapes.
                  </p>
                </div>

                {/* Shop switcher visual */}
                <div className="flex-1 space-y-3 flex flex-col justify-center">
                  {[
                    { name: "Menzah 6 (HQ)", active: true, stock: "1.2k art." },
                    { name: "La Marsa", active: false, stock: "840 art." },
                    { name: "Sousse", active: false, stock: "620 art." },
                  ].map((shop) => (
                    <div
                      key={shop.name}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm transition-all duration-300 ${shop.active
                        ? "border-indigo-500/40 bg-indigo-500/[0.08] text-indigo-700 dark:text-indigo-300 shadow-sm transform scale-105 origin-left"
                        : "border-border/60 bg-background text-muted-foreground group-hover:border-border"
                        }`}
                    >
                      <div
                        className={`w-2.5 h-2.5 rounded-full ${shop.active ? "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)]" : "bg-muted-foreground/30"
                          }`}
                      />
                      <span className="font-semibold">{shop.name}</span>
                      <span className="ml-auto text-[11px] font-mono opacity-60">
                        {shop.stock}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>

            {/* Feature 4: More features — spans 3 cols */}
            <FadeIn delay={0.4} direction="up" className="md:col-span-3 group relative rounded-3xl border border-border/60 bg-card p-8 sm:p-12 overflow-hidden hover:border-emerald-500/30 hover:shadow-2xl hover:shadow-emerald-500/10 transition-all duration-500">
              <div className="absolute bottom-0 right-0 w-80 h-80 bg-emerald-500/[0.03] rounded-full blur-[100px] group-hover:bg-emerald-500/[0.08] transition-colors duration-700" />

              <div className="relative z-10 flex flex-col justify-center h-full">
                <h3 className="text-2xl font-bold tracking-tight text-foreground mb-8">
                  La boîte à outils complète.
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[
                    { icon: Shield, color: "text-rose-500", bg: "bg-rose-500/10", label: "Rôles & Permissions", desc: "Verrouillez les droits des caissiers." },
                    { icon: BarChart3, color: "text-blue-500", bg: "bg-blue-500/10", label: "Analytiques", desc: "Suivez vos tendances de vente." },
                    { icon: Package, color: "text-amber-500", bg: "bg-amber-500/10", label: "Achats", desc: "Workflow complet BDC/BR/Factures." },
                    { icon: Star, color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Module SAV", desc: "Devis, réparations, et Kanban." },
                  ].map((feat) => (
                    <div key={feat.label} className="flex gap-4 items-start group/mini">
                      <div className={`w-10 h-10 rounded-xl ${feat.bg} flex items-center justify-center shrink-0 mt-0.5 group-hover/mini:scale-110 transition-transform`}>
                        <feat.icon size={18} className={feat.color} />
                      </div>
                      <div>
                        <div className="text-[14px] font-bold text-foreground/90">{feat.label}</div>
                        <div className="text-[12px] text-muted-foreground mt-1 leading-relaxed">{feat.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  PRICING                                               */}
      {/* ═══════════════════════════════════════════════════════ */}
      <section id="pricing" className="relative z-10 py-32 px-5 sm:px-8">
        <div className="mx-auto max-w-5xl">
          {/* Section header */}
          <FadeIn className="text-center mb-20">
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight">
              Investissez dans votre sérénité.
            </h2>
            <p className="mt-6 text-lg text-muted-foreground/90 max-w-2xl mx-auto font-medium">
              Deux plans transparents. Pas de frais cachés. Mises à jour incluses.
            </p>
          </FadeIn>

          {/* Pricing cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center max-w-4xl mx-auto">
            {/* Pro Plan — Highlighted */}
            <FadeIn delay={0.1} className="relative group md:-mr-4 z-20">
              <div className="absolute -inset-0.5 rounded-[2rem] bg-gradient-to-br from-purple-500 to-indigo-600 opacity-60 group-hover:opacity-100 blur-sm transition-opacity duration-500" />

              <div className="relative rounded-[2rem] bg-card p-10 h-full flex flex-col shadow-2xl">
                {/* Popular badge */}
                <div className="absolute -top-4 right-8 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg">
                  <Star size={12} fill="currentColor" />
                  <span className="text-[11px] font-bold uppercase tracking-widest">Le Choix Idéal</span>
                </div>

                <div className="mb-2 text-purple-500 font-bold tracking-widest uppercase text-sm">Plan Indépendant</div>
                <h3 className="text-3xl font-black text-foreground">Starter Pro</h3>
                <p className="text-sm text-muted-foreground mt-3 leading-relaxed">Parfait pour une boutique unique qui souhaite professionnaliser sa gestion de A à Z.</p>

                <div className="flex items-baseline gap-2 mt-8 mb-8">
                  <span className="text-5xl font-black text-foreground">49</span>
                  <span className="text-lg font-bold text-muted-foreground">TND</span>
                  <span className="text-sm font-medium text-muted-foreground/60">/ mois</span>
                </div>

                <button
                  onClick={() => navigate("/register")}
                  className="w-full py-4 rounded-xl text-[15px] font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-[0_10px_20px_-10px_rgba(99,102,241,0.5)] hover:shadow-[0_15px_25px_-10px_rgba(99,102,241,0.7)] transition-all transform hover:-translate-y-1"
                >
                  Essayer gratuitement 14 jours
                </button>

                <div className="mt-10 space-y-4 flex-1">
                  {[
                    "Gestion d'une (1) boutique",
                    "Abonnement Utilisateurs illimités",
                    "Suivi IMEI et Garanties",
                    "Interface de Vente 100% Clavier",
                    "Gestion SAV (Tickets)",
                    "Mises à jour automatiques incluses",
                  ].map((f) => (
                    <div key={f} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-purple-500/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={12} className="text-purple-500 font-bold" />
                      </div>
                      <span className="text-[14px] font-medium text-muted-foreground/90">{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>

            {/* Enterprise Plan */}
            <FadeIn delay={0.3} className="relative z-10 md:ml-4">
              <div className="rounded-[2rem] border-2 border-border/50 bg-card/60 backdrop-blur-md p-10 h-full flex flex-col hover:border-border transition-colors duration-500 shadow-xl">
                <div className="mb-2 text-indigo-500 font-bold tracking-widest uppercase text-sm">Plan Réseau</div>
                <h3 className="text-3xl font-black text-foreground">Enterprise</h3>
                <p className="text-sm text-muted-foreground mt-3 leading-relaxed">Pour les franchises et chaînes qui ont besoin de centralisation et de contrôle croisé.</p>

                <div className="flex items-baseline gap-2 mt-8 mb-8">
                  <span className="text-5xl font-black text-foreground">149</span>
                  <span className="text-lg font-bold text-muted-foreground">TND</span>
                  <span className="text-sm font-medium text-muted-foreground/60">/ mois</span>
                </div>

                <button
                  onClick={() => navigate("/register")}
                  className="w-full py-4 rounded-xl text-[15px] font-bold text-foreground border-2 border-border bg-background hover:bg-accent transition-all transform hover:-translate-y-1"
                >
                  Contacter un conseiller
                </button>

                <div className="mt-10 space-y-4 flex-1">
                  <div className="text-[13px] font-bold text-foreground pb-2">Tout du plan Starter Pro, plus :</div>
                  {[
                    "Boutiques multiples illimitées",
                    "Transferts de stock inter-sites",
                    "Super-Admin et Rôles Avancés",
                    "Reporting Consolidé",
                    "Bons de Commandes & Workflows d'Achat",
                    "Support Prioritaire (WhatsApp + Tel)",
                  ].map((f) => (
                    <div key={f} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-border/50 flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={12} className="text-muted-foreground font-bold" />
                      </div>
                      <span className="text-[14px] font-medium text-muted-foreground/80">{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  CTA / CONTACT                                         */}
      {/* ═══════════════════════════════════════════════════════ */}
      <section id="contact" className="relative z-10 py-24 px-5 sm:px-8 overflow-hidden">
        <FadeIn className="mx-auto max-w-4xl text-center">
          <div className="relative">
            {/* Background intense glow */}
            <div className="absolute inset-0 bg-gradient-to-r from-purple-600/[0.15] via-indigo-500/[0.1] to-blue-600/[0.15] rounded-[3rem] blur-3xl" />

            <div className="relative rounded-[3rem] border border-border/80 bg-card/60 backdrop-blur-2xl p-12 sm:p-20 shadow-2xl">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
                Le futur de votre point de vente{" "}
                <span className="bg-gradient-to-r from-purple-500 to-indigo-500 bg-clip-text text-transparent">
                  commence aujourd'hui.
                </span>
              </h2>
              <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto font-medium">
                Ne laissez plus l'opacité et les pertes matérielles ralentir votre croissance. Équipez-vous du meilleur logiciel pour la téléphonie en Tunisie.
              </p>
              <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={() => navigate("/register")}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-10 py-4 rounded-full text-[16px] font-bold text-white bg-foreground hover:bg-foreground/90 shadow-xl transition-all transform hover:-translate-y-1"
                >
                  <Zap size={18} fill="currentColor" />
                  Démarrer maintenant en 2 min
                </button>
                <a
                  href="mailto:contact@mahal.tn"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-[16px] font-bold text-muted-foreground bg-accent/50 hover:bg-accent border hover:text-foreground transition-all"
                >
                  Discuter avec nous
                </a>
              </div>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  FOOTER                                                */}
      {/* ═══════════════════════════════════════════════════════ */}
      <footer className="relative z-10 border-t border-border/40 py-12 px-5 sm:px-8 mt-12 bg-card/30">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-5 h-5 opacity-80" />
            <span className="text-[13px] font-bold text-foreground tracking-widest uppercase">Mahal Tn</span>
            <span className="text-[12px] text-muted-foreground font-medium ml-2">© {new Date().getFullYear()} Ignite Technologies. Tous droits réservés.</span>
          </div>
          <div className="flex items-center gap-8">
            {["Fonctionnalités", "Tarifs", "Contact"].map((l) => (
              <a key={l} href={`#${l.toLowerCase()}`} className="text-[13px] font-semibold text-muted-foreground/70 hover:text-foreground transition-colors">
                {l}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
