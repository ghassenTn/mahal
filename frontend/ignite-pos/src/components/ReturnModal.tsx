import { useState, useMemo } from "react";
import {
  X,
  RotateCcw,
  ArrowLeftRight,
  Ticket,
  Banknote,
  ScanBarcode,
  Loader2,
  Check,
  AlertTriangle,
  Search,
  Copy,
  CheckCircle2,
} from "lucide-react";
import {
  useSale,
  useExchangeItem,
  useCreateAvoir,
  useRefundCash,
} from "@/hooks/use-sales";
import type { SaleItemOut, StoreCreditVoucher } from "@/hooks/use-sales";
import { useSerialUnits } from "@/hooks/use-inventory";
import { toast } from "sonner";

// ── Types ──────────────────────────────────────────────────────

type ReturnMode = null | "exchange" | "avoir" | "refund";

interface ReturnModalProps {
  saleId: number;
  onClose: () => void;
}

// ── Main Modal ─────────────────────────────────────────────────

export function ReturnModal({ saleId, onClose }: ReturnModalProps) {
  const { data: sale, isLoading } = useSale(saleId);
  const [mode, setMode] = useState<ReturnMode>(null);

  // Exchange state
  const [exchangeItemId, setExchangeItemId] = useState<number | null>(null);
  const [exchangeSearch, setExchangeSearch] = useState("");
  const [newSerialId, setNewSerialId] = useState<number | null>(null);

  // Avoir / Refund state
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(
    new Set()
  );

  // Voucher success state
  const [generatedVoucher, setGeneratedVoucher] = useState<StoreCreditVoucher | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  const exchangeItem = useExchangeItem();
  const createAvoir = useCreateAvoir();
  const refundCash = useRefundCash();

  // Find the product of the item being exchanged
  const exchangeProductId = useMemo(() => {
    if (!sale || !exchangeItemId) return undefined;
    const item = sale.items.find((i) => i.id === exchangeItemId);
    return item?.product_id;
  }, [sale, exchangeItemId]);

  // Fetch available serial units for same product (in_stock only)
  const { data: availableUnits = [] } = useSerialUnits(
    exchangeProductId
      ? { product_id: exchangeProductId, status: "in_stock" }
      : undefined
  );

  const filteredUnits = useMemo(() => {
    if (!exchangeSearch) return availableUnits;
    const q = exchangeSearch.toLowerCase();
    return availableUnits.filter((u) =>
      u.serial_number.toLowerCase().includes(q)
    );
  }, [availableUnits, exchangeSearch]);

  // Helpers
  const toggleItem = (id: number) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedTotal = useMemo(() => {
    if (!sale) return 0;
    return sale.items
      .filter((i) => selectedItemIds.has(i.id))
      .reduce((s, i) => s + parseFloat(i.total), 0);
  }, [sale, selectedItemIds]);

  // Serialized items for exchange mode
  const serializedItems = useMemo(() => {
    if (!sale) return [];
    return sale.items.filter((i) => i.serial_unit_id !== null);
  }, [sale]);

  const isPending =
    exchangeItem.isPending || createAvoir.isPending || refundCash.isPending;

  // ── Handlers ──────────────────────────────────────────

  const handleExchange = () => {
    if (!exchangeItemId || !newSerialId) return;
    exchangeItem.mutate(
      {
        saleId,
        data: {
          sale_item_id: exchangeItemId,
          new_serial_unit_id: newSerialId,
        },
      },
      {
        onSuccess: () => {
          toast.success("Échange effectué !", {
            description: "IMEI remplacé — aucun mouvement de caisse",
            duration: 2500,
          });
          onClose();
        },
        onError: (err: any) => {
          toast.error("Erreur", {
            description: err?.message || "Impossible d'effectuer l'échange",
            duration: 3000,
          });
        },
      }
    );
  };

  const handleAvoir = () => {
    if (selectedItemIds.size === 0) return;
    createAvoir.mutate(
      { saleId, data: { sale_item_ids: Array.from(selectedItemIds) } },
      {
        onSuccess: (voucher) => {
          setGeneratedVoucher(voucher);
          toast.success("Bon d'avoir créé !", {
            description: `Code: ${voucher.code} — ${parseFloat(voucher.amount).toLocaleString("fr-TN")} DT`,
            duration: 5000,
          });
        },
        onError: (err: any) => {
          toast.error("Erreur", {
            description:
              err?.message || "Impossible de créer l'avoir",
            duration: 3000,
          });
        },
      }
    );
  };

  const handleRefund = () => {
    if (selectedItemIds.size === 0) return;
    refundCash.mutate(
      { saleId, data: { sale_item_ids: Array.from(selectedItemIds) } },
      {
        onSuccess: () => {
          toast.success("Remboursement effectué", {
            description: `${selectedTotal.toLocaleString("fr-TN")} DT sortis de la caisse`,
            duration: 2500,
          });
          onClose();
        },
        onError: (err: any) => {
          toast.error("Erreur", {
            description: err?.message || "Impossible de rembourser",
            duration: 3000,
          });
        },
      }
    );
  };

  // ── Render ────────────────────────────────────────────

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="bg-card border border-border rounded-lg shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <RotateCcw size={16} className="text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Retour de vente
            </h2>
            {sale && (
              <span className="text-xs text-muted-foreground font-mono">
                {sale.invoice_number}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            disabled={isPending}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto max-h-[calc(90vh-130px)]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            </div>
          ) : !sale ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              Impossible de charger la vente
            </div>
          ) : mode === null ? (
            /* ── Mode Selection ── */
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground mb-4">
                Choisissez le type de retour :
              </p>

              {/* Option 1: Exchange */}
              {serializedItems.length > 0 && (
                <button
                  onClick={() => setMode("exchange")}
                  className="w-full flex items-start gap-3 p-4 rounded-md border border-border hover:border-primary/40 hover:bg-primary/5 transition-all text-left group"
                >
                  <div className="w-10 h-10 rounded-md bg-blue-500/10 flex items-center justify-center shrink-0 group-hover:bg-blue-500/20 transition-colors">
                    <ArrowLeftRight size={18} className="text-blue-500" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Échanger l'article
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Remplacer un IMEI défectueux par un autre. La caisse ne
                      bouge pas.
                    </div>
                  </div>
                </button>
              )}

              {/* Option 2: Avoir */}
              <button
                onClick={() => setMode("avoir")}
                className="w-full flex items-start gap-3 p-4 rounded-md border border-border hover:border-amber-500/40 hover:bg-amber-500/5 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-md bg-amber-500/10 flex items-center justify-center shrink-0 group-hover:bg-amber-500/20 transition-colors">
                  <Ticket size={18} className="text-amber-500" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    Créer un Avoir
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Un bon d'avoir (code) est généré. Utilisable sur une prochaine
                    vente. Pas de sortie de caisse.
                  </div>
                </div>
              </button>

              {/* Option 3: Cash Refund */}
              <button
                onClick={() => setMode("refund")}
                className="w-full flex items-start gap-3 p-4 rounded-md border border-border hover:border-destructive/40 hover:bg-destructive/5 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-md bg-destructive/10 flex items-center justify-center shrink-0 group-hover:bg-destructive/20 transition-colors">
                  <Banknote size={18} className="text-destructive" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    Rembourser (Cash)
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Les articles retournent en stock.{" "}
                    <span className="text-destructive font-medium">
                      L'argent sort de la caisse.
                    </span>
                  </div>
                </div>
              </button>
            </div>
          ) : mode === "exchange" ? (
            /* ── Exchange Flow ── */
            <div className="space-y-4">
              <button
                onClick={() => {
                  setMode(null);
                  setExchangeItemId(null);
                  setNewSerialId(null);
                  setExchangeSearch("");
                }}
                className="text-xs text-primary hover:underline"
              >
                ← Retour au choix
              </button>

              {/* Step 1: Pick the item to exchange */}
              {!exchangeItemId ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Sélectionnez l'article à échanger :
                  </p>
                  {serializedItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setExchangeItemId(item.id)}
                      className="w-full flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/40 hover:bg-muted/30 transition-all text-left"
                    >
                      <ScanBarcode size={14} className="text-info shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-foreground truncate">
                          {item.product_name}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          IMEI: {item.serial_number}
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-foreground shrink-0">
                        {parseFloat(item.total).toLocaleString("fr-TN")} DT
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                /* Step 2: Pick the replacement IMEI */
                <div className="space-y-3">
                  <div className="bg-muted/30 rounded-lg p-3 border border-border/50">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">
                      Article retourné (SAV)
                    </div>
                    <div className="text-xs font-medium text-foreground">
                      {sale.items.find((i) => i.id === exchangeItemId)
                        ?.product_name ?? "—"}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">
                      IMEI:{" "}
                      {sale.items.find((i) => i.id === exchangeItemId)
                        ?.serial_number ?? "—"}
                    </div>
                  </div>

                  <p className="text-xs font-medium text-foreground">
                    Sélectionnez le nouvel IMEI :
                  </p>

                  {/* Search */}
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border">
                    <Search size={12} className="text-muted-foreground" />
                    <input
                      value={exchangeSearch}
                      onChange={(e) => setExchangeSearch(e.target.value)}
                      placeholder="Chercher par IMEI..."
                      className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
                      autoFocus
                    />
                  </div>

                  {/* Available units */}
                  <div className="max-h-48 overflow-y-auto space-y-1 scrollbar-thin">
                    {filteredUnits.length === 0 ? (
                      <div className="text-xs text-muted-foreground text-center py-4">
                        Aucun IMEI disponible pour ce produit
                      </div>
                    ) : (
                      filteredUnits.map((unit) => (
                        <button
                          key={unit.id}
                          onClick={() => setNewSerialId(unit.id)}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-lg border transition-all text-left ${
                            newSerialId === unit.id
                              ? "border-primary bg-primary/10"
                              : "border-border hover:border-primary/30 hover:bg-muted/20"
                          }`}
                        >
                          <ScanBarcode
                            size={12}
                            className={
                              newSerialId === unit.id
                                ? "text-primary"
                                : "text-muted-foreground"
                            }
                          />
                          <span className="text-xs font-mono text-foreground flex-1">
                            {unit.serial_number}
                          </span>
                          {newSerialId === unit.id && (
                            <Check size={14} className="text-primary" />
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Confirm */}
                  <button
                    onClick={handleExchange}
                    disabled={!newSerialId || isPending}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    {exchangeItem.isPending ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <ArrowLeftRight size={14} />
                    )}
                    Confirmer l'échange
                  </button>
                </div>
              )}
            </div>
          ) : generatedVoucher ? (
            /* ── Voucher Success Screen ── */
            <div className="space-y-5 text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} className="text-emerald-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Bon d'avoir créé</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Remettez ce code au client pour utilisation future
                </p>
              </div>

              {/* Voucher code */}
              <div className="inline-flex items-center gap-3 px-5 py-3 rounded-lg bg-amber-500/10 border-2 border-dashed border-amber-500/40">
                <span className="text-2xl font-mono font-bold tracking-widest text-amber-600">
                  {generatedVoucher.code}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generatedVoucher.code);
                    setCodeCopied(true);
                    setTimeout(() => setCodeCopied(false), 2000);
                  }}
                  className="p-1.5 rounded-md hover:bg-amber-500/20 transition-colors"
                  title="Copier le code"
                >
                  {codeCopied ? (
                    <Check size={14} className="text-emerald-500" />
                  ) : (
                    <Copy size={14} className="text-amber-600" />
                  )}
                </button>
              </div>

              <div className="text-sm font-bold text-foreground">
                {parseFloat(generatedVoucher.amount).toLocaleString("fr-TN")} DT
              </div>
              <p className="text-[10px] text-muted-foreground">
                Facture: {generatedVoucher.original_invoice_number}
              </p>

              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Fermer
              </button>
            </div>
          ) : (
            /* ── Avoir / Refund Flow ── */
            <div className="space-y-4">
              <button
                onClick={() => {
                  setMode(null);
                  setSelectedItemIds(new Set());
                }}
                className="text-xs text-primary hover:underline"
              >
                ← Retour au choix
              </button>

              <p className="text-xs font-medium text-foreground">
                Sélectionnez les articles à retourner :
              </p>

              {/* Item list */}
              <div className="space-y-1.5">
                {sale.items.map((item) => {
                  const isSelected = selectedItemIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleItem(item.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/30 hover:bg-muted/20"
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded flex items-center justify-center border-2 shrink-0 transition-colors ${
                          isSelected
                            ? "border-primary bg-primary"
                            : "border-muted-foreground/30"
                        }`}
                      >
                        {isSelected && (
                          <Check size={12} className="text-primary-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-foreground truncate">
                          {item.product_name}
                          {item.quantity > 1 && (
                            <span className="text-muted-foreground ml-1">
                              ×{item.quantity}
                            </span>
                          )}
                        </div>
                        {item.serial_number && (
                          <div className="text-[10px] text-muted-foreground font-mono">
                            IMEI: {item.serial_number}
                          </div>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-foreground shrink-0">
                        {parseFloat(item.total).toLocaleString("fr-TN")} DT
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Summary */}
              {selectedItemIds.size > 0 && (
                <div
                  className={`rounded-lg border p-3 ${
                    mode === "avoir"
                      ? "border-amber-500/30 bg-amber-500/5"
                      : "border-destructive/30 bg-destructive/5"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground">
                      {selectedItemIds.size} article
                      {selectedItemIds.size > 1 ? "s" : ""} sélectionné
                      {selectedItemIds.size > 1 ? "s" : ""}
                    </span>
                    <span className="font-bold text-foreground">
                      {selectedTotal.toLocaleString("fr-TN")} DT
                    </span>
                  </div>
                  {mode === "avoir" && (
                    <div className="text-[10px] text-amber-600">
                      → Un bon d'avoir avec code sera généré
                    </div>
                  )}
                  {mode === "refund" && (
                    <div className="flex items-center gap-1 text-[10px] text-destructive">
                      <AlertTriangle size={10} />
                      <span>
                        Cette somme sortira de la caisse
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Confirm */}
              <button
                onClick={mode === "avoir" ? handleAvoir : handleRefund}
                disabled={selectedItemIds.size === 0 || isPending}
                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                  mode === "avoir"
                    ? "bg-amber-500 text-white hover:bg-amber-600"
                    : "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                }`}
              >
                {isPending ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : mode === "avoir" ? (
                  <Ticket size={14} />
                ) : (
                  <Banknote size={14} />
                )}
                {mode === "avoir"
                  ? `Créer l'avoir (${selectedTotal.toLocaleString("fr-TN")} DT)`
                  : `Rembourser ${selectedTotal.toLocaleString("fr-TN")} DT`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
