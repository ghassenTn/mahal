import { useState, useRef, useCallback, useEffect, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Plus, Trash2, ChevronRight,
  Smartphone, Box, Truck, MapPin, Search, X, ScanLine, Volume2,
  Pencil, AlertTriangle, Save,
} from "lucide-react";
import {
  usePurchase,
  useUpdatePurchase,
  useAddPurchaseItem,
  useRemovePurchaseItem,
  useUpdatePurchaseItem,
  useSuppliers,
  type PurchaseItemIn,
  type PurchaseItemOut,
  type PurchaseItemUpdateIn,
} from "@/hooks/use-achat";
import { useEmplacements } from "@/hooks/use-inventory";
import { useProducts, type Product } from "@/hooks/use-catalog";
import { EmptyState, ConfirmDialog } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

// ---------------------------------------------------------------------------
// Audio beep helper (Web Audio API)
// ---------------------------------------------------------------------------
const beepCtx =
  typeof AudioContext !== "undefined"
    ? new AudioContext()
    : typeof (window as /* eslint-disable-line */ any).webkitAudioContext !== "undefined"
      ? new (window as /* eslint-disable-line */ any).webkitAudioContext()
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

function playErrorBeep() {
  playBeep(300, 200);
}

// ---------------------------------------------------------------------------
// Edit Purchase View
// ---------------------------------------------------------------------------
export function EditPurchaseView({
  purchaseId,
  onBack,
  onSaved,
}: {
  purchaseId: number;
  onBack: () => void;
  onSaved: (purchaseId: number) => void;
}) {
  const { data: purchase, isLoading } = usePurchase(purchaseId);
  const { data: suppliers = [] } = useSuppliers();
  const { data: emplacements = [] } = useEmplacements();
  const { data: products = [] } = useProducts();

  const updateMut = useUpdatePurchase();
  const addItemMut = useAddPurchaseItem();
  const removeItemMut = useRemovePurchaseItem();
  const updateItemMut = useUpdatePurchaseItem();

  // ── Header fields (local state synced from purchase) ──
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [locationId, setLocationId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [headerDirty, setHeaderDirty] = useState(false);

  const [error, setError] = useState("");

  // ── Product search / picker ───────────────────────
  const [productSearch, setProductSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // ── IMEI scanner state ────────────────────────────
  const [scanTarget, setScanTarget] = useState<{ product: Product; itemId: number } | null>(null);
  const [scanInput, setScanInput] = useState("");
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const scanRef = useRef<HTMLInputElement>(null);

  // ── Pending scan: collect serials BEFORE creating item ──
  const [pendingScan, setPendingScan] = useState<{ product: Product; serials: string[] } | null>(null);

  // ── Inline edit state for each item ───────────────
  const [editingItem, setEditingItem] = useState<{
    id: number;
    quantity: number;
    unitCost: string;
    serialInput: string;
  } | null>(null);

  // ── Remove item confirm ───────────────────────────
  const [removeItemTarget, setRemoveItemTarget] = useState<number | null>(null);

  // Sync header fields when purchase first loads or changes
  useEffect(() => {
    if (purchase && !headerDirty) {
      setSupplierId(purchase.supplier_id);
      setLocationId(purchase.location_id);
      setNotes(purchase.notes ?? "");
    }
  }, [purchase, headerDirty]);

  // Focus scanner input whenever target changes
  useEffect(() => {
    if (scanTarget || pendingScan) {
      setTimeout(() => scanRef.current?.focus(), 50);
    }
  }, [scanTarget, pendingScan]);

  const filteredProducts = productSearch.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
          p.barcode.toLowerCase().includes(productSearch.toLowerCase()),
      )
    : [];

  const canEdit = purchase ? (purchase.status === "draft" || purchase.status === "validated") : false;
  const isValidated = purchase?.status === "validated";
  const totalCost = purchase
    ? purchase.items.reduce((sum, it) => sum + Number(it.unit_cost) * it.quantity, 0)
    : 0;
  const totalQty = purchase
    ? purchase.items.reduce((s, it) => s + it.quantity, 0)
    : 0;

  // ─── Add product ─────────────────────────────────
  const addProduct = useCallback(
    async (product: Product) => {
      if (!purchase) return;
      setError("");
      setProductSearch("");
      setPickerOpen(false);

      // For serialized products, open scanner first to collect serials
      if (product.is_serialized) {
        setPendingScan({ product, serials: [] });
        setScanInput("");
        setScanFeedback(null);
        return;
      }

      const data: PurchaseItemIn = {
        product_id: product.id,
        unit_cost: Number(product.cost_price) || 0,
        quantity: 1,
        serial_numbers: [],
      };

      try {
        await addItemMut.mutateAsync({ purchaseId: purchase.id, data });
        playBeep(1200, 80);
      } catch (err) {
        setError((err as ApiError).detail ?? "Erreur ajout article");
      }
    },
    [purchase, addItemMut],
  );

  // ─── Pending scan: handle IMEI scan (pre-add mode) ──
  const handlePendingScanSubmit = useCallback(() => {
    if (!pendingScan || !purchase) return;
    const imei = scanInput.trim();
    if (!imei) return;

    // Check duplicate in pending list
    if (pendingScan.serials.includes(imei)) {
      playErrorBeep();
      setScanFeedback(`⚠ ${imei} — déjà scanné`);
      setScanInput("");
      return;
    }

    // Check duplicate in existing items
    const alreadyExists = purchase.items.some((it) =>
      it.serial_numbers.includes(imei),
    );
    if (alreadyExists) {
      playErrorBeep();
      setScanFeedback(`⚠ ${imei} — déjà dans un autre article`);
      setScanInput("");
      return;
    }

    setPendingScan({ ...pendingScan, serials: [...pendingScan.serials, imei] });
    playBeep(1400, 60);
    setScanFeedback(`✓ ${imei}`);
    setScanInput("");
    setTimeout(() => setScanFeedback(null), 1500);
  }, [pendingScan, scanInput, purchase]);

  // ─── Confirm pending scan: create item with collected serials ──
  const confirmPendingScan = useCallback(async () => {
    if (!pendingScan || pendingScan.serials.length === 0 || !purchase) return;

    const data: PurchaseItemIn = {
      product_id: pendingScan.product.id,
      unit_cost: Number(pendingScan.product.cost_price) || 0,
      quantity: pendingScan.serials.length,
      serial_numbers: pendingScan.serials,
    };

    try {
      await addItemMut.mutateAsync({ purchaseId: purchase.id, data });
      playBeep(1200, 80);
      setPendingScan(null);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur ajout article");
    }
  }, [pendingScan, purchase, addItemMut]);

  // ─── Scanner: handle IMEI scan ────────────────────
  const handleScanSubmit = useCallback(async () => {
    if (!scanTarget || !purchase) return;
    const imei = scanInput.trim();
    if (!imei) return;

    // Check if already exists in current items
    const alreadyExists = purchase.items.some((it) =>
      it.serial_numbers.includes(imei),
    );
    if (alreadyExists) {
      playErrorBeep();
      setScanFeedback(`⚠ ${imei} — déjà scanné`);
      setScanInput("");
      return;
    }

    // Find current item's serial numbers
    const currentItem = purchase.items.find((it) => it.id === scanTarget.itemId);
    if (!currentItem) return;

    const newSerials = [...currentItem.serial_numbers, imei];

    try {
      await updateItemMut.mutateAsync({
        purchaseId: purchase.id,
        itemId: scanTarget.itemId,
        data: {
          serial_numbers: newSerials,
          unit_cost: Number(currentItem.unit_cost),
        },
      });
      playBeep(1400, 60);
      setScanFeedback(`✓ ${imei}`);
      setScanInput("");
      setTimeout(() => setScanFeedback(null), 1500);
    } catch (err) {
      playErrorBeep();
      setScanFeedback(`⚠ ${(err as ApiError).detail ?? "Erreur"}`);
      setScanInput("");
    }
  }, [scanTarget, scanInput, purchase, updateItemMut]);

  // ─── Remove item ──────────────────────────────────
  const handleRemoveItem = async () => {
    if (removeItemTarget === null || !purchase) return;
    setError("");
    try {
      await removeItemMut.mutateAsync({
        purchaseId: purchase.id,
        itemId: removeItemTarget,
      });
      setRemoveItemTarget(null);
      if (scanTarget?.itemId === removeItemTarget) setScanTarget(null);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
      setRemoveItemTarget(null);
    }
  };

  // ─── Remove serial from an item ───────────────────
  const removeSerial = async (item: PurchaseItemOut, sn: string) => {
    if (!purchase) return;
    const newSerials = item.serial_numbers.filter((s) => s !== sn);
    try {
      await updateItemMut.mutateAsync({
        purchaseId: purchase.id,
        itemId: item.id,
        data: {
          serial_numbers: newSerials,
          unit_cost: Number(item.unit_cost),
        },
      });
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  // ─── Save item inline edit ────────────────────────
  const handleSaveItem = async () => {
    if (!editingItem || !purchase) return;
    setError("");

    const item = purchase.items.find((it) => it.id === editingItem.id);
    if (!item) return;

    const isSerialized = item.serial_numbers.length > 0;
    const data: PurchaseItemUpdateIn = {
      unit_cost: Number(editingItem.unitCost) || 0,
    };

    if (isSerialized) {
      const sns = editingItem.serialInput
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (sns.length === 0) {
        setError("Au moins un N/S requis");
        return;
      }
      data.serial_numbers = sns;
    } else {
      if (editingItem.quantity <= 0) {
        setError("Quantité invalide");
        return;
      }
      data.quantity = editingItem.quantity;
    }

    try {
      await updateItemMut.mutateAsync({
        purchaseId: purchase.id,
        itemId: editingItem.id,
        data,
      });
      setEditingItem(null);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  // ─── Save header ──────────────────────────────────
  const handleSaveHeader = async () => {
    if (!purchase) return;
    setError("");
    try {
      await updateMut.mutateAsync({
        id: purchase.id,
        data: {
          supplier_id: supplierId,
          location_id: locationId,
          notes: notes.trim() || null,
        },
      });
      setHeaderDirty(false);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  // ─── Start editing an item ────────────────────────
  const startEditItem = (item: PurchaseItemOut) => {
    setEditingItem({
      id: item.id,
      quantity: item.quantity,
      unitCost: String(item.unit_cost),
      serialInput: item.serial_numbers.join("\n"),
    });
  };

  // ─── Find scanner target item ─────────────────────
  const scanTargetItem = scanTarget && purchase
    ? purchase.items.find((it) => it.id === scanTarget.itemId)
    : null;

  if (isLoading || !purchase) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux bons d'achat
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

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
        {/* ─── Left: Header info (editable) ──────────── */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">En-tête</h3>
              <span className="text-[10px] font-mono text-muted-foreground">
                {purchase.reference}
              </span>
            </div>

            <div className="space-y-4">
              {/* Supplier */}
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Truck size={11} /> Fournisseur
                </div>
                <select
                  value={supplierId ?? ""}
                  onChange={(e) => {
                    setSupplierId(e.target.value ? Number(e.target.value) : null);
                    setHeaderDirty(true);
                  }}
                  className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                >
                  <option value="">— Aucun —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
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
                  onChange={(e) => {
                    setLocationId(e.target.value ? Number(e.target.value) : null);
                    setHeaderDirty(true);
                  }}
                  className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                >
                  <option value="">— Par défaut —</option>
                  {emplacements.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
                  Notes
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setHeaderDirty(true);
                  }}
                  placeholder="Notes optionnelles..."
                  rows={2}
                  className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                />
              </div>

              {/* Save header button */}
              {headerDirty && (
                <button
                  type="button"
                  onClick={handleSaveHeader}
                  disabled={updateMut.isPending}
                  className="w-full py-2.5 rounded-md font-medium text-sm bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {updateMut.isPending ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <>
                      <Save size={14} />
                      Enregistrer l'en-tête
                    </>
                  )}
                </button>
              )}

              {/* Stats */}
              <div className="border-t border-border pt-4">
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2">
                  Récapitulatif
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xl font-bold text-foreground tabular-nums">
                      {purchase.items.length}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Articles</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-foreground tabular-nums">
                      {totalQty}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Quantité totale</div>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider">
                    Coût total
                  </div>
                  <span className="text-lg font-bold text-primary tabular-nums">
                    {Number(purchase.total_cost).toFixed(2)} DT
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Done button */}
          <button
            type="button"
            onClick={() => onSaved(purchase.id)}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            Terminé
            <ChevronRight size={14} />
          </button>
        </div>

        {/* ─── Right: Articles ─────────────────────── */}
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-foreground">Articles</h3>

          {/* ── Inline product search bar ────────────── */}
          {canEdit && (
            <div className="relative">
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-muted/50 border border-border focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/50 transition-all">
                <Search size={15} className="text-muted-foreground shrink-0" />
                <input
                  ref={searchRef}
                  value={productSearch}
                  onChange={(e) => {
                    setProductSearch(e.target.value);
                    setPickerOpen(e.target.value.trim().length > 0);
                  }}
                  onFocus={() => {
                    if (productSearch.trim()) setPickerOpen(true);
                  }}
                  placeholder="Rechercher ou scanner un produit (nom / code-barres)…"
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                  autoComplete="off"
                />
                {productSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearch("");
                      setPickerOpen(false);
                    }}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Floating dropdown results */}
              {pickerOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border rounded-md border border-border shadow-2xl max-h-64 overflow-y-auto scrollbar-thin">
                  {filteredProducts.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">
                      Aucun produit trouvé
                    </p>
                  ) : (
                    filteredProducts.slice(0, 15).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProduct(p)}
                        disabled={addItemMut.isPending}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors border-b border-border/30 last:border-0 disabled:opacity-50"
                      >
                        {p.is_serialized ? (
                          <Smartphone size={15} className="text-orange-400 shrink-0" />
                        ) : (
                          <Box size={15} className="text-primary shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-foreground truncate">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {p.barcode || "—"} · {p.is_serialized ? "Sérialisé" : "Standard"} ·
                            Coût: {Number(p.cost_price).toFixed(2)} DT
                          </div>
                        </div>
                        <Plus size={14} className="text-muted-foreground shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── IMEI Scanner bar (existing item mode) ──── */}
          {scanTarget && scanTargetItem && (
            <div className="rounded-md border-2 border-orange-500/40 bg-orange-500/5 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ScanLine size={16} className="text-orange-400 animate-pulse" />
                  <span className="text-sm font-semibold text-orange-300">
                    Scanner IMEI — {scanTarget.product.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setScanTarget(null)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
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
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleScanSubmit();
                      }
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
                  disabled={!scanInput.trim() || updateItemMut.isPending}
                  className="px-4 py-2.5 rounded-md text-sm font-medium bg-orange-500 text-white hover:bg-orange-600 transition-all active:scale-[0.97] disabled:opacity-40"
                >
                  <Plus size={15} />
                </button>
              </div>

              {scanFeedback && (
                <div
                  className={`flex items-center gap-2 text-xs font-medium ${
                    scanFeedback.startsWith("✓") ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  <Volume2 size={12} />
                  {scanFeedback}
                </div>
              )}

              <div className="text-[10px] text-muted-foreground">
                {scanTargetItem.serial_numbers.length} IMEI scanné(s)
              </div>
            </div>
          )}

          {/* ── IMEI Scanner bar (pending add mode) ──── */}
          {pendingScan && (
            <div className="rounded-md border-2 border-emerald-500/40 bg-emerald-500/5 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ScanLine size={16} className="text-emerald-400 animate-pulse" />
                  <span className="text-sm font-semibold text-emerald-300">
                    Nouvel article — {pendingScan.product.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => { setPendingScan(null); setScanFeedback(null); }}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Scannez au moins un IMEI puis confirmez pour ajouter l'article.
              </p>

              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-md bg-muted/50 border border-emerald-500/30 focus-within:border-emerald-400 transition-all">
                  <ScanLine size={14} className="text-emerald-400 shrink-0" />
                  <input
                    ref={scanRef}
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handlePendingScanSubmit();
                      }
                    }}
                    placeholder="Scannez ou tapez l'IMEI…"
                    className="flex-1 bg-transparent text-sm font-mono text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                    autoComplete="off"
                    autoFocus
                  />
                </div>
                <button
                  type="button"
                  onClick={handlePendingScanSubmit}
                  disabled={!scanInput.trim()}
                  className="px-4 py-2.5 rounded-md text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 transition-all active:scale-[0.97] disabled:opacity-40"
                >
                  <Plus size={15} />
                </button>
              </div>

              {scanFeedback && (
                <div
                  className={`flex items-center gap-2 text-xs font-medium ${
                    scanFeedback.startsWith("✓") ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  <Volume2 size={12} />
                  {scanFeedback}
                </div>
              )}

              {/* Show collected serials as badges */}
              {pendingScan.serials.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {pendingScan.serials.map((sn) => (
                    <span
                      key={sn}
                      className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 group/sn"
                    >
                      {sn}
                      <button
                        type="button"
                        onClick={() =>
                          setPendingScan((prev) =>
                            prev
                              ? { ...prev, serials: prev.serials.filter((s) => s !== sn) }
                              : prev,
                          )
                        }
                        className="opacity-0 group-hover/sn:opacity-100 text-red-400 hover:text-red-300 transition-opacity"
                      >
                        <X size={9} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="text-[10px] text-muted-foreground">
                  {pendingScan.serials.length} IMEI scanné(s)
                </div>
                <button
                  type="button"
                  onClick={confirmPendingScan}
                  disabled={pendingScan.serials.length === 0 || addItemMut.isPending}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-40 transition-all active:scale-[0.97] flex items-center gap-1.5"
                >
                  {addItemMut.isPending ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Save size={12} />
                  )}
                  Confirmer ({pendingScan.serials.length})
                </button>
              </div>
            </div>
          )}

          {/* ── Items table ────────────────────────── */}
          {purchase.items.length === 0 ? (
            <EmptyState
              icon={<Search size={22} />}
              label="Aucun article"
              sublabel="Recherchez un produit ci-dessus pour l'ajouter"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="text-left px-3 py-2.5 font-semibold">Produit</th>
                    <th className="text-center px-3 py-2.5 font-semibold w-24">Qté</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-28">P.U.</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-28">Total</th>
                    <th className="px-3 py-2.5 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {purchase.items.map((item, i) => {
                    const isSerialized = item.serial_numbers.length > 0;
                    const isScanning = scanTarget?.itemId === item.id;
                    const isEditing = editingItem?.id === item.id;

                    // Find matching product for scanner
                    const matchedProduct = products.find((p) => p.id === item.product_id);

                    if (isEditing && editingItem) {
                      // ── Inline edit row ────────────
                      const parsedCost = Number(editingItem.unitCost) || 0;
                      const currentQty = isSerialized
                        ? editingItem.serialInput.split("\n").filter((s) => s.trim()).length
                        : editingItem.quantity;
                      const computedTotal = (parsedCost * currentQty).toFixed(2);

                      return (
                        <tr
                          key={item.id}
                          className="bg-primary/5 border-l-2 border-l-primary"
                          style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                        >
                          <td className="px-3 py-2">
                            <div className="flex items-start gap-2">
                              {isSerialized ? (
                                <Smartphone size={14} className="text-orange-400 shrink-0 mt-0.5" />
                              ) : (
                                <Box size={14} className="text-primary shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <span className="text-sm font-medium text-foreground">
                                  {item.product_name}
                                </span>
                                {isSerialized && (
                                  <div className="mt-1">
                                    <textarea
                                      value={editingItem.serialInput}
                                      onChange={(e) =>
                                        setEditingItem((prev) =>
                                          prev ? { ...prev, serialInput: e.target.value } : prev,
                                        )
                                      }
                                      placeholder="IMEI (un par ligne)"
                                      rows={Math.max(
                                        2,
                                        editingItem.serialInput.split("\n").length,
                                      )}
                                      className="w-full px-2 py-1 rounded-lg bg-background border border-primary/30 text-foreground text-[11px] font-mono placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
                                    />
                                    <p className="text-[9px] text-muted-foreground mt-0.5">
                                      {
                                        editingItem.serialInput
                                          .split("\n")
                                          .filter((s) => s.trim()).length
                                      }{" "}
                                      N/S
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-2 text-center">
                            {isSerialized ? (
                              <span className="text-sm text-muted-foreground tabular-nums">
                                {currentQty}
                              </span>
                            ) : (
                              <input
                                type="number"
                                min="1"
                                value={editingItem.quantity}
                                onChange={(e) =>
                                  setEditingItem((prev) =>
                                    prev
                                      ? { ...prev, quantity: Number(e.target.value) }
                                      : prev,
                                  )
                                }
                                className="w-16 px-2 py-1.5 rounded-lg bg-background border border-primary/30 text-foreground text-sm text-center tabular-nums outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                              />
                            )}
                          </td>

                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editingItem.unitCost}
                              onChange={(e) =>
                                setEditingItem((prev) =>
                                  prev ? { ...prev, unitCost: e.target.value } : prev,
                                )
                              }
                              className="w-24 px-2 py-1.5 rounded-lg bg-background border border-primary/30 text-foreground text-sm text-right tabular-nums outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                            />
                          </td>

                          <td className="px-3 py-2 text-right text-sm font-semibold tabular-nums text-primary">
                            {computedTotal} DT
                          </td>

                          <td className="px-3 py-2">
                            <div className="flex items-center justify-end gap-0.5">
                              <button
                                onClick={handleSaveItem}
                                disabled={updateItemMut.isPending}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 transition-colors"
                                title="Enregistrer"
                              >
                                {updateItemMut.isPending ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Save size={13} />
                                )}
                              </button>
                              <button
                                onClick={() => setEditingItem(null)}
                                disabled={updateItemMut.isPending}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                title="Annuler"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    // ── Normal read row ──────────────
                    return (
                      <tr
                        key={item.id}
                        className={`group transition-colors ${
                          isScanning ? "bg-orange-500/5" : "hover:bg-muted/30"
                        }`}
                        style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                      >
                        {/* Product name + serial badges */}
                        <td className="px-3 py-3">
                          <div className="flex items-start gap-2">
                            {isSerialized ? (
                              <Smartphone
                                size={14}
                                className="text-orange-400 shrink-0 mt-0.5"
                              />
                            ) : (
                              <Box size={14} className="text-primary shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <span className="text-sm font-medium text-foreground">
                                {item.product_name}
                              </span>
                              {item.serial_numbers.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  {item.serial_numbers.map((sn) => (
                                    <span
                                      key={sn}
                                      className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-300 group/sn"
                                    >
                                      {sn}
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            removeSerial(item, sn);
                                          }}
                                          className="opacity-0 group-hover/sn:opacity-100 text-red-400 hover:text-red-300 transition-opacity"
                                        >
                                          <X size={9} />
                                        </button>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {isSerialized && canEdit && !isScanning && matchedProduct && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setScanTarget({ product: matchedProduct, itemId: item.id });
                                    setScanInput("");
                                    setScanFeedback(null);
                                  }}
                                  className="mt-1 flex items-center gap-1 text-[10px] text-orange-400/70 hover:text-orange-400 transition-colors"
                                >
                                  <ScanLine size={10} />
                                  Scanner IMEI
                                </button>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Quantity */}
                        <td className="px-3 py-3 text-center">
                          <span className="text-sm text-muted-foreground tabular-nums">
                            {item.quantity}
                          </span>
                        </td>

                        {/* Unit cost */}
                        <td className="px-3 py-3 text-right">
                          <span className="text-sm text-muted-foreground tabular-nums">
                            {Number(item.unit_cost).toFixed(2)}
                          </span>
                        </td>

                        {/* Total */}
                        <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums">
                          {Number(item.total_cost).toFixed(2)} DT
                        </td>

                        {/* Actions */}
                        {canEdit && (
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-end gap-0.5">
                              <button
                                onClick={() => startEditItem(item)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                                title="Modifier"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => setRemoveItemTarget(item.id)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                title="Supprimer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border">
                    <td
                      colSpan={3}
                      className="px-3 pt-3 text-right text-sm font-semibold text-foreground"
                    >
                      Total
                    </td>
                    <td className="px-3 pt-3 text-right text-sm font-bold text-primary tabular-nums">
                      {Number(purchase.total_cost).toFixed(2)} DT
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Remove item confirm */}
      <ConfirmDialog
        open={removeItemTarget !== null}
        onClose={() => setRemoveItemTarget(null)}
        onConfirm={handleRemoveItem}
        title="Retirer l'article"
        message={
          isValidated
            ? "Cet article sera retiré et le stock sera ajusté. Continuer ?"
            : "Êtes-vous sûr de vouloir retirer cet article du bon d'achat ?"
        }
        loading={removeItemMut.isPending}
        confirmLabel="Retirer"
      />
    </div>
  );
}
