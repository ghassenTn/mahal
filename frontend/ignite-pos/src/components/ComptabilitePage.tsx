/**
 * ComptabilitePage — Main accounting page.
 * Uses a section navigator instead of horizontal tabs.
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
  Percent,
} from "lucide-react";
import { PlanComptableTab } from "./comptabilite/PlanComptableTab";
import { JournauxTab } from "./comptabilite/JournauxTab";
import { EcrituresTab } from "./comptabilite/EcrituresTab";
import { GrandLivreTab } from "./comptabilite/GrandLivreTab";
import { BalanceTab } from "./comptabilite/BalanceTab";
import { LettrageTab } from "./comptabilite/LettrageTab";
import { RapprochementTab } from "./comptabilite/RapprochementTab";
import { TaxesTab } from "./comptabilite/TaxesTab";

type TabId = "plan" | "journaux" | "taxes" | "ecritures" | "grandlivre" | "balance" | "lettrage" | "rapprochement";

const TABS: {
  id: TabId;
  label: string;
  icon: typeof BookOpen;
  description: string;
}[] = [
  {
    id: "plan",
    label: "Plan Comptable",
    icon: BookOpen,
    description: "Structure des comptes et hiérarchie comptable.",
  },
  {
    id: "journaux",
    label: "Journaux",
    icon: FileStack,
    description: "Paramétrage des journaux d'achats, ventes et trésorerie.",
  },
  {
    id: "taxes",
    label: "Taxes (TVA)",
    icon: Percent,
    description: "Codes TVA déductible et collectée liés aux comptes.",
  },
  {
    id: "ecritures",
    label: "Écritures",
    icon: FilePen,
    description: "Saisie et validation des écritures comptables.",
  },
  {
    id: "grandlivre",
    label: "Grand Livre",
    icon: BookOpenCheck,
    description: "Consultation détaillée des mouvements par compte.",
  },
  {
    id: "balance",
    label: "Balance",
    icon: Scale,
    description: "Vue synthétique des soldes débit et crédit.",
  },
  {
    id: "lettrage",
    label: "Lettrage",
    icon: Link,
    description: "Rapprochement des factures et règlements tiers.",
  },
  {
    id: "rapprochement",
    label: "Rapprochement bancaire",
    icon: Landmark,
    description: "Pointage des relevés bancaires compte par compte.",
  },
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

  const activeSection = TABS.find((tab) => tab.id === activeTab) ?? TABS[0];
  const ActiveIcon = activeSection.icon;

  return (
    <div className="h-full flex flex-col gap-3 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-4">
      <aside className="shrink-0 lg:min-h-0">
        <div className="rounded-2xl border border-border bg-card/70 p-3 sm:p-4 backdrop-blur-sm">
          <div className="mb-4 hidden lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Comptabilite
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
        {mountedTabs.has("taxes") && (
          <div className={activeTab !== "taxes" ? "hidden" : ""}>
            <TaxesTab />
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
      </section>
    </div>
  );
}
