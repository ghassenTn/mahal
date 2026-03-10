import { useState } from "react";
import { Check, ChevronsUpDown, Plus, Search, Store, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

// ── Types (ready for backend integration) ─────────────────────
export interface ShopEntry {
  id: number;
  name: string;
  slug: string;
  code: string;
  role: string;
}

interface StoreSwitcherProps {
  /** Currently active shop — typically from useAuth().user */
  currentShopId: number | null;
  currentShopName: string | null;
  /** List of shops the user belongs to */
  shops?: ShopEntry[];
  /** Called when the user selects a different shop */
  onSwitch?: (shop: ShopEntry) => void;
  /** Called when user clicks "+ Créer une nouvelle boutique" */
  onCreate?: () => void;
}

/**
 * Vercel-style workspace/project switcher.
 *
 * Drop into the top navbar next to the brand logo.
 * Expects a list of shops — pass mock data for now, wire to
 * `GET /api/core/shops` later.
 */
export function StoreSwitcher({
  currentShopId,
  currentShopName,
  shops = [],
  onSwitch,
  onCreate,
}: StoreSwitcherProps) {
  const [open, setOpen] = useState(false);

  // Derive initials for the avatar
  const initials = currentShopName
    ? currentShopName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
    : "?";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* ── Trigger ──────────────────────────────────────────── */}
      <PopoverTrigger asChild>
        <button
          role="combobox"
          aria-expanded={open}
          className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg
            hover:bg-muted/60 transition-colors cursor-pointer
            outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
        >
          {/* Shop avatar */}
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-primary/20 to-primary/5 border border-border flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
            {initials}
          </div>

          <span className="text-sm font-semibold text-foreground tracking-tight max-w-[140px] truncate">
            {currentShopName ?? "Mon espace"}
          </span>

          <ChevronsUpDown size={13} className="text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>

      {/* ── Dropdown ─────────────────────────────────────────── */}
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[280px] p-0 rounded-xl border border-border bg-popover shadow-xl"
      >
        <Command>
          {/* Search input */}
          <CommandInput placeholder="Rechercher une boutique…" />

          <CommandList>
            <CommandEmpty className="py-8 text-center text-xs text-muted-foreground">
              Aucune boutique trouvée.
            </CommandEmpty>

            <CommandGroup heading="Boutiques">
              {shops.map((shop) => {
                const isActive = shop.id === currentShopId;
                const shopInitials = shop.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase();

                return (
                  <CommandItem
                    key={shop.id}
                    value={shop.name}
                    onSelect={() => {
                      if (!isActive) onSwitch?.(shop);
                      setOpen(false);
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer"
                  >
                    {/* Shop avatar */}
                    <div
                      className={`w-7 h-7 rounded-md border flex items-center justify-center text-[10px] font-bold shrink-0 ${isActive
                        ? "bg-primary/15 border-primary/30 text-primary"
                        : "bg-muted/50 border-border text-muted-foreground"
                        }`}
                    >
                      {shopInitials}
                    </div>

                    {/* Name + role + code */}
                    <div className="flex-1 min-w-0 flex items-center justify-between group/item">
                      <div>
                        <p className="text-[13px] font-medium text-foreground truncate">
                          {shop.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground flex items-center">
                          <span className="capitalize">{shop.role}</span>
                          <span className="mx-1">·</span>
                          <span className="font-mono tracking-wider">{shop.code}</span>
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(shop.code);
                          toast.success("Code copié");
                        }}
                        className="opacity-0 group-hover/item:opacity-100 p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-all flex items-center gap-1.5 shrink-0"
                        title="Copier le code"
                      >
                        <Copy size={12} />
                        <span className="text-[10px] font-medium">Copier</span>
                      </button>
                    </div>

                    {/* Check mark */}
                    {isActive && (
                      <Check size={14} className="text-primary shrink-0" />
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>

          {/* Bottom action */}
          <CommandSeparator />
          <div className="p-1">
            <button
              onClick={() => {
                setOpen(false);
                onCreate?.();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-md border border-dashed border-border flex items-center justify-center">
                <Plus size={13} className="text-muted-foreground" />
              </div>
              Créer une nouvelle boutique
            </button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
