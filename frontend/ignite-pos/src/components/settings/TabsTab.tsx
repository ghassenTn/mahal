/**
 * TabsTab — Toggle for the browser-like tabs setting.
 */
import { PanelTop, CheckCircle2, RectangleHorizontal } from "lucide-react";

interface TabsTabProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function TabsTab({ enabled, onChange }: TabsTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4">
        {/* Enabled */}
        <button
          onClick={() => onChange(true)}
          className={`relative text-left p-5 rounded-xl border transition-all shadow-sm ${
            enabled
              ? "border-primary bg-blue-50/30 dark:bg-blue-900/20 ring-1 ring-primary/20"
              : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
          }`}
        >
          {enabled && (
            <CheckCircle2 className="absolute top-4 right-4 text-primary" size={18} />
          )}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <PanelTop size={16} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Activé</h3>
                <p className="text-xs text-neutral-500 leading-relaxed mt-0.5">
                  Afficher les onglets ouverts sous la barre de navigation
                </p>
              </div>
            </div>
            {/* Preview */}
            <div className="mt-3 p-3 rounded-lg bg-neutral-100/50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/50">
              <div className="flex items-center gap-0.5">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary/10 border border-primary/20 text-primary text-[10px] font-medium">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Point de vente
                  <span className="ml-1 opacity-40 text-[8px]">×</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-neutral-400 text-[10px]">
                  <div className="w-1.5 h-1.5 rounded-full bg-neutral-300 dark:bg-neutral-600" />
                  Catalogue
                  <span className="ml-1 opacity-40 text-[8px]">×</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-neutral-400 text-[10px]">
                  <div className="w-1.5 h-1.5 rounded-full bg-neutral-300 dark:bg-neutral-600" />
                  Stock
                  <span className="ml-1 opacity-40 text-[8px]">×</span>
                </div>
              </div>
            </div>
            <ul className="text-xs text-neutral-500 space-y-1 leading-relaxed mt-2">
              <li>• Navigation rapide entre pages ouvertes</li>
              <li>• Fermer les onglets non utilisés avec ×</li>
              <li>• Similaire aux onglets de navigateur</li>
            </ul>
          </div>
        </button>

        {/* Disabled */}
        <button
          onClick={() => onChange(false)}
          className={`relative text-left p-5 rounded-xl border transition-all shadow-sm ${
            !enabled
              ? "border-primary bg-blue-50/30 dark:bg-blue-900/20 ring-1 ring-primary/20"
              : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
          }`}
        >
          {!enabled && (
            <CheckCircle2 className="absolute top-4 right-4 text-primary" size={18} />
          )}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-neutral-200/60 dark:bg-neutral-700/50 flex items-center justify-center text-neutral-500">
                <RectangleHorizontal size={16} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Désactivé</h3>
                <p className="text-xs text-neutral-500 leading-relaxed mt-0.5">
                  Navigation classique via la barre latérale uniquement
                </p>
              </div>
            </div>
            <ul className="text-xs text-neutral-500 space-y-1 leading-relaxed mt-2">
              <li>• Interface plus épurée</li>
              <li>• Navigation uniquement via le menu latéral</li>
            </ul>
          </div>
        </button>
      </div>
    </div>
  );
}
