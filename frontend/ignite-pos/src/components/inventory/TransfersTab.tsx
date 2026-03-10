import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  Search,
  Package,
  ArrowRightLeft,
  MapPin,
  MessageSquare,
  Smartphone,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  X,
  ScanBarcode,
  CheckCheck,
} from "lucide-react";
import {
  useEmplacements,
  useStock,
  useSerialUnits,
  useTransferStock,
  useBulkTransferStock,
} from "@/hooks/use-inventory";
import { useProducts, type Product } from "@/hooks/use-catalog";
import { EmptyState } from "@/components/catalog/CategoriesTab";

// ---------------------------------------------------------------------------
// Transfers Tab — Transfer stock between emplacements
// ---------------------------------------------------------------------------
export function TransfersTab() {
  // ── Selection state ──
  const [productSearch, setProductSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sourceId, setSourceId] = useState<number | undefined>();
  const [destId, setDestId] = useState<number | undefined>();
  const [quantity, setQuantity] = useState(1);
  const [selectedSerialIds, setSelectedSerialIds] = useState<number[]>([]);
  const [notes, setNotes] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);

  // Scanner state
  const [scanInput, setScanInput] = useState("");
  const [scanFeedback, setScanFeedback] = useState<{ type: "ok" | "err" | "dup"; msg: string } | null>(null);
  const scanRef = useRef<HTMLInputElement>(null);

  // ── Data hooks — load products ONCE, filter client-side ──
  const { data: emplacements = [] } = useEmplacements();
  const { data: allProducts = [] } = useProducts();

  // Client-side filter — instant, no API round-trip per keystroke
  const filteredProducts = useMemo(() => {
    if (!productSearch || selectedProduct) return [];
    const q = productSearch.toLowerCase();
    return allProducts
      .filter((p) =>
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [productSearch, selectedProduct, allProducts]);

  // Only fetch stock when we have a source selected
  const { data: stockEntries = [] } = useStock(
    sourceId ? { location_id: sourceId } : undefined,
  );
  // Only fetch serials when we actually need them
  const { data: serialUnits = [] } = useSerialUnits(
    selectedProduct?.is_serialized && sourceId
      ? { product_id: selectedProduct.id, location_id: sourceId, status: "in_stock" }
      : undefined,
  );
  const transferMut = useTransferStock();
  const bulkTransferMut = useBulkTransferStock();

  // ── Derived ──
  const stockAtSource = useMemo(() => {
    if (!selectedProduct || !sourceId) return null;
    return stockEntries.find(
      (s) => s.product_id === selectedProduct.id && s.location_id === sourceId,
    ) ?? null;
  }, [stockEntries, selectedProduct, sourceId]);

  const availableQty = stockAtSource?.quantity ?? 0;
  const isSerialized = selectedProduct?.is_serialized ?? false;

  const canTransfer =
    selectedProduct &&
    sourceId &&
    destId &&
    sourceId !== destId &&
    (isSerialized ? selectedSerialIds.length > 0 : quantity > 0 && quantity <= availableQty);

  const isPending = transferMut.isPending || bulkTransferMut.isPending;
  const isSuccess = transferMut.isSuccess || bulkTransferMut.isSuccess;
  const isError = transferMut.isError || bulkTransferMut.isError;
  const errorMsg = (transferMut.error as any)?.message ?? (bulkTransferMut.error as any)?.message ?? "Erreur lors du transfert";

  // Clear scan feedback after 3s
  useEffect(() => {
    if (!scanFeedback) return;
    const t = setTimeout(() => setScanFeedback(null), 3000);
    return () => clearTimeout(t);
  }, [scanFeedback]);

  // ── Handlers ──
  const handleSelectProduct = (p: Product) => {
    setSelectedProduct(p);
    setProductSearch(p.name);
    setShowDropdown(false);
    // Reset dependent state
    setSelectedSerialIds([]);
    setQuantity(1);
    setScanInput("");
    setScanFeedback(null);
  };

  const toggleSerial = useCallback((id: number) => {
    setSelectedSerialIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const selectAllSerials = useCallback(() => {
    setSelectedSerialIds(serialUnits.map((su) => su.id));
  }, [serialUnits]);

  const deselectAllSerials = useCallback(() => {
    setSelectedSerialIds([]);
  }, []);

  const removeSerial = useCallback((id: number) => {
    setSelectedSerialIds((prev) => prev.filter((x) => x !== id));
  }, []);

  // Barcode scanner handler — matches scanned text against serial numbers
  const handleScan = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;

      const match = serialUnits.find(
        (su) => su.serial_number.toLowerCase() === trimmed.toLowerCase(),
      );

      if (!match) {
        setScanFeedback({ type: "err", msg: `"${trimmed}" non trouvé dans cet emplacement` });
        return;
      }
      if (selectedSerialIds.includes(match.id)) {
        setScanFeedback({ type: "dup", msg: `"${trimmed}" déjà sélectionné` });
        return;
      }

      setSelectedSerialIds((prev) => [...prev, match.id]);
      setScanFeedback({ type: "ok", msg: `✓ ${match.serial_number} ajouté` });
      setScanInput("");
      // Re-focus scanner input for next scan
      setTimeout(() => scanRef.current?.focus(), 50);
    },
    [serialUnits, selectedSerialIds],
  );

  const handleTransfer = () => {
    if (!selectedProduct || !sourceId || !destId) return;

    const onSuccess = () => {
      setSelectedProduct(null);
      setProductSearch("");
      setSourceId(undefined);
      setDestId(undefined);
      setQuantity(1);
      setSelectedSerialIds([]);
      setNotes("");
      setScanInput("");
      setScanFeedback(null);
    };

    if (isSerialized && selectedSerialIds.length > 0) {
      // Use bulk endpoint for serial transfers
      bulkTransferMut.mutate(
        {
          product_id: selectedProduct.id,
          from_location_id: sourceId,
          to_location_id: destId,
          serial_unit_ids: selectedSerialIds,
          notes,
        },
        { onSuccess },
      );
    } else {
      // Standard product transfer
      transferMut.mutate(
        {
          product_id: selectedProduct.id,
          from_location_id: sourceId,
          to_location_id: destId,
          quantity,
          notes,
        },
        { onSuccess },
      );
    }
  };

  const handleReset = () => {
    setSelectedProduct(null);
    setProductSearch("");
    setSourceId(undefined);
    setDestId(undefined);
    setQuantity(1);
    setSelectedSerialIds([]);
    setNotes("");
    setScanInput("");
    setScanFeedback(null);
    transferMut.reset();
    bulkTransferMut.reset();
  };

  // Filter emplacements for destination (exclude source)
  const destEmplacements = emplacements.filter((e) => e.id !== sourceId);

  // Selected serial objects for display
  const selectedSerials = useMemo(
    () => serialUnits.filter((su) => selectedSerialIds.includes(su.id)),
    [serialUnits, selectedSerialIds],
  );

  return (
    <div className="flex gap-4 h-[calc(100vh-160px)] min-h-[500px]">
      {/* ═══ LEFT PANEL — Form ═══════════════════════ */}
      <div className="w-[360px] flex-shrink-0 flex flex-col gap-3 overflow-y-auto pr-1">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <ArrowRightLeft size={18} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-foreground leading-tight">Transfert</h2>
            <p className="text-[11px] text-muted-foreground">Déplacer du stock entre emplacements</p>
          </div>
        </div>

        {/* Product search */}
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Package size={10} /> Produit
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/50 transition-all">
              <Search size={13} className="text-muted-foreground flex-shrink-0" />
              <input
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value);
                  setShowDropdown(true);
                  if (!e.target.value) setSelectedProduct(null);
                }}
                onFocus={() => { if (productSearch) setShowDropdown(true); }}
                placeholder="Rechercher ou scanner..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
              />
            </div>

            {showDropdown && productSearch && filteredProducts.length > 0 && !selectedProduct && (
              <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 bg-card border border-border rounded-lg max-h-52 overflow-y-auto shadow-xl">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleSelectProduct(p)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/40 transition-colors first:rounded-t-lg last:rounded-b-lg"
                  >
                    <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center shrink-0">
                      {p.is_serialized ? <Smartphone size={11} className="text-primary" /> : <Package size={11} className="text-primary" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">{p.name}</div>
                      <div className="text-[10px] text-muted-foreground">{p.is_serialized ? "Sérialisé" : "Standard"} • Stock: {p.stock_qty}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedProduct && (
            <div className="flex items-center gap-2.5 mt-3 p-2 rounded-md bg-muted/30 border border-border/50">
              <div className="w-7 h-7 rounded bg-primary/10 flex items-center justify-center shrink-0">
                {isSerialized ? <Smartphone size={13} className="text-primary" /> : <Package size={13} className="text-primary" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-foreground truncate">{selectedProduct.name}</div>
                <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <span className={`px-1 py-px rounded text-[9px] font-medium ${isSerialized ? "bg-violet-500/10 text-violet-400" : "bg-blue-500/10 text-blue-400"}`}>
                    {isSerialized ? "Sérialisé" : "Standard"}
                  </span>
                  {selectedProduct.barcode && <span className="opacity-60">• {selectedProduct.barcode}</span>}
                </div>
              </div>
              <span className={`text-xs font-bold tabular-nums ${selectedProduct.stock_qty > 0 ? "text-emerald-400" : "text-red-400"}`}>
                {selectedProduct.stock_qty}
              </span>
            </div>
          )}
        </div>

        {/* Source → Destination */}
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="space-y-3">
            <div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                <MapPin size={10} className="text-orange-500" /> Source
              </div>
              <select
                value={sourceId ?? ""}
                onChange={(e) => {
                  setSourceId(e.target.value ? Number(e.target.value) : undefined);
                  setSelectedSerialIds([]);
                  setScanInput("");
                  setScanFeedback(null);
                }}
                className="w-full px-3 py-2 rounded-md bg-muted/50 border border-border text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all cursor-pointer"
              >
                <option value="">Sélectionner</option>
                {emplacements.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-center">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <ArrowRight size={14} className="text-primary rotate-90" />
              </div>
            </div>
            <div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                <MapPin size={10} className="text-emerald-500" /> Destination
              </div>
              <select
                value={destId ?? ""}
                onChange={(e) => setDestId(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full px-3 py-2 rounded-md bg-muted/50 border border-border text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all cursor-pointer"
              >
                <option value="">Sélectionner</option>
                {destEmplacements.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
          </div>
          {sourceId && destId && sourceId === destId && (
            <div className="flex items-center gap-1.5 text-[11px] text-amber-400 mt-2.5 px-2 py-1.5 rounded bg-amber-500/10 border border-amber-500/20">
              <AlertTriangle size={11} /> Source et destination identiques
            </div>
          )}
          {selectedProduct && sourceId && !isSerialized && (
            <div className="mt-3 p-2.5 rounded-md bg-accent/20 border border-border/40">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">Stock source</span>
                <span className={`text-xs font-bold tabular-nums ${availableQty > 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {availableQty}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Quantity (standard products only) */}
        {selectedProduct && sourceId && !isSerialized && (
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Package size={10} /> Quantité
            </div>
            {availableQty > 0 ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={availableQty}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(availableQty, Number(e.target.value))))}
                  className="w-20 px-3 py-2 rounded-md bg-muted/50 border border-border text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all tabular-nums text-center"
                />
                <span className="text-xs text-muted-foreground">/ {availableQty}</span>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground/60">Aucun stock</div>
            )}
          </div>
        )}

        {/* Notes */}
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <MessageSquare size={10} /> Commentaire
            <span className="ml-auto text-muted-foreground/50 normal-case tracking-normal">optionnel</span>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Note sur ce transfert..."
            rows={2}
            className="w-full px-3 py-2 rounded-md bg-muted/50 border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
          />
        </div>

        {/* Summary + Action */}
        <div className="mt-auto space-y-2">
          {/* Transfer summary strip */}
          {selectedProduct && sourceId && destId && sourceId !== destId && (
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
              <div className="flex items-center justify-center gap-3 text-xs">
                <span className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">
                  {emplacements.find((e) => e.id === sourceId)?.name}
                </span>
                <ArrowRight size={14} className="text-primary" />
                <span className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">
                  {emplacements.find((e) => e.id === destId)?.name}
                </span>
              </div>
              <div className="text-center text-[10px] text-muted-foreground mt-1 tabular-nums">
                {isSerialized
                  ? `${selectedSerialIds.length} unité${selectedSerialIds.length !== 1 ? "s" : ""} série`
                  : `${quantity} unité${quantity !== 1 ? "s" : ""}`}
              </div>
            </div>
          )}

          {isSuccess && (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 px-2.5 py-1.5 rounded bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 size={12} /> Transfert effectué avec succès
            </div>
          )}
          {isError && (
            <div className="flex items-center gap-1.5 text-[11px] text-red-400 px-2.5 py-1.5 rounded bg-red-500/10 border border-red-500/20">
              <AlertTriangle size={12} /> {errorMsg}
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="px-3 py-2.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
            >
              Réinitialiser
            </button>
            <button
              disabled={!canTransfer || isPending}
              onClick={handleTransfer}
              className="flex-1 py-2.5 rounded-lg font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isPending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>
                  <ArrowRightLeft size={15} />
                  {isSerialized && selectedSerialIds.length > 1
                    ? `Transférer ${selectedSerialIds.length} unités`
                    : "Transférer"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ═══ RIGHT PANEL — Serial list / Info ════════ */}
      <div className="flex-1 bg-card border border-border rounded-lg flex flex-col overflow-hidden min-w-0">
        {!selectedProduct ? (
          /* Empty state */
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<Package size={22} />}
              label="Aucun produit sélectionné"
              sublabel="Sélectionnez un produit pour configurer le transfert"
            />
          </div>
        ) : !isSerialized ? (
          /* Standard product — info panel */
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto">
                <Package size={28} className="text-blue-500" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">{selectedProduct.name}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Produit standard — saisissez la quantité à gauche
                </div>
              </div>
              {sourceId && (
                <div className="flex items-center justify-center gap-4 pt-2">
                  <div className="text-center">
                    <div className="text-2xl font-bold tabular-nums text-foreground">{availableQty}</div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Disponible</div>
                  </div>
                  <ArrowRight size={16} className="text-primary" />
                  <div className="text-center">
                    <div className="text-2xl font-bold tabular-nums text-primary">{quantity}</div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">À transférer</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : !sourceId ? (
          /* Serialized but no source yet */
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<MapPin size={22} />}
              label="Sélectionnez une source"
              sublabel="Choisissez l'emplacement source pour voir les unités série"
            />
          </div>
        ) : serialUnits.length === 0 ? (
          /* Serialized but no serials at source */
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<Smartphone size={22} />}
              label="Aucune unité série"
              sublabel="Aucune unité disponible à cet emplacement"
            />
          </div>
        ) : (
          /* Serialized — scanner + list */
          <>
            {/* Top bar: scanner + actions */}
            <div className="p-4 border-b border-border space-y-3">
              {/* Scanner row */}
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-lg bg-muted/50 border border-border focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/50 transition-all">
                  <ScanBarcode size={16} className="text-primary flex-shrink-0" />
                  <input
                    ref={scanRef}
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleScan(scanInput);
                      }
                    }}
                    placeholder="Scanner ou saisir un N° série…"
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none font-mono"
                    autoComplete="off"
                  />
                  {scanInput && (
                    <button onClick={() => { setScanInput(""); scanRef.current?.focus(); }} className="text-muted-foreground hover:text-foreground">
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              {scanFeedback && (
                <div className={`flex items-center gap-1.5 text-xs px-1 ${
                  scanFeedback.type === "ok" ? "text-emerald-400" : scanFeedback.type === "dup" ? "text-amber-400" : "text-red-400"
                }`}>
                  {scanFeedback.type === "ok" ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                  {scanFeedback.msg}
                </div>
              )}

              {/* Selection actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold tabular-nums ${selectedSerialIds.length > 0 ? "text-primary" : "text-muted-foreground"}`}>
                    {selectedSerialIds.length}
                  </span>
                  <span className="text-xs text-muted-foreground">/ {serialUnits.length} sélectionné{selectedSerialIds.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="flex items-center gap-2">
                  {selectedSerialIds.length < serialUnits.length ? (
                    <button onClick={selectAllSerials} className="text-[11px] text-primary hover:underline font-medium">
                      Tout sélectionner
                    </button>
                  ) : (
                    <button onClick={deselectAllSerials} className="text-[11px] text-muted-foreground hover:underline font-medium">
                      Tout désélectionner
                    </button>
                  )}
                </div>
              </div>

              {/* Selected chips (scrollable row) */}
              {selectedSerials.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                  {selectedSerials.map((su) => (
                    <span
                      key={su.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 text-primary text-[11px] font-mono whitespace-nowrap flex-shrink-0"
                    >
                      {su.serial_number}
                      <button onClick={() => removeSerial(su.id)} className="hover:text-red-400 transition-colors ml-0.5">
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Serial list (fills remaining height, scrollable) */}
            <div className="flex-1 overflow-y-auto divide-y divide-border/30">
              {serialUnits.map((su) => {
                const isSelected = selectedSerialIds.includes(su.id);
                return (
                  <button
                    key={su.id}
                    onClick={() => toggleSerial(su.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      isSelected ? "bg-primary/10" : "hover:bg-muted/30"
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors ${
                      isSelected ? "bg-primary border-primary" : "border-border"
                    }`}>
                      {isSelected && <CheckCheck size={10} className="text-primary-foreground" />}
                    </div>
                    <Smartphone size={13} className={isSelected ? "text-primary" : "text-muted-foreground"} />
                    <span className="text-sm font-mono text-foreground">{su.serial_number}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
