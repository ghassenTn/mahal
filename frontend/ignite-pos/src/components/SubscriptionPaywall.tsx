import { motion } from "framer-motion";
import {
  Lock,
  CheckCircle2,
  MessageCircle,
  Phone,
  Mail,
  ArrowRight,
  Shield,
  Database,
  Clock,
  Sparkles,
} from "lucide-react";

/**
 * Full-screen paywall overlay shown when the trial has expired.
 * The user can still see the app behind it (read-only) but cannot
 * create new data until they subscribe.
 */
export function SubscriptionPaywall({
  subscriptionStatus,
}: {
  subscriptionStatus: string;
}) {
  const isFrozen = subscriptionStatus === "frozen";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-xl"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-lg mx-4"
      >
        <div className="relative overflow-hidden rounded-[2rem] bg-card/80 backdrop-blur-xl border border-border/50 shadow-2xl shadow-black/20 p-8 sm:p-10">
          {/* Glow effect */}
          <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[200px] h-[200px] bg-destructive/5 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />

          <div className="relative z-10">
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 rounded-[1.5rem] bg-destructive/10 flex items-center justify-center border border-destructive/20 shadow-lg">
                <Lock size={36} className="text-destructive" />
              </div>
            </div>

            {/* Title */}
            <h1 className="text-2xl sm:text-3xl font-black text-foreground text-center tracking-tight mb-3">
              {isFrozen
                ? "Compte gelé"
                : "Votre essai gratuit est terminé"}
            </h1>

            <p className="text-[15px] text-muted-foreground text-center mb-8 max-w-sm mx-auto leading-relaxed">
              {isFrozen
                ? "Votre compte est gelé. Activez votre abonnement pour récupérer l'accès à vos données avant leur suppression."
                : "Choisissez un plan pour continuer à créer des factures, gérer votre stock et développer votre activité."}
            </p>

            {/* Data safety notice */}
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 mb-8">
              <Shield size={20} className="text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-emerald-500 mb-1">
                  Vos données sont en sécurité
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Toutes vos factures, produits et historique sont conservés. Vous
                  pouvez toujours consulter et télécharger vos documents existants.
                </p>
              </div>
            </div>

            {/* Features included */}
            <div className="space-y-3 mb-8">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Ce qui est inclus dans votre plan
              </p>
              {[
                "Gestion complète du stock (IMEI)",
                "Facturation & Bons de commande",
                "Point de vente (POS)",
                "Comptes caissiers illimités",
                "Support technique prioritaire",
                "Mises à jour gratuites",
              ].map((f) => (
                <div key={f} className="flex items-center gap-3">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                  <span className="text-sm text-muted-foreground">{f}</span>
                </div>
              ))}
            </div>

            {/* CTA: Contact Us */}
            <div className="space-y-3">
              <a
                href="https://wa.me/21600000000?text=Bonjour%2C%20je%20souhaite%20activer%20mon%20abonnement%20GSM%20OS"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-[1.25rem] text-[15px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 hover:-translate-y-0.5 transform-gpu active:scale-95"
              >
                <MessageCircle size={18} />
                Contactez-nous via WhatsApp
                <ArrowRight size={16} />
              </a>

              <div className="flex items-center gap-3 justify-center">
                <a
                  href="tel:+21600000000"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <Phone size={14} />
                  Appelez-nous
                </a>
                <span className="text-muted-foreground/30">•</span>
                <a
                  href="mailto:contact@gsmos.tn"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <Mail size={14} />
                  Email
                </a>
              </div>
            </div>

            {/* Frozen notice */}
            {isFrozen && (
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 mt-6">
                <Clock size={20} className="text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-500 mb-1">
                    Délai de conservation
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Nous conserverons vos données pendant 90 jours au cas où vous
                    changeriez d'avis. Après ce délai, elles seront supprimées
                    définitivement.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
