/**
 * TabBar — Browser-style navigation tabs (Arc / VS Code inspired).
 * Sits between the top header and the main content area.
 * Tabs auto-open on navigation and can be closed individually.
 * Uses framer-motion for smooth layout animations.
 */
import { useRef, useEffect, useMemo, type ReactNode } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  ShoppingCart,
  History,
  Layers,
  Package,
  Truck,
  BarChart3,
  Wrench,
  Users,
  Settings,
  X,
  Tags,
  Cpu,
  ListOrdered,
  MapPin,
  LayoutGrid,
  ArrowRightLeft,
  Repeat,
  ClipboardList,
  PackageCheck,
  FileText,
  Trash2,
  Plus,
  FolderTree,
  Wallet,
  Banknote,
  Receipt,
  Landmark,
  BookOpen,
  FileStack,
  FilePen,
  BookOpenCheck,
  Scale,
  Link as LinkIcon,
  Percent,
} from "lucide-react";

/* ── Tab type ─────────────────────────────────────────────── */
export interface Tab {
  id: string;
  label: string;
}

/* ── Page → icon/label mapping ────────────────────────────── */
const PAGE_META: Record<string, { icon: ReactNode; label: string }> = {
  pos: { icon: <ShoppingCart size={13} />, label: "Point de vente" },
  historique: { icon: <History size={13} />, label: "Historique" },
  "catalog:categories": { icon: <Tags size={13} />, label: "Catégories" },
  "catalog:brands": { icon: <Layers size={13} />, label: "Marques" },
  "catalog:models": { icon: <Cpu size={13} />, label: "Modèles" },
  "catalog:products": { icon: <ListOrdered size={13} />, label: "Articles" },
  "catalog:trash": { icon: <Trash2 size={13} />, label: "Corbeille" },
  "stock:emplacements": { icon: <MapPin size={13} />, label: "Emplacements" },
  "stock:overview": { icon: <LayoutGrid size={13} />, label: "Vue d'ensemble" },
  "stock:transfers": { icon: <Repeat size={13} />, label: "Transferts" },
  "stock:movements": { icon: <ArrowRightLeft size={13} />, label: "Mouvements" },
  "achats:purchases": { icon: <ListOrdered size={13} />, label: "Bons d'achat" },
  "achats:orders": { icon: <ClipboardList size={13} />, label: "Bons de commande" },
  "achats:receipts": { icon: <PackageCheck size={13} />, label: "Bons de réception" },
  "achats:invoices": { icon: <FileText size={13} />, label: "Factures" },
  "achats:suppliers": { icon: <Truck size={13} />, label: "Fournisseurs" },
  "treasury:overview": { icon: <Wallet size={13} />, label: "Aperçu trésorerie" },
  "treasury:caisse": { icon: <Banknote size={13} />, label: "Caisse" },
  "treasury:depenses": { icon: <Receipt size={13} />, label: "Dépenses" },
  "treasury:comptes": { icon: <Landmark size={13} />, label: "Comptes" },
  "compta:plan": { icon: <BookOpen size={13} />, label: "Plan comptable" },
  "compta:journaux": { icon: <FileStack size={13} />, label: "Journaux" },
  "compta:taxes": { icon: <Percent size={13} />, label: "Taxes (TVA)" },
  "compta:ecritures": { icon: <FilePen size={13} />, label: "Écritures" },
  "compta:grandlivre": { icon: <BookOpenCheck size={13} />, label: "Grand livre" },
  "compta:balance": { icon: <Scale size={13} />, label: "Balance" },
  "compta:lettrage": { icon: <LinkIcon size={13} />, label: "Lettrage" },
  "compta:rapprochement": { icon: <Landmark size={13} />, label: "Rapprochement" },
  dashboard: { icon: <BarChart3 size={13} />, label: "Dashboard" },
  sav: { icon: <Wrench size={13} />, label: "SAV" },
  clients: { icon: <Users size={13} />, label: "Clients" },
  settings: { icon: <Settings size={13} />, label: "Paramètres" },
};

export function getPageMeta(pageId: string): { icon: ReactNode; label: string } {
  return PAGE_META[pageId] ?? { icon: <Layers size={13} />, label: pageId };
}

type TabItem = string | { label: string; icon?: ReactNode; items: string[] };

import type { PurchaseWorkflow } from "@/hooks/use-settings";
import { useSettings } from "@/hooks/use-settings";

const buildMainMenus = (workflow: PurchaseWorkflow = "simplified", comptabiliteEnabled = false, savEnabled = false) => [
  {
    label: "Caisse",
    icon: <ShoppingCart size={14} />,
    items: ["pos", "historique"],
  },
  {
    label: "Catalogue",
    icon: <ListOrdered size={14} />,
    items: [
      "catalog:products",
      {
        label: "Référentiel",
        icon: <FolderTree size={13} />,
        items: ["catalog:categories", "catalog:brands", "catalog:models"],
      },
      "catalog:trash",
    ],
  },
  {
    label: "Stock",
    icon: <MapPin size={14} />,
    items: ["stock:overview", "stock:emplacements", "stock:transfers", "stock:movements"],
  },
  {
    label: "Achats",
    icon: <Truck size={14} />,
    items: workflow === "classic"
      ? ["achats:orders", "achats:receipts", "achats:invoices", "achats:suppliers"]
      : ["achats:purchases", "achats:suppliers"],
  },
  {
    label: "Trésorerie",
    icon: <Wallet size={14} />,
    items: ["treasury:overview", "treasury:caisse", "treasury:depenses", "treasury:comptes"],
  },
  ...(comptabiliteEnabled ? [{
    label: "Comptabilité",
    icon: <BookOpen size={14} />,
    items: ["compta:plan", "compta:journaux", "compta:taxes", "compta:ecritures", "compta:grandlivre", "compta:balance", "compta:lettrage", "compta:rapprochement"],
  }] : []),
  {
    label: "Général",
    icon: <Settings size={14} />,
    items: ["dashboard", "clients", ...(savEnabled ? ["sav"] : []), "settings"],
  },
];

/* ── Props ────────────────────────────────────────────────── */
interface TabBarProps {
  tabs: Tab[];
  activeTab: string;
  onSelect: (id: string) => void;
  onTabNew?: (pageId: string) => void;
  onClose: (id: string) => void;
  purchaseWorkflow?: PurchaseWorkflow;
}

/* ── Animation variants ───────────────────────────────────── */
const tabVariants = {
  initial: { opacity: 0, scaleX: 0.8, width: 0 },
  animate: {
    opacity: 1,
    scaleX: 1,
    width: "auto" as const,
    transition: { type: "spring" as const, stiffness: 500, damping: 30 },
  },
  exit: { opacity: 0, scaleX: 0.6, width: 0, transition: { duration: 0.15 } },
};

/* ── Component ────────────────────────────────────────────── */
export function TabBar({ tabs, activeTab, onSelect, onTabNew, onClose, purchaseWorkflow = "simplified" }: TabBarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const { data: settings } = useSettings();
  const comptabiliteEnabled = settings?.comptabilite_enabled ?? false;
  const savEnabled = settings?.sav_enabled ?? false;

  const menus = useMemo(() => buildMainMenus(purchaseWorkflow, comptabiliteEnabled, savEnabled), [purchaseWorkflow, comptabiliteEnabled, savEnabled]);

  /* Scroll active tab into view when it changes */
  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [activeTab]);

  if (tabs.length === 0) return null;

  return (
    <div
      className="relative h-[38px] shrink-0 overflow-hidden select-none"
      style={{ background: "hsl(var(--card) / 0.5)" }}
    >
      {/* Bottom edge */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-border" />

      <div
        ref={scrollRef}
        className="flex items-stretch h-full overflow-x-auto px-1.5 gap-[2px] pt-[5px]"
        style={{ scrollbarWidth: "none" }}
      >
        <LayoutGroup>
          <AnimatePresence initial={false}>
            {tabs.map((tab, index) => {
              const isActive = tab.id === activeTab;
              const meta = getPageMeta(tab.id);

              return (
                <motion.button
                  ref={isActive ? activeRef : undefined}
                  key={tab.id}
                  layout
                  variants={tabVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  onClick={() => onSelect(tab.id)}
                  className={`
                    group relative flex items-center gap-1.5 pl-3 pr-1 text-[12px] font-medium
                    shrink-0 min-w-[100px] max-w-[190px] outline-none
                    rounded-t-[8px] transition-colors duration-100
                    ${isActive
                      ? "bg-background text-foreground z-10"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }
                  `}
                  style={{
                    marginBottom: isActive ? "-1px" : "0",
                    paddingBottom: isActive ? "1px" : "0",
                  }}
                >
                  {/* Active top accent — shared layout animation */}
                  {isActive && (
                    <motion.span
                      layoutId="tab-accent"
                      className="absolute top-0 left-3 right-3 h-[2px] rounded-b-full"
                      style={{ background: "hsl(var(--primary))" }}
                      transition={{ type: "spring", stiffness: 400, damping: 28 }}
                    />
                  )}

                  {/* Left / right borders for active tab */}
                  {isActive && (
                    <>
                      <span className="absolute left-0 top-1 bottom-0 w-px bg-border" />
                      <span className="absolute right-0 top-1 bottom-0 w-px bg-border" />
                    </>
                  )}

                  {/* Separator between inactive tabs */}
                  {!isActive &&
                    index > 0 &&
                    tabs[index - 1]?.id !== activeTab && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-px h-3.5 bg-border/60 -ml-[1px]" />
                    )}

                  {/* Icon */}
                  <span
                    className={`shrink-0 transition-colors duration-100 ${isActive
                      ? "text-primary"
                      : "text-muted-foreground/70 group-hover:text-foreground"
                      }`}
                  >
                    {meta.icon}
                  </span>

                  {/* Label */}
                  <span className="truncate leading-none">{tab.label}</span>

                  {/* Close button */}
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose(tab.id);
                    }}
                    className={`
                      ml-auto w-[18px] h-[18px] rounded-[4px] flex items-center justify-center shrink-0
                      transition-all duration-100
                      ${isActive
                        ? "text-muted-foreground/70 hover:text-foreground hover:bg-muted"
                        : "opacity-0 group-hover:opacity-100 text-muted-foreground/50 hover:!text-foreground hover:!bg-muted"
                      }
                    `}
                  >
                    <X size={11} strokeWidth={2.5} />
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </LayoutGroup>

        {/* "New tab" quick action */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="shrink-0 w-7 h-7 mt-[1px] rounded-md flex items-center justify-center text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 transition-colors"
              title="Nouvel onglet"
            >
              <Plus size={13} strokeWidth={2} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuGroup>
              {menus.map((menu) => (
                <DropdownMenuSub key={menu.label}>
                  <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer py-2">
                    {menu.icon}
                    <span className="font-medium">{menu.label}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuPortal>
                    <DropdownMenuSubContent className="w-48">
                      {menu.items.map((item) => {
                        if (typeof item === "string") {
                          const meta = getPageMeta(item);
                          return (
                            <DropdownMenuItem
                              key={item}
                              onClick={() => {
                                if (onTabNew) onTabNew(item);
                                else onSelect(item);
                              }}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              {meta.icon}
                              <span>{meta.label}</span>
                            </DropdownMenuItem>
                          );
                        } else {
                          return (
                            <DropdownMenuSub key={item.label}>
                              <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
                                {item.icon}
                                <span>{item.label}</span>
                              </DropdownMenuSubTrigger>
                              <DropdownMenuPortal>
                                <DropdownMenuSubContent className="w-48">
                                  {item.items.map((subItem) => {
                                    const meta = getPageMeta(subItem);
                                    return (
                                      <DropdownMenuItem
                                        key={subItem}
                                        onClick={() => {
                                          if (onTabNew) onTabNew(subItem);
                                          else onSelect(subItem);
                                        }}
                                        className="flex items-center gap-2 cursor-pointer"
                                      >
                                        {meta.icon}
                                        <span>{meta.label}</span>
                                      </DropdownMenuItem>
                                    );
                                  })}
                                </DropdownMenuSubContent>
                              </DropdownMenuPortal>
                            </DropdownMenuSub>
                          );
                        }
                      })}
                    </DropdownMenuSubContent>
                  </DropdownMenuPortal>
                </DropdownMenuSub>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
