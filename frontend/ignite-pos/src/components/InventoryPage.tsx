import React, { useState, useRef } from "react";
import { EmplacementsTab } from "./inventory/EmplacementsTab";
import { StockOverviewTab } from "./inventory/StockOverviewTab";
import { MovementsTab } from "./inventory/MovementsTab";
import { TransfersTab } from "./inventory/TransfersTab";

type TabId = "emplacements" | "overview" | "transfers" | "movements";

export function InventoryPage({ initialTab }: { initialTab?: TabId }) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab ?? "emplacements");

  // Sync from sidebar — only when the sub-tab genuinely changes
  const lastInitialTab = useRef(initialTab);
  React.useEffect(() => {
    if (initialTab && initialTab !== lastInitialTab.current) {
      lastInitialTab.current = initialTab;
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Tab content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-md p-4">
        {activeTab === "emplacements" && <EmplacementsTab />}
        {activeTab === "overview" && <StockOverviewTab />}
        {activeTab === "transfers" && <TransfersTab />}
        {activeTab === "movements" && <MovementsTab />}
      </div>
    </div>
  );
}
