import { useState, useMemo } from "react";
import {
  ShoppingCart, Package, BarChart3, Wrench, Users,
  Settings, LogOut, ChevronRight, Layers, Truck, History, Tags, Cpu, ListOrdered,
  MapPin, LayoutGrid, ArrowRightLeft, Repeat,
  ClipboardList, PackageCheck, FileText, Trash2,
  Wallet, Banknote, Receipt, Landmark,
  BookOpen, FileStack, FilePen, BookOpenCheck, Scale, Link as LinkIcon, Percent,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useSettings } from "@/hooks/use-settings";
import { MEDIA_BASE } from "@/lib/api";
import BrandLogo from "@/components/GsmOsSvgIcon";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SubItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  sectionLabel?: string;
  sectionCollapsible?: boolean;
}

interface NavItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  badge?: number;
  children?: SubItem[];
}

import type { PurchaseWorkflow } from "@/hooks/use-settings";

const simplifiedAchatChildren: SubItem[] = [
  { id: "achats:purchases", label: "Bons d'achat", icon: <ListOrdered size={14} /> },
  { id: "achats:suppliers", label: "Fournisseurs", icon: <Truck size={14} /> },
];

const classicAchatChildren: SubItem[] = [
  { id: "achats:orders", label: "Bons de commande", icon: <ClipboardList size={14} /> },
  { id: "achats:receipts", label: "Bons de réception", icon: <PackageCheck size={14} /> },
  { id: "achats:invoices", label: "Factures", icon: <FileText size={14} /> },
  { id: "achats:suppliers", label: "Fournisseurs", icon: <Truck size={14} /> },
];

function buildNavItems(workflow: PurchaseWorkflow, trashEnabled: boolean, comptabiliteEnabled: boolean, savEnabled: boolean): NavItem[] {
  return [
    { id: "dashboard", icon: <BarChart3 size={18} />, label: "Dashboard" },
    { id: "pos", icon: <ShoppingCart size={18} />, label: "Point de vente", shortcut: "F1" },
    { id: "historique", icon: <History size={18} />, label: "Historique ventes" },
    {
      id: "catalog",
      icon: <Layers size={18} />,
      label: "Catalogue",
      shortcut: "F2",
      children: [
        { id: "catalog:categories", label: "Catégories", icon: <Tags size={14} /> },
        { id: "catalog:brands", label: "Marques", icon: <Layers size={14} /> },
        { id: "catalog:models", label: "Modèles", icon: <Cpu size={14} /> },
        { id: "catalog:products", label: "List article", icon: <ListOrdered size={14} /> },
        ...(trashEnabled ? [{ id: "catalog:trash", label: "Corbeille", icon: <Trash2 size={14} /> }] : []),
      ],
    },
    {
      id: "stock",
      icon: <Package size={18} />,
      label: "Stock",
      shortcut: "F5",
      children: [
        { id: "stock:emplacements", label: "Emplacements", icon: <MapPin size={14} /> },
        { id: "stock:overview", label: "Vue d'ensemble", icon: <LayoutGrid size={14} /> },
        { id: "stock:transfers", label: "Transferts", icon: <Repeat size={14} /> },
        { id: "stock:movements", label: "Mouvements", icon: <ArrowRightLeft size={14} /> },
      ],
    },
    {
      id: "achats",
      icon: <Truck size={18} />,
      label: "Achats",
      shortcut: "F6",
      children: workflow === "classic" ? classicAchatChildren : simplifiedAchatChildren,
    },
    {
      id: "treasury",
      icon: <Wallet size={18} />,
      label: "Trésorerie",
      shortcut: "F7",
      children: [
        { id: "treasury:overview", label: "Aperçu", icon: <BarChart3 size={14} /> },
        { id: "treasury:caisse", label: "Caisse", icon: <Banknote size={14} /> },
        { id: "treasury:depenses", label: "Dépenses", icon: <Receipt size={14} /> },
        { id: "treasury:comptes", label: "Comptes", icon: <Landmark size={14} /> },
      ],
    },
    ...(comptabiliteEnabled ? [{
      id: "compta",
      icon: <BookOpen size={18} />,
      label: "Comptabilité",
      shortcut: "F8",
      children: [
        { id: "compta:ecritures", label: "Écritures Comptables", icon: <FilePen size={14} />, sectionLabel: "Quotidien" },
        { id: "compta:lettrage", label: "Lettrage", icon: <LinkIcon size={14} />, sectionLabel: "Quotidien" },
        { id: "compta:rapprochement", label: "Rapprochement Bancaire", icon: <Landmark size={14} />, sectionLabel: "Quotidien" },
        { id: "compta:grandlivre", label: "Grand Livre", icon: <BookOpenCheck size={14} />, sectionLabel: "Rapports" },
        { id: "compta:balance", label: "Balance Générale", icon: <Scale size={14} />, sectionLabel: "Rapports" },
        { id: "compta:echeanciers", label: "Échéanciers", icon: <History size={14} />, sectionLabel: "Rapports" },
        { id: "compta:plan", label: "Plan Comptable", icon: <BookOpen size={14} />, sectionLabel: "Configuration" },
        { id: "compta:journaux", label: "Journaux", icon: <FileStack size={14} />, sectionLabel: "Configuration" },
        { id: "compta:taxes", label: "Codes Taxes", icon: <Percent size={14} />, sectionLabel: "Configuration" },
      ],
    }] : []),
    ...(savEnabled ? [{ id: "sav", icon: <Wrench size={18} />, label: "SAV / Réparations" }] : []),
    { id: "clients", icon: <Users size={18} />, label: "Clients" },
    { id: "settings", icon: <Settings size={18} />, label: "Paramètres" },
  ];
}

interface FloatingSidebarProps {
  active: string;
  onNavigate: (id: string) => void;
  purchaseWorkflow?: PurchaseWorkflow;
}

export function FloatingSidebar({ active, onNavigate, purchaseWorkflow = "simplified" }: FloatingSidebarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const trashEnabled = settings?.trash_enabled ?? true;
  const comptabiliteEnabled = settings?.comptabilite_enabled ?? false;
  const savEnabled = settings?.sav_enabled ?? false;
  const navItems = useMemo(() => buildNavItems(purchaseWorkflow, trashEnabled, comptabiliteEnabled, savEnabled), [purchaseWorkflow, trashEnabled, comptabiliteEnabled, savEnabled]);

  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const isParentActive = (item: NavItem) =>
    active === item.id || (item.children?.some((c) => c.id === active) ?? false);

  return (
    <Sidebar collapsible="icon" className="border-r border-border bg-slate-50/80 overflow-hidden">
      <SidebarHeader className="h-14 flex items-center justify-center border-b border-border shrink-0 px-3">
        <div className="flex items-center gap-3 w-full">
          <div className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 overflow-hidden bg-slate-50/80">
            {settings?.icon ? (
              <img
                src={`${MEDIA_BASE}${settings.icon}`}
                alt={user?.shop_name ?? "Shop"}
                className="w-full h-full object-cover"
              />
            ) : (
              <BrandLogo className="w-5 h-5" />
            )}
          </div>
          {!collapsed && (
            <div className="overflow-hidden flex-1">
              <div className="text-sm font-semibold text-foreground whitespace-nowrap tracking-tight">
                {user?.shop_name ?? "Mahal Tn"}
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <ScrollArea className="flex-1 w-full h-full scrollbar-thin">
          <SidebarGroup>
            <SidebarMenu>
              {navItems.map((item) => {
                const hasChildren = !!item.children?.length;
                const parentActive = isParentActive(item);

                if (!hasChildren) {
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active === item.id}
                        onClick={() => onNavigate(item.id)}
                        tooltip={collapsed ? item.label : undefined}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                        {item.badge && !collapsed && (
                          <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-medium bg-destructive text-destructive-foreground">
                            {item.badge}
                          </span>
                        )}
                        {item.shortcut && !collapsed && (
                          <span className="ml-auto text-[10px] opacity-50 kbd hidden group-hover/menu-button:inline-block">
                            {item.shortcut}
                          </span>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }

                return (
                  <Collapsible
                    key={item.id}
                    asChild
                    defaultOpen={parentActive}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          tooltip={collapsed ? item.label : undefined}
                          isActive={parentActive && !active.startsWith(item.id + ":")}
                          onClick={(e) => {
                            if (collapsed) {
                              onNavigate(item.children![0].id);
                            }
                          }}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                          {!collapsed && (
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                          )}
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children!.map((child, index, array) => {
                            const showSectionLabel =
                              child.sectionLabel &&
                              (index === 0 || array[index - 1].sectionLabel !== child.sectionLabel);

                            return (
                              <div key={child.id}>
                                {showSectionLabel && !collapsed && (
                                  <div className="px-2 py-1.5 mt-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    {child.sectionLabel}
                                  </div>
                                )}
                                <SidebarMenuSubItem>
                                  <SidebarMenuSubButton
                                    asChild
                                    isActive={active === child.id}
                                    onClick={() => onNavigate(child.id)}
                                    className="cursor-pointer"
                                  >
                                    <span>
                                      {child.icon}
                                      <span>{child.label}</span>
                                    </span>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              </div>
                            );
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        </ScrollArea>
      </SidebarContent>

      <SidebarFooter className="border-t border-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            {user?.role === "cashier" ? (
              <SidebarMenuButton
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
                tooltip={collapsed ? "Déconnexion" : undefined}
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <LogOut />
                <span>Déconnexion</span>
              </SidebarMenuButton>
            ) : (
              <SidebarMenuButton
                onClick={() => navigate("/workspace")}
                tooltip={collapsed ? "Retour au Hub" : undefined}
              >
                <LogOut className="rotate-180" />
                <span>Retour au Hub</span>
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
