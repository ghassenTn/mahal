import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useShopUsers } from "@/hooks/use-users";
import {
  Rocket,
  Users,
  CreditCard,
  Settings,
  Package,
  Activity,
  Plus,
} from "lucide-react";

export default function OverviewPage() {
  const { user } = useAuth();
  const { data: members = [] } = useShopUsers();
  const navigate = useNavigate();

  const isOwner = user?.role === "owner";
  const activeMembers = useMemo(() => members.filter((m) => m.is_active).length, [members]);

  return (
    <div className="w-full space-y-10">

      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Vue d'ensemble</h1>
          <p className="text-[14px] text-muted-foreground mt-1.5">
            Gérez vos opérations, vos équipes et l'activité de {user?.shop_name || "votre boutique"}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isOwner && (
            <button
              onClick={() => navigate("/workspace/users")}
              className="h-[36px] inline-flex items-center justify-center gap-2 px-4 rounded-lg text-[13px] font-semibold text-foreground bg-background border border-border hover:bg-muted transition-colors shadow-sm"
            >
              <Plus size={16} className="text-muted-foreground" />
              Inviter un membre
            </button>
          )}
          <button
            onClick={() => navigate("/pos")}
            className="h-[36px] inline-flex items-center justify-center gap-2 px-4 rounded-lg text-[13px] font-semibold text-background bg-foreground hover:bg-foreground/90 transition-colors shadow-sm"
          >
            <Rocket size={16} />
            Lancer le POS
          </button>
        </div>
      </div>

      <hr className="border-border" />

      {/* ── Quick Stats Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard
          icon={<Users size={18} className="text-muted-foreground" />}
          label="Équipe de vente"
          value={`${activeMembers} membre${activeMembers > 1 ? "s" : ""}`}
          subtitle="Comptes actifs"
          onClick={() => navigate("/workspace/users")}
        />
        <StatCard
          icon={<Package size={18} className="text-muted-foreground" />}
          label="Inventaire & Stock"
          value="Opérationnel"
          subtitle="Catalogue prêt"
          onClick={() => navigate("/pos")}
        />
        <StatCard
          icon={<Activity size={18} className="text-muted-foreground" />}
          label="Statut Licence"
          value="Ignite Pro"
          subtitle="Abonnement Actif"
          onClick={() => navigate("/workspace/billing")}
        />
      </div>

      <hr className="border-border" />

      {/* ── Quick Links Area ── */}
      <div>
        <h2 className="text-[15px] font-semibold text-foreground tracking-tight mb-4">Miam raccourcis</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <QuickLinkCard
            icon={<Users size={18} className="text-foreground" />}
            title="Membres"
            description="Gérez les accès et les rôles de votre équipe."
            onClick={() => navigate("/workspace/users")}
          />
          <QuickLinkCard
            icon={<CreditCard size={18} className="text-foreground" />}
            title="Facturation"
            description="Consultez vos reçus et votre abonnement."
            onClick={() => navigate("/workspace/billing")}
          />
          <QuickLinkCard
            icon={<Settings size={18} className="text-foreground" />}
            title="Paramètres"
            description="Configurez l'identité et les taxes."
            onClick={() => navigate("/workspace/settings")}
          />
        </div>
      </div>
    </div>
  );
}

// ── Components ──

function StatCard({
  icon,
  label,
  value,
  subtitle,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="group cursor-pointer rounded-[12px] bg-card border border-border p-5 pb-6 shadow-sm hover:border-muted-foreground/30 transition-colors flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-[13px] font-semibold text-muted-foreground tracking-tight">{label}</p>
        <div className="w-8 h-8 rounded-md flex items-center justify-center border border-border bg-muted/50 shrink-0">
          {icon}
        </div>
      </div>
      <div>
        <h3 className="text-2xl font-bold text-foreground tracking-tight mb-1">{value}</h3>
        <p className="text-[13px] font-medium text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function QuickLinkCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="group flex flex-col items-start p-5 rounded-[12px] bg-card border border-border hover:border-muted-foreground/30 transition-colors cursor-pointer shadow-sm"
    >
      <div className="w-9 h-9 rounded-[8px] bg-muted/50 border border-border flex items-center justify-center mb-4 transition-colors">
        {icon}
      </div>
      <h4 className="text-[14px] font-semibold text-foreground mb-1 group-hover:underline decoration-muted-foreground underline-offset-4">{title}</h4>
      <p className="text-[13px] text-muted-foreground">{description}</p>
    </div>
  );
}
