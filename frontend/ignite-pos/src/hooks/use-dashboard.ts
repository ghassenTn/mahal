/**
 * Dashboard API types + React Query hook.
 */
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types (mirrors backend DashboardOut schema)
// ---------------------------------------------------------------------------
export interface KpiOut {
  value: number;
  delta_pct: number;
}

export interface PaymentBreakdownOut {
  method: string;
  total: number;
}

export interface DailySalesPointOut {
  date: string;    // "Lun", "Mar" …
  ventes: number;
}

export interface RecentSaleOut {
  time: string;
  invoice_number: string;
  customer: string;
  product: string;
  amount: number;
  method: string;
}

export interface DashboardOut {
  sales_today: KpiOut;
  items_sold_today: KpiOut;
  new_customers_today: KpiOut;
  weekly_chart: DailySalesPointOut[];
  payment_breakdown: PaymentBreakdownOut[];
  recent_sales: RecentSaleOut[];
}

// ---------------------------------------------------------------------------
// API call
// ---------------------------------------------------------------------------
export function fetchDashboard(): Promise<DashboardOut> {
  return apiFetch("/dashboard/");
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function useDashboard() {
  return useQuery<DashboardOut>({
    queryKey: ["dashboard"],
    queryFn: fetchDashboard,
    staleTime: 60_000,   // consider fresh for 1 minute
    refetchInterval: 120_000,  // auto-refresh every 2 minutes
  });
}
