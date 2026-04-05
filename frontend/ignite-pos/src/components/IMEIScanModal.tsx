import { useState, useEffect, useRef, useMemo } from "react";
import { X, Search, ScanBarcode, Check, Loader2, Smartphone, Hash } from "lucide-react";
import type { Product } from "@/hooks/use-catalog";
import { useSerialUnits, type SerialUnit } from "@/hooks/use-inventory";

interface IMEIScanModalProps {
  product: Product;
  /** Serial unit IDs already in the cart — to exclude them from the list */
  excludeIds: Set<number>;
  onSelect: (serialUnit: SerialUnit) => void;
  onClose: () => void;
}

export function IMEIScanModal({ product, excludeIds, onSelect, onClose }: IMEIScanModalProps) {
  const [scanInput, setScanInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<"scan" | "list">("scan");
  const [matchedUnit, setMatchedUnit] = useState<SerialUnit | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch serial units for this product that are in stock
  const { data: serialUnits = [], isLoading } = useSerialUnits({
    product_id: product.id,
    status: "in_stock",
  });

  // Filter out units already in cart
  const availableUnits = useMemo(
    () => serialUnits.filter((u) => !excludeIds.has(u.id)),
    [serialUnits, excludeIds]
  );

  // Filtered list for search in list mode
  const filteredUnits = useMemo(() => {
    if (!searchQuery) return availableUnits;
    const q = searchQuery.toLowerCase();
    return availableUnits.filter((u) => u.serial_number.toLowerCase().includes(q));
  }, [availableUnits, searchQuery]);

  // Auto-focus scan input
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, [mode]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Handle scan submit (Enter key in scan input)
  const handleScanSubmit = () => {
    const trimmed = scanInput.trim();
    if (!trimmed) return;
    setScanError(null);

    const found = availableUnits.find(
      (u) => u.serial_number.toLowerCase() === trimmed.toLowerCase()
    );

    if (found) {
      setMatchedUnit(found);
      // Auto-confirm after a brief visual feedback
      setTimeout(() => onSelect(found), 400);
    } else {
      // Check if it's already in cart
      const inCart = serialUnits.find(
        (u) => u.serial_number.toLowerCase() === trimmed.toLowerCase() && excludeIds.has(u.id)
      );
      if (inCart) {
        setScanError("Cet IMEI est déjà dans le panier");
      } else {
        setScanError("IMEI non trouvé dans le stock disponible");
      }
      setScanInput("");
    }
  };

  const brandName = product.product_model?.brand?.name ?? "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0"
        style={{ background: "hsl(var(--overlay-bg))" }}
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className="relative w-full max-w-md mx-4 bg-card/35 border border-border rounded-lg overflow-hidden border border-border"
        style={{ animation: "slide-up 0.25s ease-out" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-md flex items-center justify-center"
              style={{ background: "hsl(var(--primary) / 0.15)" }}
            >
              <ScanBarcode size={18} className="text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Scanner IMEI</h3>
              <p className="text-xs text-muted-foreground truncate max-w-[220px]">
                {brandName && `${brandName} · `}{product.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => { setMode("scan"); setScanError(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-medium transition-colors ${
              mode === "scan"
                ? "text-primary border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ScanBarcode size={13} />
            Scanner
          </button>
          <button
            onClick={() => { setMode("list"); setScanError(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-medium transition-colors ${
              mode === "list"
                ? "text-primary border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Hash size={13} />
            Liste ({availableUnits.length})
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {mode === "scan" ? (
            /* ── Scan mode ─────────────────────────────────────────── */
            <div className="space-y-4">
              {/* Scan visual */}
              <div className="flex flex-col items-center py-4">
                <div
                  className="relative w-20 h-20 rounded-lg flex items-center justify-center mb-4"
                  style={{
                    background: matchedUnit
                      ? "hsl(var(--success) / 0.15)"
                      : "hsl(var(--primary) / 0.1)",
                    border: `2px solid ${matchedUnit ? "hsl(var(--success) / 0.4)" : "hsl(var(--primary) / 0.3)"}`,
                  }}
                >
                  {matchedUnit ? (
                    <Check size={32} className="text-success" />
                  ) : (
                    <Smartphone
                      size={32}
                      className="text-primary animate-pulse"
                    />
                  )}
                  {/* Scan line animation */}
                  {!matchedUnit && (
                    <div className="absolute inset-x-2 overflow-hidden rounded-md">
                      <div
                        className="h-0.5 w-full opacity-60"
                        style={{
                          background: "linear-gradient(90deg, transparent, hsl(var(--primary)), transparent)",
                          animation: "scan-line 2s linear infinite",
                        }}
                      />
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {matchedUnit
                    ? "IMEI trouvé !"
                    : "Scannez le code-barres ou saisissez l'IMEI"}
                </p>
              </div>

              {/* Scan input */}
              <div className="relative">
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-muted/50 border border-border focus-within:border-primary/50 transition-colors">
                  <ScanBarcode size={14} className="text-muted-foreground shrink-0" />
                  <input
                    ref={inputRef}
                    value={scanInput}
                    onChange={(e) => {
                      setScanInput(e.target.value);
                      setScanError(null);
                      setMatchedUnit(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleScanSubmit();
                      }
                    }}
                    placeholder="Entrez ou scannez l'IMEI..."
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none font-mono"
                    autoComplete="off"
                  />
                  {scanInput && (
                    <button
                      onClick={() => { setScanInput(""); setScanError(null); setMatchedUnit(null); }}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Error */}
              {scanError && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20">
                  <div className="w-1 h-1 rounded-full bg-destructive shrink-0" />
                  <span className="text-xs text-destructive">{scanError}</span>
                </div>
              )}

              {/* Confirm button */}
              <button
                onClick={handleScanSubmit}
                disabled={!scanInput.trim() || !!matchedUnit}
                className={`w-full py-2.5 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                  matchedUnit
                    ? "bg-success text-success-foreground"
                    : !scanInput.trim()
                    ? "bg-muted text-muted-foreground cursor-not-allowed"
                    : "bg-primary text-primary-foreground hover:opacity-90"
                }`}
              >
                {matchedUnit ? (
                  <>
                    <Check size={14} />
                    Ajouté !
                  </>
                ) : (
                  <>
                    <ScanBarcode size={14} />
                    Valider l'IMEI
                  </>
                )}
              </button>
            </div>
          ) : (
            /* ── List mode ─────────────────────────────────────────── */
            <div className="space-y-3">
              {/* Search */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border focus-within:border-primary/50 transition-colors">
                <Search size={13} className="text-muted-foreground shrink-0" />
                <input
                  ref={mode === "list" ? inputRef : undefined}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un IMEI..."
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none font-mono"
                />
              </div>

              {/* List */}
              <div className="max-h-[280px] overflow-y-auto scrollbar-thin space-y-1.5">
                {isLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 size={18} className="animate-spin text-muted-foreground" />
                  </div>
                ) : filteredUnits.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Smartphone size={24} className="text-muted-foreground mb-2" />
                    <p className="text-xs text-muted-foreground">
                      {availableUnits.length === 0
                        ? "Aucun IMEI disponible en stock"
                        : "Aucun IMEI ne correspond"}
                    </p>
                  </div>
                ) : (
                  filteredUnits.map((unit) => (
                    <button
                      key={unit.id}
                      onClick={() => onSelect(unit)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border border-border bg-muted/30 hover:bg-muted hover:border-primary/30 transition-all group text-left"
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                        style={{ background: "hsl(var(--primary) / 0.1)" }}
                      >
                        <ScanBarcode size={14} className="text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-mono font-medium text-foreground group-hover:text-primary transition-colors">
                          {unit.serial_number}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {unit.location_name ?? "—"}
                          {unit.cost_price && ` · Coût: ${parseFloat(unit.cost_price).toLocaleString("fr-TN")} DT`}
                        </div>
                      </div>
                      <div className="w-6 h-6 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-primary/10">
                        <Check size={12} className="text-primary" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-5 py-3 border-t border-border flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {availableUnits.length} IMEI disponible{availableUnits.length !== 1 ? "s" : ""}
          </span>
          <span className="text-[10px] text-muted-foreground">
            Appuyez sur <span className="kbd text-[9px]">Esc</span> pour fermer
          </span>
        </div>
      </div>
    </div>
  );
}
