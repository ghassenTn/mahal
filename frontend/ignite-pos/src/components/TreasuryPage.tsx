/**
 * TreasuryPage — Main treasury / trésorerie page.
 * Contains 4 sub-tabs: Aperçu, Caisse, Dépenses, Comptes.
 */
import { useState, useRef, useCallback, useEffect } from "react";
import {
  BarChart3,
  Banknote,
  Receipt,
  Landmark,
} from "lucide-react";
import { OverviewTab } from "./treasury/OverviewTab";
import { CaisseTab } from "./treasury/CaisseTab";
import { DepensesTab } from "./treasury/DepensesTab";
import { ComptesTab } from "./treasury/ComptesTab";

type TabId = "overview" | "caisse" | "depenses" | "comptes";

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview", label: "Aperçu", icon: BarChart3 },
  { id: "caisse", label: "Caisse", icon: Banknote },
  { id: "depenses", label: "Dépenses", icon: Receipt },
  { id: "comptes", label: "Comptes", icon: Landmark },
];

export function TreasuryPage({
  initialTab,
  hideTitle = false,
}: {
  initialTab?: string;
  hideTitle?: boolean;
}) {
  const mapInitialTab = (t?: string): TabId => {
    if (t === "caisse") return "caisse";
    if (t === "depenses") return "depenses";
    if (t === "comptes") return "comptes";
    return "overview";
  };

  const [activeTab, setActiveTab] = useState<TabId>(mapInitialTab(initialTab));

  // Track which tabs have been mounted (keep-alive)
  const [mountedTabs, setMountedTabs] = useState<Set<TabId>>(
    () => new Set([mapInitialTab(initialTab)]),
  );

  // React to parent changing initialTab
  const lastInitialTab = useRef(initialTab);
  useEffect(() => {
    if (initialTab && initialTab !== lastInitialTab.current) {
      lastInitialTab.current = initialTab;
      const tab = mapInitialTab(initialTab);
      setActiveTab(tab);
      setMountedTabs((prev) => {
        if (prev.has(tab)) return prev;
        return new Set(prev).add(tab);
      });
    }
  }, [initialTab]);

  const handleTabChange = useCallback((tabId: TabId) => {
    setActiveTab(tabId);
    setMountedTabs((prev) => {
      if (prev.has(tabId)) return prev;
      return new Set(prev).add(tabId);
    });
  }, []);

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Sub-tab bar */}
      <div className="shrink-0 flex items-center gap-1 border-b border-border pb-0.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium rounded-t-md transition-colors border-b-2 ${
                isActive
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content (keep-alive) */}
      <div className="flex-1 overflow-y-auto scrollbar-thin pr-1">
        {mountedTabs.has("overview") && (
          <div className={activeTab !== "overview" ? "hidden" : ""}>
            <OverviewTab />
          </div>
        )}
        {mountedTabs.has("caisse") && (
          <div className={activeTab !== "caisse" ? "hidden" : ""}>
            <CaisseTab />
          </div>
        )}
        {mountedTabs.has("depenses") && (
          <div className={activeTab !== "depenses" ? "hidden" : ""}>
            <DepensesTab />
          </div>
        )}
        {mountedTabs.has("comptes") && (
          <div className={activeTab !== "comptes" ? "hidden" : ""}>
            <ComptesTab />
          </div>
        )}
      </div>
    </div>
  );
}
