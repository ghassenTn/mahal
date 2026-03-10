/**
 * PaymentMethodModal — Modal that asks the user to pick a payment method
 * from the shop's active methods before marking something as paid.
 *
 * When "Chèque" is selected, two extra fields appear:
 *   - Numéro du chèque
 *   - Date d'échéance
 */
import { useState, useEffect } from "react";
import { Loader2, X, CreditCard } from "lucide-react";
import {
  useSettings,
  ALL_PAYMENT_METHODS,
  type PaymentMethodKey,
} from "@/hooks/use-settings";

export interface PaymentResult {
  payment_method: string;
  cheque_number?: string;
  cheque_due_date?: string; // YYYY-MM-DD
}

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: PaymentResult) => void;
  title?: string;
  message?: string;
  loading?: boolean;
  amount?: number;
}

export function PaymentMethodModal({
  open,
  onClose,
  onConfirm,
  title = "Mode de paiement",
  message,
  loading = false,
  amount,
}: Props) {
  const { data: settings } = useSettings();
  const [method, setMethod] = useState<PaymentMethodKey>("cash");
  const [chequeNumber, setChequeNumber] = useState("");
  const [chequeDueDate, setChequeDueDate] = useState("");

  // Reset state when opening
  useEffect(() => {
    if (open) {
      setMethod("cash");
      setChequeNumber("");
      setChequeDueDate("");
    }
  }, [open]);

  if (!open) return null;

  // Get active methods — fallback to just cash
  const activeMethods = settings?.active_payment_methods ?? ["cash"];
  const methods = ALL_PAYMENT_METHODS.filter((m) =>
    activeMethods.includes(m.key),
  );

  const isCheque = method === "cheque";
  const canSubmit = !loading && (!isCheque || chequeNumber.trim().length > 0);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onConfirm({
      payment_method: method,
      ...(isCheque && {
        cheque_number: chequeNumber.trim(),
        cheque_due_date: chequeDueDate || undefined,
      }),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Card */}
      <div className="relative bg-card border border-border rounded-xl shadow-lg w-full max-w-md mx-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-primary" />
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {message && (
            <p className="text-sm text-muted-foreground">{message}</p>
          )}

          {amount !== undefined && (
            <div className="flex items-center justify-between bg-muted/50 rounded-lg p-3">
              <span className="text-sm text-muted-foreground font-medium">Montant à payer</span>
              <span className="text-lg font-bold text-primary tabular-nums">
                {amount.toFixed(2)} DT
              </span>
            </div>
          )}

          {/* Method selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Mode de paiement
            </label>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all text-left text-sm font-medium ${
                    method === m.key
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border hover:border-muted-foreground/30 text-muted-foreground"
                  }`}
                >
                  <span className="text-lg">{m.icon}</span>
                  <span className="truncate">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cheque-specific fields */}
          {isCheque && (
            <div className="space-y-3 p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg animate-in slide-in-from-top-2 duration-200">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Numéro du chèque *
                </label>
                <input
                  type="text"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  placeholder="Ex: 1234567"
                  className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  autoFocus
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Date d'échéance
                </label>
                <input
                  type="date"
                  value={chequeDueDate}
                  onChange={(e) => setChequeDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-5 border-t border-border">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <CreditCard size={14} />
            )}
            Confirmer le paiement
          </button>
        </div>
      </div>
    </div>
  );
}
