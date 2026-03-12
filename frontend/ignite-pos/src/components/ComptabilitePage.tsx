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
  History,
} from "lucide-react";
import { PlanComptableTab } from "./comptabilite/PlanComptableTab";
import { JournauxTab } from "./comptabilite/JournauxTab";
import { EcrituresTab } from "./comptabilite/EcrituresTab";
import { GrandLivreTab } from "./comptabilite/GrandLivreTab";
import { BalanceTab } from "./comptabilite/BalanceTab";
import { LettrageTab } from "./comptabilite/LettrageTab";
import { RapprochementTab } from "./comptabilite/RapprochementTab";
import { TaxesTab } from "./comptabilite/TaxesTab";
import { EcheanciersTab } from "./comptabilite/EcheanciersTab";

type TabId = "plan" | "journaux" | "taxes" | "ecritures" | "grandlivre" | "balance" | "echeanciers" | "lettrage" | "rapprochement";

const TABS: {
  id: TabId;
  label: string;
  icon: typeof BookOpen;
  description: string;
}[] = [
  {
    id: "ecritures",
    label: "Écritures Comptables",
    icon: FilePen,
    description: "Saisie et validation des écritures comptables.",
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
  {
    id: "grandlivre",
    label: "Grand Livre",
    icon: BookOpenCheck,
    description: "Consultation détaillée des mouvements par compte.",
  },
  {
    id: "balance",
    label: "Balance Générale",
    icon: Scale,
    description: "Vue synthétique des soldes débit et crédit.",
  },
  {
    id: "echeanciers",
    label: "Échéanciers",
    icon: History,
    description: "Suivi des échéances clients et fournisseurs.",
  },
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
    label: "Codes Taxes",
    icon: Percent,
    description: "Codes TVA déductible et collectée liés aux comptes.",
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
    <div className="h-full flex flex-col gap-3 lg:gap-4">
      <section className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-2xl border border-border bg-card/35">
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
        {mountedTabs.has("ecritures") && (
          <div className={activeTab !== "ecritures" ? "hidden" : ""}>
            <EcrituresTab />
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
        {mountedTabs.has("echeanciers") && (
          <div className={activeTab !== "echeanciers" ? "hidden" : ""}>
            <EcheanciersTab />
          </div>
        )}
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
        </div>
      </section>
    </div>
  );
}
