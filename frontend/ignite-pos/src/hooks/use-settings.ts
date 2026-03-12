/**
 * Settings API types + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiUpload } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type PurchaseWorkflow = "simplified" | "classic";

export type PaymentMethodKey =
  | "cash"
  | "tpe"
  | "virement"
  | "cheque"
  | "mobile"
  | "troc"
  | "credit";

export interface PaymentMethodDef {
  key: PaymentMethodKey;
  label: string;
  icon: string; // emoji
  alwaysActive?: boolean;
}

/** Master list of all payment methods the system knows about. */
export const ALL_PAYMENT_METHODS: PaymentMethodDef[] = [
  { key: "cash",     label: "Espèces",                icon: "💵", alwaysActive: true },
  { key: "tpe",      label: "Carte Bancaire (TPE)",    icon: "💳" },
  { key: "virement", label: "Virement / Versement",    icon: "🏦" },
  { key: "cheque",   label: "Chèque",                  icon: "📝" },
  { key: "mobile",   label: "Mobile Payment",          icon: "📱" },
  { key: "troc",     label: "Troc / Reprise",          icon: "🔄" },
  { key: "credit",   label: "Facilité / Crédit",       icon: "⏳" },
];

export interface ShopSettings {
  purchase_workflow: PurchaseWorkflow;
  active_payment_methods: PaymentMethodKey[];
  icon: string | null;
  trash_enabled: boolean;
  tabs_enabled: boolean;
  rs_enabled: boolean;
  rs_default_rate: number;
  tva_enabled: boolean;
  tva_rates: number[];
  tva_default_rate: number;
  timbre_fiscal_enabled: boolean;
  timbre_fiscal_amount: number;
  currency: string;
  // Modules
  comptabilite_enabled: boolean;
  sav_enabled: boolean;
  // Company identity (for invoices / PDF)
  shop_name: string;
  company_address: string;
  company_phone: string;
  matricule_fiscal: string;
  rc_number: string;
  rib: string;
}

export interface ShopSettingsUpdate {
  purchase_workflow?: PurchaseWorkflow;
  active_payment_methods?: PaymentMethodKey[];
  trash_enabled?: boolean;
  tabs_enabled?: boolean;
  rs_enabled?: boolean;
  rs_default_rate?: number;
  tva_enabled?: boolean;
  tva_rates?: number[];
  tva_default_rate?: number;
  timbre_fiscal_enabled?: boolean;
  timbre_fiscal_amount?: number;
  currency?: string;
  comptabilite_enabled?: boolean;
  sav_enabled?: boolean;
  // Company identity
  company_address?: string;
  company_phone?: string;
  matricule_fiscal?: string;
  rc_number?: string;
  rib?: string;
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/** Fetch current shop settings. */
export function useSettings() {
  return useQuery<ShopSettings>({
    queryKey: ["settings"],
    queryFn: () => apiFetch("/auth/settings"),
  });
}

/** Update shop settings. */
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation<ShopSettings, Error, ShopSettingsUpdate>({
    mutationFn: (data) =>
      apiFetch("/auth/settings", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}

/** Upload shop icon. */
export function useUploadIcon() {
  const qc = useQueryClient();
  return useMutation<ShopSettings, Error, File>({
    mutationFn: (file) => {
      const fd = new FormData();
      fd.append("icon", file);
      return apiUpload<ShopSettings>("/auth/settings/icon", fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}

/** Delete shop icon. */
export function useDeleteIcon() {
  const qc = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: () =>
      apiFetch("/auth/settings/icon", { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}
