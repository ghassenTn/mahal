import { useState, useMemo } from "react";
import {
  X, Package, Loader2, AlertCircle,
  CheckCircle2, Plus, Minus, Info, Hash
} from "lucide-react";
import {
  useCreateCreditNote,
  useValidateCreditNote,
  type PurchaseInvoiceOut,
  type CreditNoteIn,
  type CreditNoteItemIn
} from "@/hooks/use-achat";
import { useSettings } from "@/hooks/use-settings";
import { toast } from "sonner";
import type { ApiError } from "@/lib/api";

interface AvoirModalProps {
  open: boolean;
  onClose: () => void;
  invoice: PurchaseInvoiceOut;
  onSuccess: () => void;
}

export function AvoirModal({ open, onClose, invoice, onSuccess }: AvoirModalProps) {
  const { data: settings } = useSettings();
  const cur = settings?.currency ?? "TND";

  // Selected items: record<invoice_item_id, { quantity: number, sn: string[] }>
  const [selectedItems, setSelectedItems] = useState<Record<number, { quantity: number, sn: string[] }>>({});
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [createdCnId, setCreatedCnId] = useState<number | null>(null);

  const createMut = useCreateCreditNote();
  const validateMut = useValidateCreditNote();


  const toggleItem = (itemId: number, maxQty: number) => {
    setSelectedItems(prev => {
      const next = { ...prev };
      if (next[itemId]) {
        delete next[itemId];
      } else {
        next[itemId] = { quantity: 1, sn: [] };
      }
      return next;
    });
  };

  const updateQty = (itemId: number, newQty: number, maxQty: number) => {
    if (newQty < 1 || newQty > maxQty) return;
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], quantity: newQty }
    }));
  };

  const updateSN = (itemId: number, snString: string) => {
    const sns = snString.split(/[\s,]+/).filter(s => s.trim().length > 0);
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], sn: sns }
    }));
  };

  const canSubmit = useMemo(() => {
    const ids = Object.keys(selectedItems);
    if (ids.length === 0) return false;

    for (const id of ids) {
      const item = selectedItems[Number(id)];
      const invItem = invoice.items.find(i => i.id === Number(id));
      if (!invItem) continue;

      // If product is serialized (we assume based on presence of sn field in item or product logic)
      // Since invoice item doesn't explicitly have is_serialized, we check serial_numbers length if available 
      // or rely on backend validation. For UI, we'll assume it needs SN if it had SNs on purchase.
      const needsSN = invItem.gr_item_id !== null; // heuristic: linked to GR usually means potential for SNs if it was serialized
      // Better: we check product type if available elsewhere, but here we can just check if user entered enough
    }
    return true;
  }, [selectedItems, invoice]);

  const handleCreate = async () => {
    setError("");
    const items: CreditNoteItemIn[] = Object.entries(selectedItems).map(([id, data]) => ({
      invoice_item_id: Number(id),
      quantity: data.quantity,
      serial_numbers: data.sn
    }));

    try {
      const cn = await createMut.mutateAsync({
        invoiceId: invoice.id,
        data: { items, notes }
      });
      setCreatedCnId(cn.id);
      setStep("confirm");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur lors de la création de l'avoir.");
    }
  };

  const handleValidate = async () => {
    if (!createdCnId) return;
    setError("");
    try {
      await validateMut.mutateAsync(createdCnId);
      toast.success("Avoir validé avec succès (Impact stock et compta OK)");
      onSuccess();
      onClose();
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur lors de la validation.");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Package size={20} />
            </div>
            <div>
              <h3 className="font-bold text-lg">Créer un Avoir Fournisseur</h3>
              <p className="text-xs text-muted-foreground">Original: {invoice.reference} — {invoice.supplier_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm animate-in slide-in-from-top-2">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          {step === "edit" ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground border-b border-border pb-2">
                  <Package size={16} />
                  Articles à retourner
                </div>
                
                <div className="space-y-3">
                  {invoice.items.map((item) => {
                    const isSelected = !!selectedItems[item.id];
                    const data = selectedItems[item.id];
                    
                    return (
                      <div 
                        key={item.id} 
                        className={`p-4 rounded-lg border transition-all ${
                          isSelected 
                            ? "border-primary bg-primary/[0.03] ring-1 ring-primary/20" 
                            : "border-border bg-card hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <label className="flex items-start gap-3 flex-1 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={isSelected}
                              onChange={() => toggleItem(item.id, item.quantity)}
                              className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary/20"
                            />
                            <div>
                              <div className="font-medium text-sm">{item.product_name}</div>
                              <div className="text-xs text-muted-foreground">
                                Quantité facturée: <span className="font-semibold text-foreground">{item.quantity}</span> | P.U: {Number(item.unit_cost).toFixed(3)} {cur}
                              </div>
                            </div>
                          </label>

                          {isSelected && (
                            <div className="flex items-center gap-3 bg-muted/50 p-1.5 rounded-md border border-border">
                              <button 
                                onClick={() => updateQty(item.id, data.quantity - 1, item.quantity)}
                                className="w-7 h-7 flex items-center justify-center hover:bg-background rounded transition-colors text-muted-foreground hover:text-foreground"
                              >
                                <Minus size={14} />
                              </button>
                              <span className="w-8 text-center font-bold text-sm tabular-nums">{data.quantity}</span>
                              <button 
                                onClick={() => updateQty(item.id, data.quantity + 1, item.quantity)}
                                className="w-7 h-7 flex items-center justify-center hover:bg-background rounded transition-colors text-muted-foreground hover:text-foreground"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          )}
                        </div>

                        {isSelected && (
                          <div className="mt-4 pl-7 space-y-3 animate-in fade-in duration-300">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                <Hash size={12} />
                                Numéros de série (IMEI)
                              </label>
                              <textarea
                                placeholder="Collez les IMEIs ici (un par ligne ou séparés par des virgules)..."
                                className="w-full bg-background border border-border rounded-md p-2 text-xs focus:ring-1 focus:ring-primary focus:outline-none min-h-[60px] font-mono"
                                value={data.sn.join(", ")}
                                onChange={(e) => updateSN(item.id, e.target.value)}
                              />
                              <div className={`${data.sn.length === data.quantity ? "text-emerald-500" : "text-amber-500"} text-[10px] flex items-center gap-1`}>
                                <Info size={10} />
                                {data.sn.length} / {data.quantity} IMEI(s) saisis
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-border">
                <label className="text-sm font-semibold text-foreground">Notes / Raison du retour</label>
                <textarea
                  placeholder="Ex: Produits défectueux, erreur de commande..."
                  className="w-full bg-muted/20 border border-border rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary/20 focus:outline-none min-h-[100px] transition-all"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 space-y-6 text-center animate-in fade-in zoom-in-95">
              <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 border-4 border-emerald-500/20">
                <CheckCircle2 size={40} />
              </div>
              <div className="space-y-2">
                <h4 className="text-xl font-bold">Avoir en brouillon créé !</h4>
                <p className="text-muted-foreground max-w-sm">
                  L'avoir a été généré avec succès en mode brouillon. Souhaitez-vous le valider maintenant ?
                </p>
              </div>
              
              <div className="w-full bg-muted/30 border border-border rounded-lg p-4 text-left space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total HT Retour</span>
                  <span className="font-semibold tabular-nums">
                    {Object.values(selectedItems).reduce((acc, curr, idx) => {
                      const invItem = invoice.items.find(i => i.id === Number(Object.keys(selectedItems)[idx]));
                      return acc + (Number(invItem?.unit_cost ?? 0) * curr.quantity);
                    }, 0).toFixed(3)} {cur}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-primary pt-2 border-t border-border/50">
                  <span>Net à déduire</span>
                  <span className="tabular-nums">
                    {/* Simplified total logic for preview */}
                    {Object.values(selectedItems).reduce((acc, curr, idx) => {
                      const invItem = invoice.items.find(i => i.id === Number(Object.keys(selectedItems)[idx]));
                      if (!invItem) return acc;
                      const lineHt = Number(invItem.unit_cost) * curr.quantity;
                      const lineTva = lineHt * (Number(invItem.tva_rate) / 100);
                      return acc + lineHt + lineTva;
                    }, 0).toFixed(3)} {cur}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-md text-[11px] text-amber-600 text-left">
                <AlertCircle size={14} className="shrink-0" />
                <p>La validation mettra à jour automatiquement le stock, créera l'écriture comptable et mettra à jour le solde du fournisseur.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-muted/50 border-t border-border flex items-center justify-between">
          <button
            onClick={onClose}
            disabled={createMut.isPending || validateMut.isPending}
            className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-all active:scale-[0.98] disabled:opacity-50"
          >
            Annuler
          </button>
          
          <div className="flex gap-3">
            {step === "edit" ? (
              <button
                onClick={handleCreate}
                disabled={!canSubmit || createMut.isPending}
                className="flex items-center gap-2 px-6 py-2.5 bg-foreground text-background font-bold rounded-lg text-sm shadow-lg hover:shadow-xl hover:bg-foreground/90 transition-all active:scale-[0.95] disabled:opacity-50"
              >
                {createMut.isPending ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                Créer l'Avoir
              </button>
            ) : (
              <button
                onClick={handleValidate}
                disabled={validateMut.isPending}
                className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white font-bold rounded-lg text-sm shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 transition-all active:scale-[0.95] disabled:opacity-50"
              >
                {validateMut.isPending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                Valider et Appliquer
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
