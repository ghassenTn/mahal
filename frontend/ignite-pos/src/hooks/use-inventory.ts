/**
 * Inventory API types matching backend schemas + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types (mirrors backend Pydantic schemas)
// ---------------------------------------------------------------------------
export interface Emplacement {
  id: number;
  name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmplacementIn {
  name: string;
  description?: string;
  is_default?: boolean;
}

export interface StockEntry {
  id: number;
  product_id: number;
  product_name: string;
  location_id: number;
  location_name: string;
  quantity: number;
  updated_at: string;
}

export interface StockAdjustIn {
  product_id: number;
  location_id: number;
  quantity: number;
  notes?: string;
}

export interface SerialUnit {
  id: number;
  product_id: number;
  product_name: string;
  serial_number: string;
  location_id: number | null;
  location_name: string | null;
  status: "in_stock" | "sold" | "returned" | "defective";
  cost_price: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SerialUnitUpdateIn {
  location_id?: number | null;
  status?: string | null;
  cost_price?: number | null;
  notes?: string | null;
}

export interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  movement_type: "purchase" | "sale" | "transfer" | "adjustment" | "return";
  quantity: number;
  from_location_id: number | null;
  to_location_id: number | null;
  serial_unit_id: number | null;
  reference: string;
  notes: string;
  created_at: string;
}

export interface TransferIn {
  product_id: number;
  from_location_id: number;
  to_location_id: number;
  quantity?: number;
  serial_unit_id?: number | null;
  notes?: string;
}

export interface BulkTransferIn {
  product_id: number;
  from_location_id: number;
  to_location_id: number;
  serial_unit_ids: number[];
  notes?: string;
}

export interface BulkTransferOut {
  transferred: number;
  movements: number[];
}

export interface ProductStockSummary {
  product_id: number;
  product_name: string;
  product_type: string;
  total_quantity: number;
  serial_in_stock: number;
  locations: { location_id: number; location_name: string; quantity: number }[];
}

// ---------------------------------------------------------------------------
// Hooks — Emplacements
// ---------------------------------------------------------------------------
export function useEmplacements() {
  return useQuery<Emplacement[]>({
    queryKey: ["emplacements"],
    queryFn: () => apiFetch("/inventory/emplacements"),
  });
}

export function useCreateEmplacement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: EmplacementIn) =>
      apiFetch<Emplacement>("/inventory/emplacements", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emplacements"] }),
  });
}

export function useUpdateEmplacement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: EmplacementIn }) =>
      apiFetch<Emplacement>(`/inventory/emplacements/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emplacements"] }),
  });
}

export function useDeleteEmplacement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/inventory/emplacements/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emplacements"] }),
  });
}

// ---------------------------------------------------------------------------
// Hooks — Stock
// ---------------------------------------------------------------------------
export interface StockFilters {
  product_id?: number;
  location_id?: number;
}

export function useStock(filters?: StockFilters) {
  return useQuery<StockEntry[]>({
    queryKey: ["stock", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.product_id) params.set("product_id", String(filters.product_id));
      if (filters?.location_id) params.set("location_id", String(filters.location_id));
      const qs = params.toString();
      return apiFetch(`/inventory/stock${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useProductStockSummary(productId: number) {
  return useQuery<ProductStockSummary>({
    queryKey: ["stock-summary", productId],
    queryFn: () => apiFetch(`/inventory/stock/summary/${productId}`),
    enabled: productId > 0,
  });
}

// ---------------------------------------------------------------------------
// Hooks — Serial Units
// ---------------------------------------------------------------------------
export interface SerialUnitFilters {
  product_id?: number;
  location_id?: number;
  status?: string;
  search?: string;
}

export function useSerialUnits(filters?: SerialUnitFilters) {
  return useQuery<SerialUnit[]>({
    queryKey: ["serial-units", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.product_id) params.set("product_id", String(filters.product_id));
      if (filters?.location_id) params.set("location_id", String(filters.location_id));
      if (filters?.status) params.set("status", filters.status);
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/inventory/serial-units${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useUpdateSerialUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: SerialUnitUpdateIn }) =>
      apiFetch<SerialUnit>(`/inventory/serial-units/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Transfers
// ---------------------------------------------------------------------------
export function useTransferStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TransferIn) =>
      apiFetch<StockMovement>("/inventory/transfers", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
    },
  });
}

export function useBulkTransferStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkTransferIn) =>
      apiFetch<BulkTransferOut>("/inventory/transfers/bulk", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Movements (read-only)
// ---------------------------------------------------------------------------
export interface MovementFilters {
  product_id?: number;
  movement_type?: string;
  location_id?: number;
}

export function useMovements(filters?: MovementFilters) {
  return useQuery<StockMovement[]>({
    queryKey: ["movements", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.product_id) params.set("product_id", String(filters.product_id));
      if (filters?.movement_type) params.set("movement_type", filters.movement_type);
      if (filters?.location_id) params.set("location_id", String(filters.location_id));
      const qs = params.toString();
      return apiFetch(`/inventory/movements${qs ? `?${qs}` : ""}`);
    },
  });
}

// ---------------------------------------------------------------------------
// Types — Stock Overview (unified view)
// ---------------------------------------------------------------------------
export interface StockOverviewRow {
  id: string;
  kind: "standard" | "serialized";
  product_id: number;
  designation: string;
  brand: string;
  model: string;
  color: string;
  image: string | null;
  location_id: number | null;
  location_name: string | null;
  quantity: number;
  status: string;
  serial_number: string | null;
  serial_unit_id: number | null;
  serial_status: string | null;
}

// ---------------------------------------------------------------------------
// Hook — Stock Overview
// ---------------------------------------------------------------------------
export interface StockOverviewFilters {
  location_id?: number;
  search?: string;
  category_id?: number;
  brand_id?: number;
  model_id?: number;
}

export function useStockOverview(filters?: StockOverviewFilters) {
  return useQuery<StockOverviewRow[]>({
    queryKey: ["stock-overview", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.location_id) params.set("location_id", String(filters.location_id));
      if (filters?.search) params.set("search", filters.search);
      if (filters?.category_id) params.set("category_id", String(filters.category_id));
      if (filters?.brand_id) params.set("brand_id", String(filters.brand_id));
      if (filters?.model_id) params.set("model_id", String(filters.model_id));
      const qs = params.toString();
      return apiFetch(`/inventory/stock/overview${qs ? `?${qs}` : ""}`);
    },
  });
}
