import {
  Sparkles,
  Calendar,
  Clock,
  AlertTriangle,
  Lock,
  MessageCircle,
  Phone,
  Mail,
  Shield,
  ArrowUpRight,
} from "lucide-react";
import { useSubscription } from "@/hooks/use-subscription";
import { useAuth } from "@/hooks/use-auth";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: typeof Sparkles; bg: string; badgeCls: string }
> = {
  trial: {
    label: "Essai gratuit",
    color: "text-primary",
    icon: Clock,
    bg: "bg-primary/10 border-primary/20",
    badgeCls: "bg-primary text-primary-foreground",
  },
  active: {
    label: "Abonnement Actif",
    color: "text-emerald-600 dark:text-emerald-400",
    icon: Sparkles,
    bg: "bg-emerald-500/10 border-emerald-500/20",
    badgeCls: "bg-emerald-500 text-white",
  },
  expired: {
    label: "Abonnement Expiré",
    color: "text-destructive",
    icon: AlertTriangle,
    bg: "bg-destructive/10 border-destructive/20",
    badgeCls: "bg-destructive text-destructive-foreground",
  },
  frozen: {
    label: "Compte Gelé",
    color: "text-amber-600 dark:text-amber-500",
    icon: Lock,
    bg: "bg-amber-500/10 border-amber-500/20",
    badgeCls: "bg-amber-500 text-white",
  },
};

export default function BillingPage() {
  const { data: subscription } = useSubscription();
  const { user } = useAuth();

  const status = subscription?.subscription_status ?? user?.subscription_status ?? "trial";
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.trial;
  const StatusIcon = config.icon;
  const trialDaysRemaining = subscription?.trial_days_remaining ?? user?.trial_days_remaining ?? 0;
  const canCreate = subscription?.can_create_data ?? user?.can_create_data ?? true;
  const trialEnd = subscription?.trial_end ? new Date(subscription.trial_end) : null;

  const isExpiredOrFrozen = status === "expired" || status === "frozen";

  return (
    <div className="w-full space-y-10">

      {/* ── Header ── */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Facturation & Abonnement</h1>
        <p className="text-[14px] text-muted-foreground mt-1.5">
          Gérez votre forfait de point de vente, vos quotas et l'historique de vos paiements.
        </p>
      </div>

      <hr className="border-border" />

      {/* ── Section: Current Plan ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Forfait Actuel</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Votre espace utilise la version Pro. Vérifiez ici le statut actuel de votre licence et de votre accès aux données.
          </p>
        </div>

        <div className="bg-card border border-border rounded-[12px] shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 sm:p-6 pb-8">
            <div className="flex items-start justify-between gap-4 mb-8">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-[10px] flex items-center justify-center border shrink-0 ${config.bg}`}>
                  <StatusIcon size={22} className={config.color} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="text-lg font-bold tracking-tight text-foreground">Ignite POS Pro</h2>
                    <span className={`inline-flex items-center px-2 h-5 rounded-[4px] text-[10px] font-bold uppercase tracking-wider ${config.badgeCls}`}>
                      {config.label}
                    </span>
                  </div>
                  <p className="text-[13px] text-muted-foreground font-medium">
                    {status === "trial"
                      ? `${trialDaysRemaining} jour${trialDaysRemaining !== 1 ? "s" : ""} restant${trialDaysRemaining !== 1 ? "s" : ""} d'essai gratuit.`
                      : status === "active"
                        ? "Licence valide et à jour. Aucune action requise."
                        : status === "frozen"
                          ? "Payement en attente. Accès en lecture seule limité."
                          : "La période d'essai est échue. Veuillez activer votre licence."}
                  </p>
                </div>
              </div>
            </div>

            {status === "trial" && (
              <div className="mb-8 overflow-hidden rounded-[8px] border border-border bg-muted/30">
                <div className="p-4">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-foreground mb-3">
                    <span>Progression de la période d'évaluation</span>
                    <span>{14 - trialDaysRemaining} / 14 Jours</span>
                  </div>
                  <div className="h-1.5 bg-border rounded-full overflow-hidden w-full">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${trialDaysRemaining <= 4 ? "bg-amber-500" : "bg-primary"}`}
                      style={{ width: `${((14 - trialDaysRemaining) / 14) * 100}%` }}
                    />
                  </div>
                  {trialEnd && (
                    <div className="mt-3 text-[12px] font-medium text-muted-foreground flex items-center gap-1.5">
                      <Clock size={12} className="opacity-70" />
                      Expire le {trialEnd.toLocaleDateString("fr-TN", { day: "2-digit", month: "long", year: "numeric" })}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-[13px] font-semibold text-foreground mb-3">Capacités de l'espace :</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6">
                <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                  <span className="text-[13px] text-muted-foreground">Création de données</span>
                  <span className={`text-[12px] font-bold ${canCreate ? "text-emerald-600" : "text-destructive"}`}>
                    {canCreate ? "Autorisé" : "Bloqué"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                  <span className="text-[13px] text-muted-foreground">Facturation Périodique</span>
                  <span className="text-[12px] font-bold text-foreground">Mensuelle</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                  <span className="text-[13px] text-muted-foreground">Comptes Employés</span>
                  <span className="text-[12px] font-bold text-foreground">Illimités</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                  <span className="text-[13px] text-muted-foreground">Support & Mises à jour</span>
                  <span className="text-[12px] font-bold text-emerald-600">Inclus</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-muted/40 border-t border-border p-4 sm:px-6 flex flex-col sm:flex-row items-center gap-4 justify-between">
            {isExpiredOrFrozen || status === "trial" ? (
              <>
                <p className="text-[13px] text-muted-foreground font-medium">Pour activer ou renouveler votre licence :</p>
                <a
                  href="https://wa.me/21600000000?text=Bonjour,%20je%20souhaite%20activer%20mon%20abonnement"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto h-[36px] flex items-center justify-center gap-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold transition-colors shadow-sm"
                >
                  <MessageCircle size={16} /> Contacter le Service Commercial
                </a>
              </>
            ) : (
              <>
                <p className="text-[13px] text-muted-foreground font-medium">Votre compte est parfaitement en règle.</p>
                <button className="h-[36px] px-4 rounded-lg bg-background border border-border text-[13px] font-semibold text-foreground hover:bg-muted transition-colors shadow-sm">
                  Gérer l'historique
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {isExpiredOrFrozen && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-[12px] p-5 flex items-start gap-4">
          <Shield size={20} className="text-emerald-700 dark:text-emerald-500 mt-0.5 shrink-0" />
          <div>
            <h4 className="text-[14px] font-semibold text-emerald-800 dark:text-emerald-400 mb-1">Protection des Données</h4>
            <p className="text-[13px] text-emerald-700/90 dark:text-emerald-500/90 leading-relaxed max-w-4xl">
              Vos données de facturation (produits, stocks, historiques, reçus) sont conservées en toute sécurité sur nos serveurs.
              Vous conservez un accès en lecture seule pour consulter vos documents existants. L'activation de votre abonnement rétablira immédiatement l'accès complet à la création.
              {status === "frozen" && " (Conservation garantie pendant 90 jours après expiration du paiement)"}
            </p>
          </div>
        </div>
      )}

      <hr className="border-border" />

      {/* ── Section: Support & Contact ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Aide & Contact</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Obtenez de l'aide concernant le logiciel, la facturation ou la configuration de votre matériel.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <a
            href="https://wa.me/21600000000"
            target="_blank"
            rel="noopener noreferrer"
            className="group p-5 rounded-[12px] border border-border bg-card hover:bg-muted/40 transition-colors flex flex-col justify-between"
          >
            <div className="w-10 h-10 rounded-[8px] bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 mb-4">
              <MessageCircle size={18} className="text-emerald-600" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[14px] font-semibold text-foreground group-hover:text-emerald-600 transition-colors">WhatsApp</span>
                <ArrowUpRight size={14} className="text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:text-emerald-600 transition-all -translate-y-1 group-hover:translate-y-0" />
              </div>
              <span className="text-[12px] text-muted-foreground font-medium">Réponse rapide</span>
            </div>
          </a>

          <a
            href="tel:+21600000000"
            className="group p-5 rounded-[12px] border border-border bg-card hover:bg-muted/40 transition-colors flex flex-col justify-between"
          >
            <div className="w-10 h-10 rounded-[8px] bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mb-4">
              <Phone size={18} className="text-primary" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[14px] font-semibold text-foreground group-hover:text-primary transition-colors">Téléphone</span>
                <ArrowUpRight size={14} className="text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:text-primary transition-all -translate-y-1 group-hover:translate-y-0" />
              </div>
              <span className="text-[12px] text-muted-foreground font-medium">Lun-Sam, 9h-18h</span>
            </div>
          </a>

          <a
            href="mailto:contact@gsmos.tn"
            className="group p-5 rounded-[12px] border border-border bg-card hover:bg-muted/40 transition-colors flex flex-col justify-between"
          >
            <div className="w-10 h-10 rounded-[8px] bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0 mb-4">
              <Mail size={18} className="text-indigo-500" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[14px] font-semibold text-foreground group-hover:text-indigo-500 transition-colors">Email</span>
                <ArrowUpRight size={14} className="text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:text-indigo-500 transition-all -translate-y-1 group-hover:translate-y-0" />
              </div>
              <span className="text-[12px] text-muted-foreground font-medium">contact@gsmos.tn</span>
            </div>
          </a>
        </div>
      </section>

    </div>
  );
}
