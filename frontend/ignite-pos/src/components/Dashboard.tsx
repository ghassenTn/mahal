import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ShoppingCart,
  Package,
  Users,
  Banknote,
  CreditCard,
  Smartphone,
  Receipt,
  Clock,
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  Activity,
  PieChart as PieChartIcon
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useDashboard } from "@/hooks/use-dashboard";

// ---------------------------------------------------------------------------
// Config & Helpers
// ---------------------------------------------------------------------------
const fmtDT = (n: number) => `${n.toLocaleString("fr-TN")} DT`;

const PAYMENT_META: Record<string, { icon: typeof Banknote; label: string; bg: string; text: string; hex: string }> = {
  Cash: { icon: Banknote, label: "Cash", bg: "bg-emerald-500/15", text: "text-emerald-600", hex: "#10b981" },
  Carte: { icon: CreditCard, label: "Carte", bg: "bg-blue-500/15", text: "text-blue-600", hex: "#3b82f6" },
  Facilité: { icon: Clock, label: "Facilité", bg: "bg-amber-500/15", text: "text-amber-600", hex: "#f59e0b" },
  Chèque: { icon: Receipt, label: "Chèque", bg: "bg-violet-500/15", text: "text-violet-600", hex: "#8b5cf6" },
  Mobile: { icon: Smartphone, label: "Mobile", bg: "bg-cyan-500/15", text: "text-cyan-600", hex: "#06b6d4" },
  Remboursement: { icon: RotateCcw, label: "Remboursement", bg: "bg-red-500/15", text: "text-red-600", hex: "#ef4444" },
  Avoir: { icon: Receipt, label: "Avoir", bg: "bg-fuchsia-500/15", text: "text-fuchsia-600", hex: "#d946ef" },
};

const DEFAULT_HEX = "#94a3b8";

// ---------------------------------------------------------------------------
// Framer Motion Variants
// ---------------------------------------------------------------------------
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

// ---------------------------------------------------------------------------
// Custom Tooltips for Recharts
// ---------------------------------------------------------------------------
const CustomAreaTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card/35 border border-border shadow-xl rounded-xl p-3 animate-in fade-in zoom-in-95 duration-200">
        <p className="text-xs text-muted-foreground mb-1 font-medium">{label}</p>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary" />
          <p className="text-sm font-bold text-foreground">
            {fmtDT(payload[0].value)}
          </p>
        </div>
      </div>
    );
  }
  return null;
};

const CustomPieTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-card border border-border shadow-xl rounded-xl p-3 animate-in fade-in zoom-in-95 duration-200 flex items-center gap-3">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: data.fill }} />
        <div>
          <p className="text-xs text-muted-foreground font-medium">{data.name}</p>
          <p className="text-sm font-bold text-foreground pt-0.5">{fmtDT(data.value)}</p>
        </div>
      </div>
    );
  }
  return null;
};

// ---------------------------------------------------------------------------
// Mini Components
// ---------------------------------------------------------------------------
function DeltaBadge({ pct }: { pct: number }) {
  if (pct > 0)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-[11px] font-bold tracking-wide">
        <TrendingUp size={12} strokeWidth={2.5} />+{pct.toFixed(1)}%
      </span>
    );
  if (pct < 0)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-500/10 text-red-600 text-[11px] font-bold tracking-wide">
        <TrendingDown size={12} strokeWidth={2.5} />{pct.toFixed(1)}%
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-500/10 text-slate-500 text-[11px] font-bold tracking-wide">
      <Minus size={12} strokeWidth={2.5} />0%
    </span>
  );
}

function MethodBadge({ method }: { method: string }) {
  const meta = PAYMENT_META[method];
  if (!meta) return <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md">{method}</span>;
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium ${meta.bg} ${meta.text}`}>
      <Icon size={12} />
      {meta.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Skeletons
// ---------------------------------------------------------------------------
function Sk({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className ?? ""}`} />;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <Sk className="w-10 h-10 rounded-xl" />
              <Sk className="w-16 h-6 rounded-full" />
            </div>
            <Sk className="w-24 h-4 mb-2" />
            <Sk className="w-32 h-8" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <Sk className="w-48 h-5 mb-8" />
          <Sk className="h-[260px] w-full" />
        </div>
        <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-sm">
          <Sk className="w-32 h-5 mb-8" />
          <Sk className="h-[260px] w-full rounded-full max-w-[260px] mx-auto" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Dashboard
// ---------------------------------------------------------------------------
export function Dashboard({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const { data, isLoading, isError, error } = useDashboard();

  const kpis = useMemo(() => {
    if (!data) return [];
    return [
      {
        label: "Ventes du jour",
        value: fmtDT(Number(data.sales_today.value)),
        delta: data.sales_today.delta_pct,
        icon: ShoppingCart,
        color: "text-primary",
        bg: "bg-primary/10",
      },
      {
        label: "Articles vendus",
        value: String(data.items_sold_today.value),
        delta: data.items_sold_today.delta_pct,
        icon: Package,
        color: "text-emerald-600",
        bg: "bg-emerald-500/10",
      },
      {
        label: "Nouveaux clients",
        value: String(data.new_customers_today.value),
        delta: data.new_customers_today.delta_pct,
        icon: Users,
        color: "text-blue-600",
        bg: "bg-blue-500/10",
      },
    ];
  }, [data]);

  if (isLoading) return <DashboardSkeleton />;

  if (isError) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 flex items-start gap-4">
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500/20 shrink-0">
          <AlertTriangle size={20} className="text-red-600" />
        </div>
        <div>
          <h3 className="text-red-700 font-semibold text-lg">Erreur de chargement</h3>
          <p className="text-red-600/80 mt-1">
            {(error as Error)?.message ?? "Impossible de récupérer les données du tableau de bord."}
          </p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // Prepare chart data
  const areaChartData = data.weekly_chart.map((d) => ({
    name: d.date,
    total: Number(d.ventes),
  }));

  const pieChartData = data.payment_breakdown.map((p) => ({
    name: p.method,
    value: Number(p.total),
    fill: PAYMENT_META[p.method]?.hex || DEFAULT_HEX,
  }));

  return (
    <motion.div
      className="space-y-6 pb-8"
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* ── Header ── */}
      {!hideTitle && (
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Vue d'ensemble</h1>
            <p className="text-sm text-muted-foreground mt-1">Voici ce qui se passe dans votre boutique aujourd'hui.</p>
          </div>
        </motion.div>
      )}

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              variants={itemVariants}
              key={kpi.label}
              className="group bg-card border border-border/60 hover:border-primary/30 rounded-2xl p-5 shadow-sm transition-all duration-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${kpi.bg} ${kpi.color}`}>
                  <Icon size={20} strokeWidth={2} />
                </div>
                <DeltaBadge pct={kpi.delta} />
              </div>
              <div>
                <p className="text-[13px] font-medium text-muted-foreground mb-1">{kpi.label}</p>
                <div className="flex items-baseline gap-2">
                  <h2 className="text-3xl font-extrabold text-foreground tracking-tight">{kpi.value}</h2>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* Area Chart */}
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card border border-border/60 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Activity size={18} className="text-primary" />
              Évolution des ventes
            </div>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground">
              7 derniers jours
            </span>
          </div>

          <div className="flex-1 min-h-[280px] w-full">
            {areaChartData.every((d) => d.total === 0) ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-3">
                <Activity size={32} className="opacity-20" />
                <p className="text-sm">Aucune donnée disponible</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={areaChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} 
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                    tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                  />
                  <Tooltip content={<CustomAreaTooltip />} cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1, strokeDasharray: "4 4" }} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="hsl(var(--primary))"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorTotal)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </motion.div>

        {/* Donut Chart */}
        <motion.div variants={itemVariants} className="bg-card border border-border/60 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <PieChartIcon size={18} className="text-primary" />
              Répartition paiements
            </div>
          </div>

          <div className="flex-1 w-full flex flex-col">
            {pieChartData.length === 0 || pieChartData.every((d) => d.value === 0) ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
                <PieChartIcon size={32} className="opacity-20" />
                <p className="text-sm">Aucun paiement</p>
              </div>
            ) : (
              <>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip content={<CustomPieTooltip />} />
                      <Pie
                        data={pieChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        animationDuration={1500}
                        stroke="none"
                      >
                        {pieChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                
                {/* Custom Legend */}
                <div className="mt-4 space-y-2.5">
                  {pieChartData.sort((a,b) => b.value - a.value).map((entry) => (
                     <div key={entry.name} className="flex items-center justify-between text-sm">
                       <div className="flex items-center gap-2">
                         <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.fill }} />
                         <span className="text-muted-foreground">{entry.name}</span>
                       </div>
                       <span className="font-semibold text-foreground">{fmtDT(entry.value)}</span>
                     </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* ── Recent Sales Table ── */}
      <motion.div variants={itemVariants} className="bg-card border border-border/60 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between bg-card">
          <h3 className="font-semibold text-foreground">Dernières ventes</h3>
          <button className="text-xs font-medium text-primary hover:text-primary/80 flex items-center gap-1 transition-colors">
            Voir tout <ArrowRight size={14} />
          </button>
        </div>

        {data.recent_sales.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
              <ShoppingCart size={24} className="opacity-40" />
            </div>
            <p className="text-sm">Aucune vente enregistrée aujourd'hui</p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/60 bg-muted/20">
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium">Heure</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium">Facture</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium">Produit</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium">Client</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium">Méthode</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground font-medium text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.recent_sales.map((sale) => (
                  <tr key={sale.invoice_number} className="group hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-sm text-muted-foreground font-medium">{sale.time}</span>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <span className="inline-flex px-2 py-1 rounded bg-secondary text-secondary-foreground font-mono text-xs">
                        {sale.invoice_number}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <p className="text-sm font-medium text-foreground line-clamp-1">{sale.product}</p>
                    </td>
                    <td className="px-5 py-3.5 align-middle">
                      <span className="text-sm text-foreground">{sale.customer}</span>
                    </td>
                    <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                      <MethodBadge method={sale.method} />
                    </td>
                    <td className="px-5 py-3.5 align-middle text-right">
                      <span className="text-sm font-bold text-foreground">
                        {fmtDT(Number(sale.amount))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
