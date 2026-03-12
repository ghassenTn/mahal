import { useState, useEffect, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Trash2, ChevronRight,
  FileText, PackageCheck,
} from "lucide-react";
import {
  useGoodsReceipts,
  useCreatePurchaseInvoice,
  type GoodsReceiptOut,
  type PurchaseInvoiceItemIn,
} from "@/hooks/use-achat";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import { apiFetch, type ApiError } from "@/lib/api";
import { useSettings } from "@/hooks/use-settings";
import type { Product } from "@/hooks/use-catalog";

interface DraftInvoiceItem {
  gr_item_id: number | null;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_cost: number;
  tva_rate: number;
}

export function NewInvoiceView({
  onBack,
  onCreated,
}: {
  onBack: () => void;
  onCreated: (invoiceId: number) => void;
}) {
  const createMut = useCreatePurchaseInvoice();
  const { data: settings } = useSettings();

  // Fetch validated receipts
  const { data: validatedReceipts = [] } = useGoodsReceipts({ status: "validated", invoiced: false });

  const [selectedReceiptIds, setSelectedReceiptIds] = useState<number[]>([]);
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [timbreFiscal, setTimbreFiscal] = useState(1);
  const [rsRate, setRsRate] = useState(0);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftInvoiceItem[]>([]);
  const [error, setError] = useState("");
  const [settingsApplied, setSettingsApplied] = useState(false);

  // Apply defaults from settings once loaded
  useEffect(() => {
    if (settings && !settingsApplied) {
      setTimbreFiscal(settings.timbre_fiscal_enabled ? Number(settings.timbre_fiscal_amount) : 0);
      if (settings.rs_enabled && settings.rs_default_rate) {
        setRsRate(Number(settings.rs_default_rate));
      }
      setSettingsApplied(true);
    }
  }, [settings, settingsApplied]);

  // When selection changes, rebuild items from the selected receipts
  const toggleReceipt = (receiptId: number) => {
    setSelectedReceiptIds((prev) =>
      prev.includes(receiptId)
        ? prev.filter((id) => id !== receiptId)
        : [...prev, receiptId],
    );
  };

  // Fetch receipt details for selected IDs and rebuild items
  useEffect(() => {
    const buildItems = async () => {
      if (selectedReceiptIds.length === 0) {
        setItems([]);
        return;
      }

      try {
        // Fetch details for all selected receipts using apiFetch
        const receipts: GoodsReceiptOut[] = await Promise.all(
          selectedReceiptIds.map((id) => apiFetch<GoodsReceiptOut>(`/achat/receipts/${id}`)),
        );

        // Collect unique product IDs and fetch their tax info
        const productIds = new Set<number>();
        for (const receipt of receipts) {
          for (const grItem of receipt.items) {
            productIds.add(grItem.product_id);
          }
        }
        const productTaxMap = new Map<number, number>();
        const defaultRate = Number(settings?.tva_default_rate ?? 19);
        const tvaActive = settings?.tva_enabled ?? true;

        if (tvaActive && productIds.size > 0) {
          const products = await Promise.all(
            [...productIds].map((id) =>
              apiFetch<Product>(`/catalog/products/${id}`).catch(() => null)
            ),
          );
          for (const p of products) {
            if (p) {
              productTaxMap.set(p.id, p.purchase_tax ? Number(p.purchase_tax.rate) : defaultRate);
            }
          }
        }

        const newItems: DraftInvoiceItem[] = [];
        for (const receipt of receipts) {
          for (const grItem of receipt.items) {
            newItems.push({
              gr_item_id: grItem.id,
              product_id: grItem.product_id,
              product_name: grItem.product_name,
              quantity: grItem.quantity,
              unit_cost: Number(grItem.unit_cost) || 0,
              tva_rate: tvaActive ? (productTaxMap.get(grItem.product_id) ?? defaultRate) : 0,
            });
          }
        }
        setItems(newItems);
      } catch {
        // Silently fail, user can still manually add
      }
    };

    buildItems();
  }, [selectedReceiptIds, settings]);

  const totalAmount = items.reduce((s, it) => s + it.unit_cost * it.quantity, 0);
  const tvaEnabled = settings?.tva_enabled ?? true;
  const timbreEnabled = settings?.timbre_fiscal_enabled ?? true;
  const effectiveTimbre = timbreEnabled ? timbreFiscal : 0;
  const tvaAmount = tvaEnabled
    ? items.reduce((s, it) => s + (it.unit_cost * it.quantity * it.tva_rate / 100), 0)
    : 0;
  const totalTTC = totalAmount + tvaAmount + effectiveTimbre;
  const rsEnabled = settings?.rs_enabled ?? false;
  const rsAmount = rsEnabled ? totalAmount * rsRate / 100 : 0;
  const netAPayer = totalTTC - rsAmount;
  const cur = settings?.currency ?? "TND";

  const updateUnitCost = (idx: number, cost: number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, unit_cost: Math.max(0, cost) } : it)),
    );
  };

  const updateQty = (idx: number, qty: number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, qty) } : it)),
    );
  };

  const updateTvaRate = (idx: number, rate: number) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, tva_rate: rate } : it)),
    );
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedReceiptIds.length === 0) {
      setError("Sélectionnez au moins un bon de réception");
      return;
    }
    if (items.length === 0) {
      setError("Ajoutez au moins un article");
      return;
    }
    setError("");

    const payload = {
      goods_receipt_ids: selectedReceiptIds,
      items: items.map<PurchaseInvoiceItemIn>((it) => ({
        gr_item_id: it.gr_item_id,
        product_id: it.product_id,
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        tva_rate: it.tva_rate,
      })),
      supplier_invoice_number: supplierInvoiceNumber.trim(),
      timbre_fiscal: timbreFiscal,
      rs_rate: rsEnabled ? rsRate : 0,
      notes,
    };

    try {
      const invoice = await createMut.mutateAsync(payload);
      onCreated(invoice.id);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de création");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="h-full flex flex-col gap-3 min-h-0">
      {/* ── Header row ── */}
      <div className="flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
          Retour aux factures
        </button>

        <button
          type="submit"
          disabled={createMut.isPending || items.length === 0 || selectedReceiptIds.length === 0}
          className="px-5 py-2 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center gap-2"
        >
          {createMut.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <>
              Créer la facture
              <ChevronRight size={14} />
            </>
          )}
        </button>
      </div>

      {error && (
        <div
          className="px-4 py-2 rounded-md text-xs shrink-0"
          style={{
            background: "hsl(var(--destructive) / 0.1)",
            border: "1px solid hsl(var(--destructive) / 0.3)",
            color: "hsl(var(--destructive))",
          }}
        >
          {error}
        </div>
      )}

      {/* ── Main content: 3-column grid that fills remaining height ── */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[280px_1fr_260px] gap-3">
        {/* ── Left: Receipt picker ── */}
        <div className="bg-card border border-border rounded-lg p-4 flex flex-col min-h-0">
          <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5 shrink-0">
            <PackageCheck size={11} /> Bons de réception validés
          </div>

          {validatedReceipts.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">Aucun BR validé disponible</p>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin space-y-1.5 pr-1">
              {validatedReceipts.map((r) => {
                const isSelected = selectedReceiptIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleReceipt(r.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left transition-all ${
                      isSelected
                        ? "bg-primary/10 border border-primary/30"
                        : "bg-muted/30 border border-border hover:bg-muted/50"
                    }`}
                  >
                    <div className={`w-3.5 h-3.5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"
                    }`}>
                      {isSelected && (
                        <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                          <path d="M2 5L4 7L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-mono font-medium text-foreground">{r.reference}</div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        BC: {r.purchase_order_ref ?? "—"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="text-[10px] text-muted-foreground mt-2 pt-2 border-t border-border shrink-0 tabular-nums">
            {selectedReceiptIds.length} BR · {items.length} lignes
          </div>
        </div>

        {/* ── Center: Items table ── */}
        <div className="bg-card border border-border rounded-lg flex flex-col min-h-0">
          <div className="px-4 pt-4 pb-2 shrink-0 flex items-center gap-2">
            <FileText size={15} className="text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">Lignes de facture</h3>
          </div>

          {items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-4">
              <EmptyState
                icon={<PackageCheck size={22} />}
                label="Aucun article"
                sublabel="Sélectionnez des bons de réception pour pré-remplir"
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-2 pb-2">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card z-10">
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-3 py-2 font-semibold">Produit</th>
                    <th className="text-center px-3 py-2 font-semibold w-20">Qté</th>
                    <th className="text-right px-3 py-2 font-semibold w-28">P.U.</th>
                    <th className="text-right px-3 py-2 font-semibold w-20">TVA%</th>
                    <th className="text-right px-3 py-2 font-semibold w-28">Total HT</th>
                    <th className="px-2 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {items.map((item, i) => (
                    <tr key={`${item.product_id}-${i}`} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2">
                        <span className="text-sm font-medium text-foreground">{item.product_name}</span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) => updateQty(i, Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded bg-muted/50 border border-border text-sm text-center text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={item.unit_cost}
                          onChange={(e) => updateUnitCost(i, Number(e.target.value))}
                          className="w-24 px-2 py-1 rounded bg-muted/50 border border-border text-sm text-right text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          step="1"
                          min={0}
                          value={item.tva_rate}
                          onChange={(e) => updateTvaRate(i, Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded bg-muted/50 border border-border text-sm text-right text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right text-sm font-semibold tabular-nums">
                        {(item.unit_cost * item.quantity).toFixed(2)} {cur}
                      </td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => removeItem(i)}
                          className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border">
                    <td colSpan={4} className="px-3 pt-2 text-right text-sm font-semibold text-foreground">Total HT</td>
                    <td className="px-3 pt-2 text-right text-sm font-bold text-primary tabular-nums">{totalAmount.toFixed(3)} {cur}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* ── Right: Fiscal settings + Notes + Summary ── */}
        <div className="bg-card border border-border rounded-lg p-4 flex flex-col min-h-0 gap-3">
          {/* Supplier invoice # */}
          <div>
            <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">N° Fact. fournisseur</div>
            <input
              type="text"
              value={supplierInvoiceNumber}
              onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
              placeholder="Référence fournisseur..."
              className="w-full px-3 py-2 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>

          {/* Timbre fiscal */}
          {timbreEnabled && (
            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Timbre fiscal ({cur})</div>
              <input
                type="number"
                step="0.001"
                min={0}
                value={timbreFiscal}
                onChange={(e) => setTimbreFiscal(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
              />
            </div>
          )}

          {/* RS */}
          {rsEnabled && (
            <div>
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Retenue à la source</div>
              <select
                value={rsRate}
                onChange={(e) => setRsRate(Number(e.target.value))}
                className="w-full px-2 py-2 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              >
                <option value={0}>0% (Sans RS)</option>
                <option value={0.5}>0.5%</option>
                <option value={1}>1%</option>
                <option value={1.5}>1.5%</option>
                <option value={3}>3%</option>
                <option value={5}>5%</option>
                <option value={10}>10%</option>
                <option value={15}>15%</option>
                <option value={25}>25%</option>
              </select>
            </div>
          )}

          {/* Notes */}
          <div>
            <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Notes</div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes optionnelles..."
              rows={2}
              className="w-full px-3 py-2 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>

          {/* ── Summary (pushed to bottom) ── */}
          <div className="mt-auto border-t border-border pt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Total HT</span>
              <span className="tabular-nums font-medium">{totalAmount.toFixed(3)} {cur}</span>
            </div>
            {tvaEnabled && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">TVA</span>
                <span className="tabular-nums">{tvaAmount.toFixed(3)} {cur}</span>
              </div>
            )}
            {timbreEnabled && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Timbre</span>
                <span className="tabular-nums">{effectiveTimbre.toFixed(3)} {cur}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-1.5 border-t border-border">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
                {rsAmount > 0 ? "TTC" : "Net à payer"}
              </span>
              <span className={`text-base font-bold tabular-nums ${rsAmount > 0 ? "text-foreground" : "text-primary"}`}>
                {totalTTC.toFixed(3)} {cur}
              </span>
            </div>
            {rsAmount > 0 && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-red-400">RS ({rsRate}%)</span>
                  <span className="tabular-nums text-red-400">−{rsAmount.toFixed(3)} {cur}</span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-border">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Net à payer</span>
                  <span className="text-base font-bold text-primary tabular-nums">
                    {netAPayer.toFixed(3)} {cur}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
