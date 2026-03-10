import { useCanCreate } from "@/hooks/use-subscription";
import { Clock, AlertTriangle, Lock, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

/**
 * Sticky banner shown at the top of the app during trial or when expired.
 * - During trial: shows days remaining + upgrade CTA
 * - When expired/frozen: shows urgent message + upgrade CTA
 */
export function TrialBanner() {
  const { canCreate, subscriptionStatus, trialDaysRemaining, isExpired } =
    useCanCreate();
  const navigate = useNavigate();

  // Don't show for active subscribers
  if (subscriptionStatus === "active") return null;

  // Trial — show countdown
  if (subscriptionStatus === "trial" && !isExpired) {
    const urgent = trialDaysRemaining <= 4;
    return (
      <div
        className={`
          relative z-50 flex items-center justify-center gap-3 px-4 py-2.5
          text-sm font-medium transition-colors
          ${
            urgent
              ? "bg-amber-500/15 text-amber-400 border-b border-amber-500/20"
              : "bg-primary/10 text-primary border-b border-primary/20"
          }
        `}
      >
        <Clock size={16} className="shrink-0" />
        <span>
          Il vous reste{" "}
          <strong className="font-bold">
            {trialDaysRemaining} jour{trialDaysRemaining !== 1 ? "s" : ""}
          </strong>{" "}
          d'essai gratuit.
        </span>
        <button
          onClick={() => navigate("/workspace/billing")}
          className={`
            inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-xs font-bold
            transition-all hover:-translate-y-0.5 transform-gpu active:scale-95
            ${
              urgent
                ? "bg-amber-500 text-white hover:bg-amber-600"
                : "bg-primary text-white hover:bg-primary/90"
            }
          `}
        >
          Mettre à niveau
          <ArrowRight size={12} />
        </button>
      </div>
    );
  }

  // Expired or Frozen — show blocking banner
  if (isExpired) {
    const isFrozen = subscriptionStatus === "frozen";
    return (
      <div className="relative z-50 flex items-center justify-center gap-3 px-4 py-3 bg-destructive/15 text-destructive border-b border-destructive/20 text-sm font-medium">
        {isFrozen ? (
          <Lock size={16} className="shrink-0" />
        ) : (
          <AlertTriangle size={16} className="shrink-0" />
        )}
        <span>
          {isFrozen
            ? "Votre compte est gelé. Vos données seront supprimées sous 90 jours."
            : "Votre essai gratuit est terminé. Activez votre abonnement pour continuer."}
        </span>
        <button
          onClick={() => navigate("/workspace/billing")}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-destructive text-white hover:bg-destructive/90 transition-all hover:-translate-y-0.5 transform-gpu active:scale-95"
        >
          Activer mon abonnement
          <ArrowRight size={12} />
        </button>
      </div>
    );
  }

  return null;
}
