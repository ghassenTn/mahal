/**
 * Sales API types matching backend schemas + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types (mirrors backend Pydantic schemas)
// ---------------------------------------------------------------------------
export interface CustomerAddress {
  id: number;
  address_type: "billing" | "shipping" | "other";
  name: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  phone: string;
  email: string;
}

export interface CustomerAddressIn {
  address_type: "billing" | "shipping" | "other";
  name: string;
  street?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  country?: string;
  phone?: string;
  email?: string;
}

export interface Customer {
  id: number;
  contact_type: "company" | "individual";
  customer_type: "passager" | "regulier" | "revendeur";
  name: string;
  cin: string;
  title: string;
  job_position: string;
  parent_company_id: number | null;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  language: string;
  salesperson_id: number | null;
  payment_terms: string;
  pricelist: string;
  customer_reference: string;
  bank_account: string;
  fiscal_position: string;
  accounting_notes: string;
  notes: string;
  alert_message: string;
  credit_balance: string;
  created_at: string;
  updated_at: string;
  addresses: CustomerAddress[];
}

export interface CustomerIn {
  contact_type?: "company" | "individual";
  customer_type?: "passager" | "regulier" | "revendeur";
  name: string;
  cin?: string;
  title?: string;
  job_position?: string;
  parent_company_id?: number | null;
  street?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  country?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  website?: string;
  language?: string;
  salesperson_id?: number | null;
  payment_terms?: string;
  pricelist?: string;
  customer_reference?: string;
  bank_account?: string;
  fiscal_position?: string;
  accounting_notes?: string;
  notes?: string;
  alert_message?: string;
  addresses?: CustomerAddressIn[];
}

export interface SaleItemIn {
  product_id: number;
  serial_unit_id?: number | null;
  quantity?: number;
  unit_price?: number | null; // null = use product.price
  discount?: number;
}

export interface SaleItemOut {
  id: number;
  product_id: number;
  product_name: string;
  serial_unit_id: number | null;
  serial_number: string | null;
  quantity: number;
  unit_price: string; // Decimal from backend
  discount: string;
  total: string;
  created_at: string;
}

export interface PaymentIn {
  method?: "cash" | "card" | "check" | "mobile" | "credit" | "voucher";
  amount: number;
  reference?: string;
  notes?: string;
}

export interface PaymentOut {
  id: number;
  method: string;
  amount: string;
  reference: string;
  notes: string;
  created_at: string;
}

export interface SaleIn {
  customer_id?: number | null;
  items: SaleItemIn[];
  discount_amount?: number;
  notes?: string;
}

export interface SaleOut {
  id: number;
  invoice_number: string;
  customer_id: number | null;
  customer_name: string | null;
  status: "draft" | "completed" | "returned";
  subtotal: string;
  discount_amount: string;
  total: string;
  amount_paid: string;
  balance_due: string;
  notes: string;
  created_by_id: number | null;
  created_by_name: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  items: SaleItemOut[];
  payments: PaymentOut[];
}

export interface SaleListOut {
  id: number;
  invoice_number: string;
  customer_id: number | null;
  customer_name: string | null;
  status: "draft" | "completed" | "returned";
  total: string;
  amount_paid: string;
  balance_due: string;
  created_by_name: string | null;
  created_at: string;
}

export interface SaleFilters {
  status?: string;
  customer_id?: number;
  search?: string;
}

// ---------------------------------------------------------------------------
// Types — StoreCreditVoucher (Bon d'Avoir)
// ---------------------------------------------------------------------------
export interface StoreCreditVoucher {
  id: number;
  code: string;
  amount: string;
  is_used: boolean;
  original_sale_id: number;
  original_invoice_number: string;
  used_in_sale_id: number | null;
  used_at: string | null;
  created_at: string;
}

export interface VoucherPaymentIn {
  voucher_code: string;
}

// ---------------------------------------------------------------------------
// Hooks — Customers
// ---------------------------------------------------------------------------
export function useCustomers(search?: string) {
  return useQuery<Customer[]>({
    queryKey: ["customers", search],
    queryFn: () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      return apiFetch(`/sales/customers${qs}`);
    },
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CustomerIn) =>
      apiFetch<Customer>("/sales/customers", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CustomerIn }) =>
      apiFetch<Customer>(`/sales/customers/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/sales/customers/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
  });
}

// ---------------------------------------------------------------------------
// Hooks — Sales
// ---------------------------------------------------------------------------
export function useSales(filters?: SaleFilters) {
  return useQuery<SaleListOut[]>({
    queryKey: ["sales", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.customer_id) params.set("customer_id", String(filters.customer_id));
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/sales/sales${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useSale(saleId: number | null) {
  return useQuery<SaleOut>({
    queryKey: ["sale", saleId],
    queryFn: () => apiFetch(`/sales/sales/${saleId}`),
    enabled: saleId !== null,
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: SaleIn) =>
      apiFetch<SaleOut>("/sales/sales", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useAddSaleItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: SaleItemIn }) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/items`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
    },
  });
}

export function useRemoveSaleItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, itemId }: { saleId: number; itemId: number }) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/items/${itemId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
    },
  });
}

export function useCompleteSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: CompleteSaleIn }) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/complete`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
    },
  });
}

export function useReturnSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (saleId: number) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/return`, {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Return Scenarios
// ---------------------------------------------------------------------------
export interface ExchangeItemIn {
  sale_item_id: number;
  new_serial_unit_id: number;
}

export interface CreateAvoirIn {
  sale_item_ids: number[];
}

export interface RefundCashIn {
  sale_item_ids: number[];
}

/** Scenario 1: Exchange IMEI — no money moves */
export function useExchangeItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: ExchangeItemIn }) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/exchange`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
    },
  });
}

/** Scenario 2: Avoir — store credit voucher, no cash leaves register */
export function useCreateAvoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: CreateAvoirIn }) =>
      apiFetch<StoreCreditVoucher>(`/sales/sales/${saleId}/avoir`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["vouchers"] });
    },
  });
}

/** Scenario 3: Cash refund — money out of register */
export function useRefundCash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: RefundCashIn }) =>
      apiFetch<SaleOut>(`/sales/sales/${saleId}/refund`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
    },
  });
}

export function useAddPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: PaymentIn }) =>
      apiFetch<PaymentOut>(`/sales/sales/${saleId}/payments`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Vouchers (Bons d'Avoir)
// ---------------------------------------------------------------------------
export function useVouchers(filters?: { is_used?: boolean; search?: string }) {
  return useQuery<StoreCreditVoucher[]>({
    queryKey: ["vouchers", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.is_used !== undefined) params.set("is_used", String(filters.is_used));
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/sales/vouchers${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useVoucherByCode(code: string | null) {
  return useQuery<StoreCreditVoucher>({
    queryKey: ["voucher", code],
    queryFn: () => apiFetch(`/sales/vouchers/${code}`),
    enabled: !!code,
  });
}

export function useRedeemVoucher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, data }: { saleId: number; data: VoucherPaymentIn }) =>
      apiFetch<StoreCreditVoucher>(`/sales/sales/${saleId}/redeem-voucher`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["sale"] });
      qc.invalidateQueries({ queryKey: ["vouchers"] });
      qc.invalidateQueries({ queryKey: ["voucher"] });
    },
  });
}
