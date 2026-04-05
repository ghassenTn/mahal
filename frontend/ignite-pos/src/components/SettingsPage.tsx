/**
 * SettingsPage — Settings hub for Mahal Tn.
 * Displays a grid of settings categories. Clicking a category opens its specific settings view.
 */
import { useState, useEffect } from "react";
import {
  Save,
  Loader2,
  User,
  CreditCard,
  Blocks,
  Building2,
  FileSignature,
  Users,
  Percent,
  Landmark,
  FileText,
  Tags,
  FolderKanban,
  ChevronRight,
  ArrowLeft,
  ClipboardList,
} from "lucide-react";
import {
  useSettings,
  useUpdateSettings,
  type PurchaseWorkflow,
  type PaymentMethodKey,
} from "@/hooks/use-settings";
import { toast } from "sonner";
import { WorkflowTab } from "./settings/WorkflowTab";
import { PaymentTab } from "./settings/PaymentTab";
import { TabsTab } from "./settings/TabsTab";
import { SettingsDrawer } from "./settings/SettingsDrawer";

type SettingsView = "hub" | "workflow" | "payment" | "tabs";

export function SettingsPage({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  const [view, setView] = useState<SettingsView>("hub");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  /* ── Local state (mirrors server state until saved) ── */
  const [workflow, setWorkflow] = useState<PurchaseWorkflow>("simplified");
  const [activeMethods, setActiveMethods] = useState<PaymentMethodKey[]>(["cash"]);
  const [tabsEnabled, setTabsEnabled] = useState(false);

  useEffect(() => {
    if (settings) {
      setWorkflow(settings.purchase_workflow);
      setActiveMethods(
        settings.active_payment_methods?.length
          ? settings.active_payment_methods
          : ["cash"],
      );
      setTabsEnabled(settings.tabs_enabled ?? false);
    }
  }, [settings]);

  /* ── Change detection ── */
  const hasChanges = settings
    ? workflow !== settings.purchase_workflow ||
      JSON.stringify([...activeMethods].sort()) !==
        JSON.stringify([...(settings.active_payment_methods ?? ["cash"])].sort()) ||
      tabsEnabled !== (settings.tabs_enabled ?? false)
    : false;

  /* ── Save ── */
  const handleSave = () => {
    updateSettings.mutate(
      { purchase_workflow: workflow, active_payment_methods: activeMethods, tabs_enabled: tabsEnabled },
      {
        onSuccess: () => {
          toast.success("Paramètres enregistrés");
          setIsDrawerOpen(false);
          setView("hub");
        },
        onError: () => toast.error("Erreur lors de la sauvegarde"),
      },
    );
  };

  const openDrawer = (newView: SettingsView) => {
    setView(newView);
    setIsDrawerOpen(true);
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    // Reset local state to server state when closing without saving
    if (settings) {
      setWorkflow(settings.purchase_workflow);
      setActiveMethods(
        settings.active_payment_methods?.length
          ? settings.active_payment_methods
          : ["cash"],
      );
      setTabsEnabled(settings.tabs_enabled ?? false);
    }
    // Optional: delay setting view to hub to allow exit animation to finish
    setTimeout(() => setView("hub"), 300);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-muted-foreground" size={24} />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col gap-3">
      <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5 space-y-8">
          {/* Header */}
          {!hideTitle && (
            <div>
              <h1 className="text-lg font-bold text-foreground">Paramètres</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Gérez votre compte, entreprise et paramètres de l'application
              </p>
            </div>
          )}

          {/* Paramètres de l'application */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground">
              Paramètres de l'application
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <SettingsCard
                icon={<ClipboardList size={20} />}
                title="Workflow des achats"
                description="Choisissez le mode de gestion de vos achats fournisseurs"
                onClick={() => openDrawer("workflow")}
              />
              <SettingsCard
                icon={<CreditCard size={20} />}
                title="Modes de paiement"
                description="Activez les modes de paiement acceptés par votre boutique"
                onClick={() => openDrawer("payment")}
              />
              <SettingsCard
                icon={<FolderKanban size={20} />}
                title="Onglets de navigation"
                description="Activez les onglets de type navigateur pour une navigation rapide"
                onClick={() => openDrawer("tabs")}
              />
            </div>
          </div>
      </div>

      <SettingsDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        title={
          view === "workflow"
            ? "Workflow des achats"
            : view === "payment"
              ? "Modes de paiement"
              : "Onglets de navigation"
        }
        description={
          view === "workflow"
            ? "Choisissez le mode de gestion de vos achats fournisseurs"
            : view === "payment"
              ? "Activez les modes de paiement acceptés par votre boutique"
              : "Activez ou désactivez les onglets de type navigateur dans l'interface"
        }
        onSave={handleSave}
        isSaving={updateSettings.isPending}
        hasChanges={hasChanges}
      >
        {view === "workflow" && (
          <WorkflowTab workflow={workflow} onChange={setWorkflow} />
        )}
        {view === "payment" && (
          <PaymentTab activeMethods={activeMethods} onChange={setActiveMethods} />
        )}
        {view === "tabs" && (
          <TabsTab enabled={tabsEnabled} onChange={setTabsEnabled} />
        )}
      </SettingsDrawer>
    </div>
  );
}

function SettingsCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center text-left p-4 bg-muted/30 border border-border rounded-xl hover:bg-muted/60 transition-all group"
    >
      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
        {icon}
      </div>
      <div className="flex-1 ml-4 min-w-0">
        <h3 className="text-sm font-semibold text-foreground truncate">
          {title}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
          {description}
        </p>
      </div>
      <ChevronRight
        size={18}
        className="text-muted-foreground group-hover:text-foreground transition-colors ml-2 shrink-0"
      />
    </button>
  );
}
