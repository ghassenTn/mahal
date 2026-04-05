import React, { useState, useRef, useCallback } from "react";
import { SuppliersTab } from "./achat/SuppliersTab";
import { PurchasesTab } from "./achat/PurchasesTab";
import { PurchaseDetailView } from "./achat/PurchaseDetailView";
import { NewPurchaseView } from "./achat/NewPurchaseView";
import { EditPurchaseView } from "./achat/EditPurchaseView";
import { SupplierDetailView } from "./achat/SupplierDetailView";
import { PurchaseOrdersTab } from "./achat/PurchaseOrdersTab";
import { GoodsReceiptsTab } from "./achat/GoodsReceiptsTab";
import { InvoicesTab } from "./achat/InvoicesTab";
import { NewPurchaseOrderView } from "./achat/NewPurchaseOrderView";
import { PurchaseOrderDetailView } from "./achat/PurchaseOrderDetailView";
import { EditPurchaseOrderView } from "./achat/EditPurchaseOrderView";
import { NewGoodsReceiptView } from "./achat/NewGoodsReceiptView";
import { GoodsReceiptDetailView } from "./achat/GoodsReceiptDetailView";
import { NewInvoiceView } from "./achat/NewInvoiceView";
import { InvoiceDetailView } from "./achat/InvoiceDetailView";
import type { Supplier } from "@/hooks/use-achat";
import type { PurchaseWorkflow } from "@/hooks/use-settings";

type SimplifiedTabId = "purchases" | "suppliers";
type ClassicTabId = "orders" | "receipts" | "invoices" | "suppliers";
type TabId = SimplifiedTabId | ClassicTabId;

type View =
  | { kind: "list" }
  | { kind: "purchase-detail"; purchaseId: number }
  | { kind: "new-purchase" }
  | { kind: "edit-purchase"; purchaseId: number }
  | { kind: "supplier-detail"; supplier: Supplier }
  | { kind: "order-detail"; orderId: number }
  | { kind: "new-order" }
  | { kind: "edit-order"; orderId: number }
  | { kind: "receipt-detail"; receiptId: number }
  | { kind: "new-receipt"; preselectedOrderId?: number }
  | { kind: "invoice-detail"; invoiceId: number }
  | { kind: "new-invoice" };

export function AchatPage({
  initialTab,
  purchaseWorkflow = "simplified",
}: {
  initialTab?: TabId;
  purchaseWorkflow?: PurchaseWorkflow;
}) {
  const defaultTab: TabId = purchaseWorkflow === "classic" ? "orders" : "purchases";
  const [activeTab, setActiveTab] = useState<TabId>(initialTab ?? defaultTab);

  // Per-sub-tab view state: preserves each sub-tab's screen (list, detail, create…)
  // across sub-tab switches within AchatPage.
  const [viewMap, setViewMap] = useState<Partial<Record<TabId, View>>>({});

  // Track which sub-tabs have been visited so we can keep them mounted (keep-alive).
  const [mountedTabs, setMountedTabs] = useState<Set<TabId>>(() => new Set([initialTab ?? defaultTab]));

  // Helper: get view for a specific tab
  const getView = useCallback((tab: TabId): View => viewMap[tab] ?? { kind: "list" }, [viewMap]);

  // Helper: set view for a specific tab
  const setViewFor = useCallback(
    (tab: TabId, v: View) => setViewMap((prev) => ({ ...prev, [tab]: v })),
    [],
  );

  // Track the last initialTab we reacted to, so we only switch to a new
  // sub-tab when the sidebar navigation genuinely changes (not on mere re-renders).
  const lastInitialTab = useRef(initialTab);
  React.useEffect(() => {
    if (initialTab && initialTab !== lastInitialTab.current) {
      lastInitialTab.current = initialTab;
      setActiveTab(initialTab);
      setMountedTabs((prev) => {
        if (prev.has(initialTab)) return prev;
        return new Set(prev).add(initialTab);
      });
    }
  }, [initialTab]);

  const handleTabChange = (tabId: TabId) => {
    setActiveTab(tabId);
    setMountedTabs((prev) => {
      if (prev.has(tabId)) return prev;
      return new Set(prev).add(tabId);
    });
  };

  /* ── Helper to render a sub-tab's content (keep-alive: mounted but hidden) ── */
  const renderSubTab = (tabId: TabId, content: React.ReactNode) => {
    if (!mountedTabs.has(tabId)) return null;
    return (
      <div key={tabId} className={`h-full ${activeTab !== tabId ? "hidden" : ""}`}>
        {content}
      </div>
    );
  };

  /* ── Render the view content for a given sub-tab ── */
  const renderTabContent = (tabId: TabId) => {
    const tabView = getView(tabId);

    // ---- Shared detail/create views ----
    if (tabId === "purchases" || (purchaseWorkflow === "simplified" && tabId !== "suppliers")) {
      if (tabView.kind === "purchase-detail") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <PurchaseDetailView
                purchaseId={tabView.purchaseId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "edit-purchase") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <EditPurchaseView
                purchaseId={tabView.purchaseId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
                onSaved={(purchaseId) =>
                  setViewFor(tabId, { kind: "purchase-detail", purchaseId })
                }
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "new-purchase") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <NewPurchaseView
                onBack={() => setViewFor(tabId, { kind: "list" })}
                onCreated={(purchaseId) =>
                  setViewFor(tabId, { kind: "purchase-detail", purchaseId })
                }
              />
            </div>
          </div>
        );
      }
    }

    if (tabId === "suppliers" && tabView.kind === "supplier-detail") {
      return (
        <div className="h-full flex flex-col gap-3">
          <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
            <SupplierDetailView
              supplier={tabView.supplier}
              onBack={() => setViewFor(tabId, { kind: "list" })}
              onViewPurchase={(purchaseId) =>
                setViewFor(tabId, { kind: "purchase-detail", purchaseId })
              }
              onCreatePurchase={() => setViewFor(tabId, { kind: "new-purchase" })}
              onSupplierUpdated={(updated) =>
                setViewFor(tabId, { kind: "supplier-detail", supplier: updated })
              }
            />
          </div>
        </div>
      );
    }

    // ---- Classic workflow views ----
    if (tabId === "orders") {
      if (tabView.kind === "order-detail") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <PurchaseOrderDetailView
                orderId={tabView.orderId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
                onEdit={(orderId) => setViewFor(tabId, { kind: "edit-order", orderId })}
                onCreateReceipt={(orderId) => {
                  setViewFor("receipts", { kind: "new-receipt", preselectedOrderId: orderId });
                  handleTabChange("receipts");
                }}
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "new-order") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <NewPurchaseOrderView
                onBack={() => setViewFor(tabId, { kind: "list" })}
                onCreated={(orderId) =>
                  setViewFor(tabId, { kind: "order-detail", orderId })
                }
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "edit-order") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <EditPurchaseOrderView
                orderId={tabView.orderId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
                onSaved={(orderId) =>
                  setViewFor(tabId, { kind: "order-detail", orderId })
                }
              />
            </div>
          </div>
        );
      }
    }

    if (tabId === "receipts") {
      if (tabView.kind === "receipt-detail") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <GoodsReceiptDetailView
                receiptId={tabView.receiptId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "new-receipt") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <NewGoodsReceiptView
                preselectedOrderId={tabView.preselectedOrderId}
                onBack={() => { setActiveTab("receipts"); setViewFor("receipts", { kind: "list" }); }}
                onCreated={(receiptId) =>
                  setViewFor(tabId, { kind: "receipt-detail", receiptId })
                }
              />
            </div>
          </div>
        );
      }
    }

    if (tabId === "invoices") {
      if (tabView.kind === "invoice-detail") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <InvoiceDetailView
                invoiceId={tabView.invoiceId}
                onBack={() => setViewFor(tabId, { kind: "list" })}
              />
            </div>
          </div>
        );
      }
      if (tabView.kind === "new-invoice") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
              <NewInvoiceView
                onBack={() => { setActiveTab("invoices"); setViewFor("invoices", { kind: "list" }); }}
                onCreated={(invoiceId) =>
                  setViewFor(tabId, { kind: "invoice-detail", invoiceId })
                }
              />
            </div>
          </div>
        );
      }
    }

    // ---- Fallback: list views ----
    return (
      <div className="h-full flex flex-col gap-3">
        <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
          {tabId === "purchases" && (
            <PurchasesTab
              onSelectPurchase={(p) =>
                setViewFor(tabId, { kind: "purchase-detail", purchaseId: p.id })
              }
              onCreatePurchase={() => setViewFor(tabId, { kind: "new-purchase" })}
              onEditPurchase={(p) =>
                setViewFor(tabId, { kind: "edit-purchase", purchaseId: p.id })
              }
            />
          )}
          {tabId === "suppliers" && (
            <SuppliersTab
              onSelectSupplier={(s) =>
                setViewFor(tabId, { kind: "supplier-detail", supplier: s })
              }
            />
          )}
          {tabId === "orders" && (
            <PurchaseOrdersTab
              onSelectOrder={(o) =>
                setViewFor(tabId, { kind: "order-detail", orderId: o.id })
              }
              onCreateOrder={() => setViewFor(tabId, { kind: "new-order" })}
              onEditOrder={(o) =>
                setViewFor(tabId, { kind: "edit-order", orderId: o.id })
              }
            />
          )}
          {tabId === "receipts" && (
            <GoodsReceiptsTab
              onSelectReceipt={(r) =>
                setViewFor(tabId, { kind: "receipt-detail", receiptId: r.id })
              }
              onCreateReceipt={() => setViewFor(tabId, { kind: "new-receipt" })}
            />
          )}
          {tabId === "invoices" && (
            <InvoicesTab
              onSelectInvoice={(inv) =>
                setViewFor(tabId, { kind: "invoice-detail", invoiceId: inv.id })
              }
              onCreateInvoice={() => setViewFor(tabId, { kind: "new-invoice" })}
            />
          )}
        </div>
      </div>
    );
  };

  /* ── All sub-tabs rendered simultaneously (keep-alive via CSS hidden) ── */
  const tabs: TabId[] = purchaseWorkflow === "simplified"
    ? ["purchases", "suppliers"]
    : ["orders", "receipts", "invoices", "suppliers"];

  return (
    <div className="h-full">
      {tabs.map((tabId) => renderSubTab(tabId, renderTabContent(tabId)))}
    </div>
  );
}
