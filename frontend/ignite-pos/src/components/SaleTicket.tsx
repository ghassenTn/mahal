import { useState, useRef, useEffect, useMemo } from "react";
import { X, ChevronRight, ShoppingCart, CreditCard, Banknote, Smartphone, Loader2, Minus, Plus, ScanBarcode, User, Building2, Search, UserPlus, ChevronDown, Ticket, Check } from "lucide-react";
import type { CartItem } from "./ProductCard";
import { useCreateSale, useCompleteSale, useCustomers, useRedeemVoucher } from "@/hooks/use-sales";
import type { SaleItemIn, PaymentIn, Customer, StoreCreditVoucher } from "@/hooks/use-sales";
import { apiFetch } from "@/lib/api";
import { ClientFormModal } from "./clients/ClientFormModal";

interface SaleTicketProps {
  items: CartItem[];
  onRemove: (productId: number, serialUnitId?: number) => void;
  onUpdateQty: (productId: number, newQty: number) => void;
  onSaleComplete: () => void;
}

const paymentMethods: { key: NonNullable<PaymentIn["method"]>; label: string; icon: React.ReactNode; shortcut: string }[] = [
  { key: "cash", label: "Cash", icon: <Banknote size={14} />, shortcut: "F2" },
  { key: "card", label: "Carte", icon: <CreditCard size={14} />, shortcut: "F3" },
  { key: "mobile", label: "Mobile", icon: <Smartphone size={14} />, shortcut: "F4" },
];

export function SaleTicket({ items, onRemove, onUpdateQty, onSaleComplete }: SaleTicketProps) {
  const [payment, setPayment] = useState<NonNullable<PaymentIn["method"]>>("cash");
  const [validated, setValidated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Customer selector state ──
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [clientDrawerOpen, setClientDrawerOpen] = useState(false);
  const customerRef = useRef<HTMLDivElement>(null);

  // ── Voucher state ──
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<StoreCreditVoucher | null>(null);
  const [voucherError, setVoucherError] = useState("");
  const [voucherLoading, setVoucherLoading] = useState(false);

  const { data: customers = [] } = useCustomers(customerSearch || undefined);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const createSale = useCreateSale();
  const completeSale = useCompleteSale();
  const redeemVoucher = useRedeemVoucher();

  const isProcessing = createSale.isPending || completeSale.isPending || redeemVoucher.isPending;

  const total = items.reduce((acc, item) => acc + parseFloat(item.product.price) * item.qty, 0);
  const voucherAmount = appliedVoucher ? Math.min(parseFloat(appliedVoucher.amount), total) : 0;
  const remainingTotal = total - voucherAmount;

  // Validate voucher code
  const handleApplyVoucher = async () => {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return;
    setVoucherError("");
    setVoucherLoading(true);
    try {
      const voucher = await apiFetch<StoreCreditVoucher>(`/sales/vouchers/${code}`);
      if (voucher.is_used) {
        setVoucherError("Ce bon d'avoir a déjà été utilisé.");
      } else {
        setAppliedVoucher(voucher);
        setVoucherCode("");
      }
    } catch {
      setVoucherError("Code invalide ou introuvable.");
    } finally {
      setVoucherLoading(false);
    }
  };

  const handleValidate = async () => {
    if (items.length === 0 || isProcessing) return;
    setError(null);

    try {
      // 1. Build sale items from cart
      const saleItems: SaleItemIn[] = items.map((item) => ({
        product_id: item.product.id,
        quantity: item.qty,
        ...(item.serialUnitId ? { serial_unit_id: item.serialUnitId } : {}),
      }));

      // 2. Create draft sale
      const sale = await createSale.mutateAsync({
        items: saleItems,
        ...(selectedCustomer ? { customer_id: selectedCustomer.id } : {}),
      });

      // 2b. Redeem voucher if applied
      if (appliedVoucher) {
        await redeemVoucher.mutateAsync({
          saleId: sale.id,
          data: { voucher_code: appliedVoucher.code },
        });
      }

      // 3. Complete sale with remaining payment
      const payments: PaymentIn[] = [];
      if (remainingTotal > 0) {
        payments.push({
          method: payment,
          amount: remainingTotal,
        });
      }

      await completeSale.mutateAsync({
        saleId: sale.id,
        data: { payments },
      });

      // 4. Success animation
      setValidated(true);
      setTimeout(() => {
        setValidated(false);
        setSelectedCustomer(null);
        setCustomerSearch("");
        setAppliedVoucher(null);
        setVoucherCode("");
        onSaleComplete();
      }, 1500);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erreur lors de la vente";
      setError(message);
    }
  };

  return (
    <div className="flex flex-col h-full bg-card border border-border rounded-md overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <ShoppingCart size={16} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Ticket de vente</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            {items.reduce((a, i) => a + i.qty, 0)}
          </span>
        </div>
      </div>

      {/* Customer selector */}
      <div className="px-3 py-2 border-b border-border" ref={customerRef}>
        <div className="text-xs text-muted-foreground mb-1.5">Client</div>
        {selectedCustomer ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
              style={{ background: "hsl(var(--primary) / 0.12)" }}
            >
              {selectedCustomer.contact_type === "company" ? (
                <Building2 size={12} className="text-primary" />
              ) : (
                <User size={12} className="text-primary" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-foreground truncate">{selectedCustomer.name}</div>
              {selectedCustomer.phone && (
                <div className="text-[10px] text-muted-foreground">{selectedCustomer.phone}</div>
              )}
            </div>
            <button
              onClick={() => {
                setSelectedCustomer(null);
                setCustomerSearch("");
              }}
              className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
            >
              <X size={12} />
            </button>
          </div>
        ) : (
          <div className="relative">
            <button
              type="button"
              onClick={() => setCustomerDropdownOpen(!customerDropdownOpen)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground hover:border-primary/50 transition-colors"
            >
              <UserPlus size={13} className="shrink-0" />
              <span className="flex-1 text-left">Client anonyme (optionnel)</span>
              <ChevronDown size={12} className={`shrink-0 transition-transform ${customerDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {customerDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border rounded-lg shadow-lg overflow-hidden">
                {/* Search input */}
                <div className="p-2 border-b border-border">
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      autoFocus
                      placeholder="Rechercher un client..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-md bg-muted/50 border border-border text-foreground text-xs placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
                    />
                  </div>
                </div>

                {/* Customer list */}
                <div className="max-h-40 overflow-y-auto scrollbar-thin">
                  {customers.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                      {customerSearch ? "Aucun client trouvé" : "Aucun client enregistré"}
                    </div>
                  ) : (
                    customers.slice(0, 20).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(c);
                          setCustomerDropdownOpen(false);
                          setCustomerSearch("");
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-muted/80 transition-colors"
                      >
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: "hsl(var(--primary) / 0.08)" }}
                        >
                          {c.contact_type === "company" ? (
                            <Building2 size={11} className="text-primary" />
                          ) : (
                            <User size={11} className="text-primary" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-foreground truncate">{c.name}</div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            {[c.phone, c.email].filter(Boolean).join(" · ") || "—"}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {/* + Ajouter button */}
                <div className="p-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerDropdownOpen(false);
                      setClientDrawerOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                  >
                    <UserPlus size={13} />
                    + Ajouter un client
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Client creation drawer */}
      <ClientFormModal
        open={clientDrawerOpen}
        client={null}
        onClose={() => setClientDrawerOpen(false)}
        onCreated={(customer) => {
          setSelectedCustomer(customer);
          setCustomerSearch("");
        }}
      />

      {/* Items */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center mb-3">
              <ShoppingCart size={20} className="text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">Ticket vide</p>
            <p className="text-xs text-muted-foreground mt-1">Cliquez sur un produit pour l'ajouter</p>
          </div>
        ) : (
          items.map((item) => {
            const itemPrice = parseFloat(item.product.price);
            const isSerialized = !!item.serialUnitId;
            const atMax = isSerialized || item.qty >= item.product.stock_qty;
            const cartKey = isSerialized
              ? `${item.product.id}-${item.serialUnitId}`
              : String(item.product.id);
            return (
              <div
                key={cartKey}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/50 border border-border animate-ticket-slide"
                style={{ animation: "ticket-slide 0.3s ease-out" }}
              >
                {/* Qty controls — disabled for serialized */}
                {isSerialized ? (
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: "hsl(var(--info) / 0.15)" }}
                    title="IMEI"
                  >
                    <ScanBarcode size={13} className="text-info" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => onUpdateQty(item.product.id, item.qty + 1)}
                      disabled={atMax}
                      className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
                        atMax
                          ? "text-muted-foreground/40 cursor-not-allowed"
                          : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                      }`}
                    >
                      <Plus size={10} />
                    </button>
                    <div
                      className="w-8 h-6 rounded-md flex items-center justify-center text-xs font-bold"
                      style={{ background: "hsl(var(--primary) / 0.15)", color: "hsl(var(--primary))" }}
                    >
                      {item.qty}
                    </div>
                    <button
                      onClick={() => {
                        if (item.qty <= 1) onRemove(item.product.id);
                        else onUpdateQty(item.product.id, item.qty - 1);
                      }}
                      className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Minus size={10} />
                    </button>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{item.product.name}</div>
                  {isSerialized ? (
                    <div className="text-[10px] font-mono text-info mt-0.5 truncate" title={item.serialNumber}>
                      IMEI: {item.serialNumber}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      {item.product.storage || item.product.barcode || "—"}
                    </div>
                  )}
                  {!isSerialized && atMax && (
                    <div className="text-[10px] text-warning mt-0.5">Stock max atteint</div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-foreground">
                    {(itemPrice * item.qty).toLocaleString("fr-TN")}
                  </span>
                  <button
                    onClick={() => onRemove(item.product.id, item.serialUnitId)}
                    className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Payment method */}
      <div className="px-3 py-2 border-t border-border">
        <div className="text-xs text-muted-foreground mb-2">Méthode de paiement</div>
        <div className="grid grid-cols-3 gap-1.5">
          {paymentMethods.map((m) => (
            <button
              key={m.key}
              onClick={() => setPayment(m.key)}
              className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg text-xs font-medium transition-all ${
                payment === m.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
              <span className={`kbd text-[10px] ${payment === m.key ? "bg-primary-foreground/20 border-primary-foreground/30 text-primary-foreground" : ""}`}>
                {m.shortcut}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Total & validate */}
      <div className="p-3 border-t border-border space-y-3">
        {/* Voucher input */}
        <div className="space-y-1.5">
          {appliedVoucher ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <Ticket size={13} className="text-amber-500 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-[10px] text-muted-foreground">Bon d'avoir</div>
                <div className="text-xs font-mono font-bold text-amber-600">{appliedVoucher.code}</div>
              </div>
              <span className="text-xs font-bold text-amber-600 shrink-0">
                −{voucherAmount.toLocaleString("fr-TN")} DT
              </span>
              <button
                onClick={() => setAppliedVoucher(null)}
                className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Ticket size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Code Avoir (AV-XXXX)"
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.toUpperCase());
                    setVoucherError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleApplyVoucher();
                  }}
                  className="w-full pl-7 pr-2 py-1.5 rounded-md bg-muted/50 border border-border text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all font-mono"
                />
              </div>
              <button
                onClick={handleApplyVoucher}
                disabled={!voucherCode.trim() || voucherLoading}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1"
              >
                {voucherLoading ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Check size={12} />
                )}
              </button>
            </div>
          )}
          {voucherError && (
            <p className="text-[10px] text-destructive">{voucherError}</p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total</span>
          <div>
            {voucherAmount > 0 ? (
              <div className="text-right">
                <span className="text-xs text-muted-foreground line-through mr-2">{total.toLocaleString("fr-TN")}</span>
                <span className="text-2xl font-bold text-gradient-blue">{remainingTotal.toLocaleString("fr-TN")}</span>
                <span className="text-sm text-muted-foreground ml-1">DT</span>
              </div>
            ) : (
              <>
                <span className="text-2xl font-bold text-gradient-blue">{total.toLocaleString("fr-TN")}</span>
                <span className="text-sm text-muted-foreground ml-1">DT</span>
              </>
            )}
          </div>
        </div>

        <button
          onClick={handleValidate}
          disabled={items.length === 0 || isProcessing}
          className={`w-full py-3 rounded-md font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-500 ${
            validated
              ? "bg-success text-success-foreground glow-green"
              : items.length === 0 || isProcessing
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "bg-primary text-primary-foreground shadow-sm hover:opacity-90 active:scale-98"
          }`}
          style={validated ? { animation: "success-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" } : {}}
        >
          {validated ? (
            <>
              <span className="text-lg">✓</span>
              <span>Vente validée !</span>
            </>
          ) : isProcessing ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Traitement...</span>
            </>
          ) : (
            <>
              <span>Valider</span>
              <span className="kbd bg-primary-foreground/20 border-primary-foreground/30 text-primary-foreground">F1</span>
              <ChevronRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
