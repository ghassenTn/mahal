/**
 * ComptabilitePage — Main accounting page.
 * Contains 7 sub-tabs: Plan Comptable, Journaux, Écritures, Grand Livre, Balance, Lettrage, Rapprochement.
 */
import { useState, useRef, useCallback, useEffect } from "react";
import {
  BookOpen,
  FileStack,
  FilePen,
  BookOpenCheck,
  Scale,
  Link,
  Landmark,
} from "lucide-react";
import { PlanComptableTab } from "./comptabilite/PlanComptableTab";
import { JournauxTab } from "./comptabilite/JournauxTab";
import { EcrituresTab } from "./comptabilite/EcrituresTab";
import { GrandLivreTab } from "./comptabilite/GrandLivreTab";
import { BalanceTab } from "./comptabilite/BalanceTab";
import { LettrageTab } from "./comptabilite/LettrageTab";
import { RapprochementTab } from "./comptabilite/RapprochementTab";

type TabId = "plan" | "journaux" | "ecritures" | "grandlivre" | "balance" | "lettrage" | "rapprochement";

const TABS: { id: TabId; label: string; icon: typeof BookOpen }[] = [
  { id: "plan", label: "Plan Comptable", icon: BookOpen },
  { id: "journaux", label: "Journaux", icon: FileStack },
  { id: "ecritures", label: "Écritures", icon: FilePen },
  { id: "grandlivre", label: "Grand Livre", icon: BookOpenCheck },
  { id: "balance", label: "Balance", icon: Scale },
  { id: "lettrage", label: "Lettrage", icon: Link },
  { id: "rapprochement", label: "Rapprochement", icon: Landmark },
];

export function ComptabilitePage({
  initialTab,
}: {
  initialTab?: string;
}) {
  const mapInitialTab = (t?: string): TabId => {
    if (t && TABS.some((tab) => tab.id === t)) return t as TabId;
    return "plan";
  };

  const [activeTab, setActiveTab] = useState<TabId>(mapInitialTab(initialTab));

  const [mountedTabs, setMountedTabs] = useState<Set<TabId>>(
    () => new Set([mapInitialTab(initialTab)]),
  );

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
      <div className="shrink-0 flex items-center gap-1 border-b border-border pb-0.5 overflow-x-auto scrollbar-thin">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium rounded-t-md transition-colors border-b-2 whitespace-nowrap ${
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
        {mountedTabs.has("plan") && (
          <div className={activeTab !== "plan" ? "hidden" : ""}>
            <PlanComptableTab />
          </div>
        )}
        {mountedTabs.has("journaux") && (
          <div className={activeTab !== "journaux" ? "hidden" : ""}>
            <JournauxTab />
          </div>
        )}
        {mountedTabs.has("ecritures") && (
          <div className={activeTab !== "ecritures" ? "hidden" : ""}>
            <EcrituresTab />
          </div>
        )}
        {mountedTabs.has("grandlivre") && (
          <div className={activeTab !== "grandlivre" ? "hidden" : ""}>
            <GrandLivreTab />
          </div>
        )}
        {mountedTabs.has("balance") && (
          <div className={activeTab !== "balance" ? "hidden" : ""}>
            <BalanceTab />
          </div>
        )}
        {mountedTabs.has("lettrage") && (
          <div className={activeTab !== "lettrage" ? "hidden" : ""}>
            <LettrageTab />
          </div>
        )}
        {mountedTabs.has("rapprochement") && (
          <div className={activeTab !== "rapprochement" ? "hidden" : ""}>
            <RapprochementTab />
          </div>
        )}
      </div>
    </div>
  );
}
