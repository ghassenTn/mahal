/**
 * PaymentTab — Active payment methods settings.
 */
import { CreditCard } from "lucide-react";
import {
  ALL_PAYMENT_METHODS,
  type PaymentMethodKey,
} from "@/hooks/use-settings";

interface PaymentTabProps {
  activeMethods: PaymentMethodKey[];
  onChange: (methods: PaymentMethodKey[]) => void;
}

export function PaymentTab({ activeMethods, onChange }: PaymentTabProps) {
  const toggleMethod = (key: PaymentMethodKey) => {
    if (key === "cash") return; // cash always on
    onChange(
      activeMethods.includes(key)
        ? activeMethods.filter((k) => k !== key)
        : [...activeMethods, key],
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3">
        {ALL_PAYMENT_METHODS.map((m) => {
          const isActive = activeMethods.includes(m.key);
          const isLocked = m.alwaysActive;
          return (
            <div
              key={m.key}
              className={`flex items-center justify-between p-4 rounded-xl border transition-all shadow-sm ${
                isActive
                  ? "border-primary bg-blue-50/30 dark:bg-blue-900/20 ring-1 ring-primary/20"
                  : "bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  isActive ? "bg-white dark:bg-neutral-800 shadow-sm" : "bg-neutral-50 dark:bg-neutral-800"
                }`}>
                  <span className="text-xl">{m.icon}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{m.label}</span>
                    {isLocked && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md shrink-0">
                        requis
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {isActive ? "Activé" : "Désactivé"}
                  </p>
                </div>
              </div>

              {/* Toggle */}
              <button
                type="button"
                onClick={() => toggleMethod(m.key)}
                disabled={isLocked}
                className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ml-2 ${
                  isActive ? "bg-primary" : "bg-neutral-300 dark:bg-neutral-700"
                } ${isLocked ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    isActive ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
