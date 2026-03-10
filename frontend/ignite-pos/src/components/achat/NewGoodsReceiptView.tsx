import { useState, useRef, useCallback, useEffect, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Plus, ChevronRight,
  Smartphone, Box, MapPin, Search, X, ScanLine, Volume2, Package,
} from "lucide-react";
import {
  usePurchaseOrders,
  usePurchaseOrder,
  useCreateGoodsReceipt,
  type PurchaseOrderListOut,
  type PurchaseOrderOut,
  type PurchaseOrderItemOut,
  type GoodsReceiptItemIn,
} from "@/hooks/use-achat";
import { useEmplacements } from "@/hooks/use-inventory";
import { EmptyState } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

// Audio beep
const beepCtx =
  typeof AudioContext !== "undefined"
    ? new AudioContext()
    : typeof (window as any).webkitAudioContext !== "undefined"
      ? new (window as any).webkitAudioContext()
      : null;

function playBeep(freq = 1200, ms = 80) {
  if (!beepCtx) return;
  const osc = beepCtx.createOscillator();
  const gain = beepCtx.createGain();
  osc.connect(gain);
  gain.connect(beepCtx.destination);
  osc.frequency.value = freq;
  gain.gain.value = 0.18;
  osc.start();
  osc.stop(beepCtx.currentTime + ms / 1000);
}
function playErrorBeep() { playBeep(300, 200); }

interface DraftReceiptItem {
  po_item: PurchaseOrderItemOut;
  quantity: number;
  maxQty: number;
  serial_numbers: string[];
  is_serialized: boolean;
}

export function NewGoodsReceiptView({
  preselectedOrderId,
  onBack,
  onCreated,
}: {
  preselectedOrderId?: number;
  onBack: () => void;
  onCreated: (receiptId: number) => void;
}) {
  const { data: emplacements = [] } = useEmplacements();
  const createMut = useCreateGoodsReceipt();

  // PO selection
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(preselectedOrderId ?? null);
  const { data: orders = [] } = usePurchaseOrders({ status: "sent" });
  const { data: partialOrders = [] } = usePurchaseOrders({ status: "partially_received" });
  const availableOrders = [...orders, ...partialOrders];

  const { data: selectedOrder } = usePurchaseOrder(selectedOrderId ?? 0);

  const [locationId, setLocationId] = useState<number | null>(null);
  const [supplierBlNumber, setSupplierBlNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftReceiptItem[]>([]);
  const [error, setError] = useState("");

  // Scanner state
  const [scanTarget, setScanTarget] = useState<{ itemIdx: number; productName: string } | null>(null);
  const [scanInput, setScanInput] = useState("");
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const scanRef = useRef<HTMLInputElement>(null);

  // When order loads, populate items from PO lines (remaining qty)
  useEffect(() => {
    if (!selectedOrder) return;
    const draft: DraftReceiptItem[] = selectedOrder.items
      .filter((poi) => poi.received_qty < poi.quantity)
      .map((poi) => {
        const remaining = poi.quantity - poi.received_qty;
        // Detect serialized from product name heuristic — but we don't have is_serialized on PO items.
        // We'll treat items as non-serialized by default; if serial scanning is needed,
        // the user clicks the scan button which appears on all items.
        return {
          po_item: poi,
          quantity: remaining,
          maxQty: remaining,
          serial_numbers: [],
          is_serialized: false, // user toggles scanner if needed
        };
      });
    setItems(draft);
  }, [selectedOrder]);

  useEffect(() => {
    if (scanTarget) {
      setTimeout(() => scanRef.current?.focus(), 50);
    }
  }, [scanTarget]);

  const totalItems = items.reduce((s, it) => s + it.quantity, 0);

  const updateQty = (idx: number, qty: number) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? { ...it, quantity: Math.max(it.serial_numbers.length || 1, Math.min(qty, it.maxQty)) }
          : it,
      ),
    );
  };

  const handleScanSubmit = useCallback(() => {
    if (!scanTarget) return;
    const imei = scanInput.trim();
    if (!imei) return;

    const alreadyExists = items.some((it) => it.serial_numbers.includes(imei));
    if (alreadyExists) {
      playErrorBeep();
      setScanFeedback(`⚠ ${imei} — déjà scanné`);
      setScanInput("");
      return;
    }

    setItems((prev) =>
      prev.map((it, i) => {
        if (i === scanTarget.itemIdx) {
          const newSerials = [...it.serial_numbers, imei];
          return {
            ...it,
            serial_numbers: newSerials,
            quantity: newSerials.length,
            is_serialized: true,
          };
        }
        return it;
      }),
    );

    playBeep(1400, 60);
    setScanFeedback(`✓ ${imei}`);
    setScanInput("");
    setTimeout(() => setScanFeedback(null), 1500);
  }, [scanTarget, scanInput, items]);

  const removeSerial = (itemIdx: number, sn: string) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i === itemIdx) {
          const newSerials = it.serial_numbers.filter((s) => s !== sn);
          return {
            ...it,
            serial_numbers: newSerials,
            quantity: Math.max(newSerials.length, 1),
          };
        }
        return it;
      }),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) {
      setError("Sélectionnez un bon de commande");
      return;
    }
    const validItems = items.filter((it) => it.quantity > 0);
    if (validItems.length === 0) {
      setError("Ajoutez au moins un article à recevoir");
      return;
    }
    setError("");

    const payload = {
      purchase_order_id: selectedOrderId,
      location_id: locationId,
      items: validItems.map<GoodsReceiptItemIn>((it) => ({
        po_item_id: it.po_item.id,
        product_id: it.po_item.product_id,
        quantity: it.quantity,
        serial_numbers: it.serial_numbers,
      })),
      supplier_bl_number: supplierBlNumber.trim(),
      notes,
    };

    try {
      const receipt = await createMut.mutateAsync(payload);
      onCreated(receipt.id);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de création");
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux bons de réception
      </button>

      {error && (
        <div
          className="px-4 py-2.5 rounded-md text-xs"
          style={{
            background: "hsl(var(--destructive) / 0.1)",
            border: "1px solid hsl(var(--destructive) / 0.3)",
            color: "hsl(var(--destructive))",
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
          {/* Left: Header */}
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-lg p-6 space-y-5">
              <h3 className="text-base font-bold text-foreground">Nouveau bon de réception</h3>

              <div className="space-y-4">
                {/* PO selector */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Package size={11} /> Bon de commande
                  </div>
                  <select
                    value={selectedOrderId ?? ""}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : null;
                      setSelectedOrderId(id);
                      setItems([]);
                    }}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                  >
                    <option value="">— Sélectionner —</option>
                    {availableOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.reference} — {o.supplier_name ?? "Sans fournisseur"} ({Number(o.total_cost).toFixed(2)} DT)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Location */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <MapPin size={11} /> Emplacement de réception
                  </div>
                  <select
                    value={locationId ?? ""}
                    onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                  >
                    <option value="">— Par défaut —</option>
                    {emplacements.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                </div>

                {/* Supplier BL number */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">N° BL Fournisseur</div>
                  <input
                    type="text"
                    value={supplierBlNumber}
                    onChange={(e) => setSupplierBlNumber(e.target.value)}
                    placeholder="Numéro du bon de livraison fournisseur..."
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                  />
                </div>

                {/* Notes */}
                <div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Notes</div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes optionnelles..."
                    rows={2}
                    className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                  />
                </div>

                {/* Summary */}
                <div className="border-t border-border pt-4">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2">Récapitulatif</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xl font-bold text-foreground tabular-nums">{items.length}</div>
                      <div className="text-[11px] text-muted-foreground">Lignes</div>
                    </div>
                    <div>
                      <div className="text-xl font-bold text-foreground tabular-nums">{totalItems}</div>
                      <div className="text-[11px] text-muted-foreground">Unités à recevoir</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={createMut.isPending || items.length === 0 || !selectedOrderId}
              className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {createMut.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  Créer le bon de réception
                  <ChevronRight size={14} />
                </>
              )}
            </button>
          </div>

          {/* Right: Items from PO */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-foreground">Articles à recevoir</h3>

            {/* Scanner bar */}
            {scanTarget && (
              <div className="rounded-md border-2 border-orange-500/40 bg-orange-500/5 px-4 py-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ScanLine size={16} className="text-orange-400 animate-pulse" />
                    <span className="text-sm font-semibold text-orange-300">
                      Scanner IMEI — {scanTarget.productName}
                    </span>
                  </div>
                  <button type="button" onClick={() => setScanTarget(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                    <X size={14} />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-md bg-muted/50 border border-orange-500/30 focus-within:border-orange-400 transition-all">
                    <ScanLine size={14} className="text-orange-400 shrink-0" />
                    <input
                      ref={scanRef}
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); handleScanSubmit(); }
                      }}
                      placeholder="Scannez ou tapez l'IMEI…"
                      className="flex-1 bg-transparent text-sm font-mono text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                      autoComplete="off"
                      autoFocus
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleScanSubmit}
                    disabled={!scanInput.trim()}
                    className="px-4 py-2.5 rounded-md text-sm font-medium bg-orange-500 text-white hover:bg-orange-600 transition-all active:scale-[0.97] disabled:opacity-40"
                  >
                    <Plus size={15} />
                  </button>
                </div>
                {scanFeedback && (
                  <div className={`flex items-center gap-2 text-xs font-medium ${
                    scanFeedback.startsWith("✓") ? "text-emerald-400" : "text-red-400"
                  }`}>
                    <Volume2 size={12} /> {scanFeedback}
                  </div>
                )}
              </div>
            )}

            {!selectedOrder || items.length === 0 ? (
              <EmptyState
                icon={<Package size={22} />}
                label={!selectedOrderId ? "Sélectionnez un bon de commande" : "Aucun article restant"}
                sublabel={!selectedOrderId ? "Choisissez un BC envoyé pour voir les articles" : "Tous les articles ont déjà été reçus"}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                      <th className="text-center px-3 py-2.5 font-semibold w-20">Commandé</th>
                      <th className="text-center px-3 py-2.5 font-semibold w-20">Déjà reçu</th>
                      <th className="text-center px-3 py-2.5 font-semibold w-24">À recevoir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {items.map((item, i) => {
                      const isScanning = scanTarget?.itemIdx === i;
                      return (
                        <tr
                          key={item.po_item.id}
                          className={`transition-colors ${isScanning ? "bg-orange-500/5" : "hover:bg-muted/30"}`}
                        >
                          <td className="px-3 py-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                {item.is_serialized ? (
                                  <Smartphone size={14} className="text-orange-400 shrink-0" />
                                ) : (
                                  <Box size={14} className="text-primary shrink-0" />
                                )}
                                <span className="text-sm font-medium text-foreground">{item.po_item.product_name}</span>
                              </div>
                              {/* Serial badges */}
                              {item.serial_numbers.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5 ml-5">
                                  {item.serial_numbers.map((sn) => (
                                    <span
                                      key={sn}
                                      className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-300 group/sn"
                                    >
                                      {sn}
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); removeSerial(i, sn); }}
                                        className="opacity-0 group-hover/sn:opacity-100 text-red-400 hover:text-red-300 transition-opacity"
                                      >
                                        <X size={9} />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                              {/* Scanner button */}
                              {!isScanning && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setScanTarget({ itemIdx: i, productName: item.po_item.product_name });
                                    setScanInput("");
                                    setScanFeedback(null);
                                  }}
                                  className="mt-1 ml-5 flex items-center gap-1 text-[10px] text-orange-400/70 hover:text-orange-400 transition-colors"
                                >
                                  <ScanLine size={10} />
                                  Scanner IMEI
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-muted-foreground">{item.po_item.quantity}</td>
                          <td className="px-3 py-3 text-center tabular-nums text-muted-foreground">{item.po_item.received_qty}</td>
                          <td className="px-3 py-3 text-center">
                            {item.is_serialized ? (
                              <span className="tabular-nums font-medium text-foreground">{item.quantity}</span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={item.maxQty}
                                value={item.quantity}
                                onChange={(e) => updateQty(i, Number(e.target.value))}
                                className="w-16 px-2 py-1.5 rounded-lg bg-muted/50 border border-border text-sm text-center text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums"
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
