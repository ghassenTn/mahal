import { useState } from "react";
import { Plus } from "lucide-react";
import type { Product } from "@/hooks/use-catalog";
import { MEDIA_BASE } from "@/lib/api";

function mediaUrl(path: string) {
  return `${MEDIA_BASE}${path}`;
}

export interface CartItem {
  product: Product;
  qty: number;
  /** For serialized products, each selected serial unit is tracked */
  serialUnitId?: number;
  serialNumber?: string;
}

interface ProductCardProps {
  product: Product;
  cartQty?: number;
  onAddToCart: (product: Product) => void;
}

const brandColors: Record<string, string> = {
  Apple: "hsl(var(--primary))",
  Samsung: "hsl(var(--info))",
  Xiaomi: "hsl(var(--destructive))",
  Oppo: "hsl(var(--success))",
  Huawei: "hsl(var(--purple))",
  Infinix: "hsl(var(--orange))",
  Tecno: "hsl(var(--warning))",
};

export function ProductCard({ product, cartQty = 0, onAddToCart }: ProductCardProps) {
  const [adding, setAdding] = useState(false);

  const remaining = product.stock_qty - cartQty;
  const isMaxed = remaining <= 0;

  const handleAdd = () => {
    if (product.stock_qty <= 0 || isMaxed) return;
    setAdding(true);
    onAddToCart(product);
    setTimeout(() => setAdding(false), 600);
  };

  const brandName = product.product_model?.brand?.name ?? "";
  const accentColor = brandColors[brandName] || "hsl(var(--primary))";
  const price = parseFloat(product.price);

  return (
    <div
      className={`glow-card group cursor-pointer select-none ${product.stock_qty <= 0 || isMaxed ? "opacity-40 pointer-events-none" : ""}`}
      onClick={handleAdd}
    >
      {/* Product visual */}
      <div
        className="relative h-32 flex items-center justify-center overflow-hidden bg-muted/30"
      >
        {/* Product image or placeholder */}
        <div className="relative flex flex-col items-center transition-transform duration-200 group-hover:scale-105">
          {product.image ? (
            <img
              src={mediaUrl(product.image)}
              alt={product.name}
              className="w-16 h-24 object-contain"
            />
          ) : (
            <div
              className="w-11 h-18 rounded-lg border flex items-center justify-center"
              style={{ borderColor: `${accentColor}40`, background: `${accentColor}08` }}
            >
              <div
                className="w-7 h-12 rounded"
                style={{ background: `${accentColor}15` }}
              />
            </div>
          )}
        </div>

        {/* Type badge */}
        <div className="absolute top-2 left-2">
          {product.is_serialized ? (
            <span className="badge-troc text-[10px]">IMEI</span>
          ) : (
            <span className="badge-nouveau text-[10px]">STD</span>
          )}
        </div>

        {/* Stock indicator */}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <div
            className={`w-1.5 h-1.5 rounded-full ${remaining > 2 ? "bg-success" : remaining > 0 ? "bg-warning" : "bg-destructive"}`}
          />
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {cartQty > 0 ? `${remaining}/${product.stock_qty}` : product.stock_qty}
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="p-3 space-y-1.5">
        <div>
          {brandName && (
            <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">{brandName}</div>
          )}
          <div className="text-sm font-medium text-foreground leading-snug truncate">{product.name}</div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {product.storage && (
            <span className="px-1.5 py-0.5 rounded bg-muted text-[10px]">{product.storage}</span>
          )}
          {product.color && <span>{product.color}</span>}
          {!product.storage && !product.color && product.barcode && (
            <span className="px-1.5 py-0.5 rounded bg-muted font-mono text-[10px]">{product.barcode}</span>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border/50">
          <div>
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {price.toLocaleString("fr-TN")}
            </span>
            <span className="text-[11px] text-muted-foreground ml-1">DT</span>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); handleAdd(); }}
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-all duration-200 ${
              adding
                ? "bg-success text-success-foreground scale-95"
                : "bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20"
            }`}
          >
            {adding ? "✓" : <Plus size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
