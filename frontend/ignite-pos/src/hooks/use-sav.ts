/**
 * SAV (Repairs) API types + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type ReparationStatus =
  | "attente"
  | "diagnostic"
  | "en_attente_piece"
  | "en_cours"
  | "termine"
  | "livre"
  | "annule";

export type ReparationPriority = "low" | "normal" | "high" | "urgent";

export interface Reparation {
  id: number;
  customer_id: number | null;
  client_name: string;
  client_phone: string;

  device_type: string;
  device_brand: string;
  device_model: string;
  device_serial: string;
  device_password: string;
  device_condition: string;

  issue_description: string;
  diagnostic: string;
  solution: string;
  technician: string;

  estimated_cost: number;
  final_cost: number;
  deposit_amount: number;
  is_paid: boolean;

  status: ReparationStatus;
  priority: ReparationPriority;

  received_at: string;
  completed_at: string | null;
  delivered_at: string | null;
  notes: string;

  created_at: string;
  updated_at: string;
}

export interface StatusHistoryEntry {
  id: number;
  old_status: string;
  new_status: string;
  changed_by: string;
  note: string;
  changed_at: string;
}

export interface ReparationDetail extends Reparation {
  status_history: StatusHistoryEntry[];
}

export interface ReparationIn {
  customer_id?: number | null;
  client_name: string;
  client_phone?: string;

  device_type?: string;
  device_brand?: string;
  device_model?: string;
  device_serial?: string;
  device_password?: string;
  device_condition?: string;

  issue_description: string;
  diagnostic?: string;
  technician?: string;
  priority?: ReparationPriority;

  estimated_cost?: number;
  deposit_amount?: number;
  notes?: string;
}

export interface ReparationUpdateIn {
  customer_id?: number | null;
  client_name?: string;
  client_phone?: string;

  device_type?: string;
  device_brand?: string;
  device_model?: string;
  device_serial?: string;
  device_password?: string;
  device_condition?: string;

  issue_description?: string;
  diagnostic?: string;
  solution?: string;
  technician?: string;
  priority?: ReparationPriority;

  estimated_cost?: number;
  final_cost?: number;
  deposit_amount?: number;
  is_paid?: boolean;
  notes?: string;
}

export interface ReparationStats {
  total: number;
  attente: number;
  diagnostic: number;
  en_attente_piece: number;
  en_cours: number;
  termine: number;
  livre: number;
  annule: number;
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/** List reparations (with optional filters). */
export function useReparations(filters?: {
  status?: ReparationStatus;
  search?: string;
  priority?: ReparationPriority;
}) {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.search) params.set("search", filters.search);
  if (filters?.priority) params.set("priority", filters.priority);
  const qs = params.toString();
  return useQuery<Reparation[]>({
    queryKey: ["reparations", filters],
    queryFn: () => apiFetch(`/sav/reparations${qs ? `?${qs}` : ""}`),
  });
}

/** Fetch a single reparation with status history. */
export function useReparation(id: number | null) {
  return useQuery<ReparationDetail>({
    queryKey: ["reparation", id],
    queryFn: () => apiFetch(`/sav/reparations/${id}`),
    enabled: id !== null && id > 0,
  });
}

/** Get repair stats (counts per status). */
export function useReparationStats() {
  return useQuery<ReparationStats>({
    queryKey: ["reparation-stats"],
    queryFn: () => apiFetch("/sav/reparations/stats"),
  });
}

/** Create a new reparation. */
export function useCreateReparation() {
  const qc = useQueryClient();
  return useMutation<Reparation, Error, ReparationIn>({
    mutationFn: (data) =>
      apiFetch("/sav/reparations", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reparations"] });
      qc.invalidateQueries({ queryKey: ["reparation-stats"] });
    },
  });
}

/** Update a reparation. */
export function useUpdateReparation() {
  const qc = useQueryClient();
  return useMutation<
    Reparation,
    Error,
    { id: number; data: ReparationUpdateIn }
  >({
    mutationFn: ({ id, data }) =>
      apiFetch(`/sav/reparations/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["reparations"] });
      qc.invalidateQueries({ queryKey: ["reparation", vars.id] });
      qc.invalidateQueries({ queryKey: ["reparation-stats"] });
    },
  });
}

/** Change the status of a reparation. */
export function useChangeReparationStatus() {
  const qc = useQueryClient();
  return useMutation<
    Reparation,
    Error,
    { id: number; status: ReparationStatus; note?: string }
  >({
    mutationFn: ({ id, status, note }) =>
      apiFetch(`/sav/reparations/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status, note: note ?? "" }),
      }),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["reparations"] });
      qc.invalidateQueries({ queryKey: ["reparation", vars.id] });
      qc.invalidateQueries({ queryKey: ["reparation-stats"] });
    },
  });
}

/** Delete a reparation. */
export function useDeleteReparation() {
  const qc = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: (id) =>
      apiFetch(`/sav/reparations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reparations"] });
      qc.invalidateQueries({ queryKey: ["reparation-stats"] });
    },
  });
}
