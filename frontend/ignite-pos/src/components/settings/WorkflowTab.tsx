/**
 * WorkflowTab — Purchase workflow settings (simplified vs classic ERP).
 */
import { CheckCircle2, ArrowRight } from "lucide-react";
import type { PurchaseWorkflow } from "@/hooks/use-settings";

interface WorkflowTabProps {
  workflow: PurchaseWorkflow;
  onChange: (wf: PurchaseWorkflow) => void;
}

export function WorkflowTab({ workflow, onChange }: WorkflowTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4">
        {/* Simplified Card */}
        <button
          onClick={() => onChange("simplified")}
          className={`relative text-left p-5 rounded-xl border transition-all shadow-sm ${
            workflow === "simplified"
              ? "border-primary bg-blue-50/30 dark:bg-blue-900/20 ring-1 ring-primary/20"
              : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
          }`}
        >
          {workflow === "simplified" && (
            <CheckCircle2 className="absolute top-4 right-4 text-primary" size={18} />
          )}
          <div className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Simplifié</h3>
              <p className="text-xs text-neutral-500 leading-relaxed mt-0.5">
                Rapide en 3 étapes, idéal pour les petites structures
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Brouillon</span>
              <ArrowRight size={12} className="text-neutral-400" />
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Validé</span>
              <ArrowRight size={12} className="text-neutral-400" />
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Payé</span>
            </div>
            <ul className="text-xs text-neutral-500 space-y-1 leading-relaxed mt-2">
              <li>• Stock ajouté à la validation</li>
              <li>• Un seul document par achat</li>
              <li>• Simple et rapide</li>
            </ul>
          </div>
        </button>

        {/* Classic ERP Card */}
        <button
          onClick={() => onChange("classic")}
          className={`relative text-left p-5 rounded-xl border transition-all shadow-sm ${
            workflow === "classic"
              ? "border-primary bg-blue-50/30 dark:bg-blue-900/20 ring-1 ring-primary/20"
              : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
          }`}
        >
          {workflow === "classic" && (
            <CheckCircle2 className="absolute top-4 right-4 text-primary" size={18} />
          )}
          <div className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Classique ERP</h3>
              <p className="text-xs text-neutral-500 leading-relaxed mt-0.5">
                Séparation commande / réception / facture
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Commande</span>
              <ArrowRight size={12} className="text-neutral-400" />
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Réception</span>
              <ArrowRight size={12} className="text-neutral-400" />
              <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">Facture</span>
            </div>
            <ul className="text-xs text-neutral-500 space-y-1 leading-relaxed mt-2">
              <li>• Stock ajouté à la réception</li>
              <li>• Réceptions partielles</li>
              <li>• Traçabilité complète</li>
            </ul>
          </div>
        </button>
      </div>
    </div>
  );
}
