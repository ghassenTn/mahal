/**
 * TreasuryPage — Main treasury / trésorerie page.
 * Uses a section navigator instead of horizontal tabs.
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

const TABS: {
  id: TabId;
  label: string;
  icon: typeof BarChart3;
  description: string;
}[] = [
  {
    id: "overview",
    label: "Aperçu",
    icon: BarChart3,
    description: "Vue globale de la caisse, des flux et des comptes.",
  },
  {
    id: "caisse",
    label: "Caisse",
    icon: Banknote,
    description: "Suivi quotidien des mouvements espèces et clôtures.",
  },
  {
    id: "depenses",
    label: "Dépenses",
    icon: Receipt,
    description: "Saisie et contrôle des sorties de trésorerie.",
  },
  {
    id: "comptes",
    label: "Comptes",
    icon: Landmark,
    description: "Paramétrage des comptes bancaires et financiers.",
  },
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

  const activeSection = TABS.find((tab) => tab.id === activeTab) ?? TABS[0];
  const ActiveIcon = activeSection.icon;

  return (
    <div className="h-full flex flex-col gap-3 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-4">
      <aside className="shrink-0 lg:min-h-0">
        <div className="rounded-2xl border border-border bg-card/70 p-3 sm:p-4 backdrop-blur-sm">
          <div className="mb-4 hidden lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Trésorerie
            </p>

          </div>

          <div className="lg:hidden">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Section active
            </label>
            <select
              value={activeTab}
              onChange={(e) => handleTabChange(e.target.value as TabId)}
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {TABS.map((tab) => (
                <option key={tab.id} value={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden lg:flex lg:flex-col lg:gap-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors ${
                    isActive
                      ? "border-primary/40 bg-primary/8 text-foreground shadow-sm"
                      : "border-border bg-background/80 text-muted-foreground hover:border-border/80 hover:bg-muted/40 hover:text-foreground"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Icon size={15} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13px] font-semibold ${isActive ? "text-foreground" : "text-inherit"}`}>
                        {tab.label}
                      </span>
                      <span className="mt-1 block text-[12px] leading-5 text-muted-foreground">
                        {tab.description}
                      </span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      <section className="min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card/35">
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <ActiveIcon size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-foreground">
                {activeSection.label}
              </h3>
              <p className="text-[13px] text-muted-foreground">
                {activeSection.description}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin p-4 sm:p-5">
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
      </section>
    </div>
  );
}
