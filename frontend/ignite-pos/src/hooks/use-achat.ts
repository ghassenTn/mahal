/**
 * Achat (Purchases) API types + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface Supplier {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  matricule_fiscal: string;
  rc_number: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SupplierIn {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  matricule_fiscal?: string;
  rc_number?: string;
  notes?: string;
}

export interface PurchaseItemIn {
  product_id: number;
  quantity?: number;
  unit_cost: number;
  serial_numbers?: string[];
}

export interface PurchaseItemOut {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_cost: string;
  total_cost: string;
  serial_numbers: string[];
  created_at: string;
}

export interface PurchaseIn {
  supplier_id?: number | null;
  location_id?: number | null;
  items: PurchaseItemIn[];
  notes?: string;
}

export interface PurchaseUpdateIn {
  supplier_id?: number | null;
  location_id?: number | null;
  notes?: string | null;
}

export interface PurchaseListOut {
  id: number;
  reference: string;
  supplier_id: number | null;
  supplier_name: string | null;
  status: "draft" | "validated" | "paid";
  total_cost: string;
  created_at: string;
}

export interface PurchaseOut {
  id: number;
  reference: string;
  supplier_id: number | null;
  supplier_name: string | null;
  status: "draft" | "validated" | "paid";
  location_id: number | null;
  location_name: string | null;
  total_cost: string;
  notes: string;
  created_by_id: number | null;
  validated_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: PurchaseItemOut[];
}

// ---------------------------------------------------------------------------
// Hooks — Suppliers
// ---------------------------------------------------------------------------
export function useSuppliers(search?: string) {
  return useQuery<Supplier[]>({
    queryKey: ["suppliers", search],
    queryFn: () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      return apiFetch(`/achat/suppliers${qs}`);
    },
  });
}

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: SupplierIn) =>
      apiFetch<Supplier>("/achat/suppliers", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useUpdateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: SupplierIn }) =>
      apiFetch<Supplier>(`/achat/suppliers/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

export function useDeleteSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/achat/suppliers/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["suppliers"] }),
  });
}

// ---------------------------------------------------------------------------
// Hooks — Purchases
// ---------------------------------------------------------------------------
export interface PurchaseFilters {
  status?: string;
  supplier_id?: number;
  search?: string;
}

export function usePurchases(filters?: PurchaseFilters) {
  return useQuery<PurchaseListOut[]>({
    queryKey: ["purchases", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.supplier_id) params.set("supplier_id", String(filters.supplier_id));
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/achat/purchases${qs ? `?${qs}` : ""}`);
    },
  });
}

export function usePurchase(id: number) {
  return useQuery<PurchaseOut>({
    queryKey: ["purchase", id],
    queryFn: () => apiFetch(`/achat/purchases/${id}`),
    enabled: id > 0,
  });
}

export function useCreatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PurchaseIn) =>
      apiFetch<PurchaseOut>("/achat/purchases", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchases"] }),
  });
}

export function useUpdatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: PurchaseUpdateIn }) =>
      apiFetch<PurchaseOut>(`/achat/purchases/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["purchase", vars.id] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
    },
  });
}

export interface PurchaseItemUpdateIn {
  quantity?: number;
  unit_cost?: number;
  serial_numbers?: string[];
}

export function useAddPurchaseItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, data }: { purchaseId: number; data: PurchaseItemIn }) =>
      apiFetch<PurchaseOut>(`/achat/purchases/${purchaseId}/items`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["purchase", vars.purchaseId] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
    },
  });
}

export function useRemovePurchaseItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, itemId }: { purchaseId: number; itemId: number }) =>
      apiFetch<PurchaseOut>(`/achat/purchases/${purchaseId}/items/${itemId}`, {
        method: "DELETE",
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["purchase", vars.purchaseId] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
    },
  });
}

export function useUpdatePurchaseItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      purchaseId,
      itemId,
      data,
    }: {
      purchaseId: number;
      itemId: number;
      data: PurchaseItemUpdateIn;
    }) =>
      apiFetch<PurchaseOut>(
        `/achat/purchases/${purchaseId}/items/${itemId}`,
        { method: "PUT", body: JSON.stringify(data) },
      ),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["purchase", vars.purchaseId] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
    },
  });
}

export function useValidatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (purchaseId: number) =>
      apiFetch<PurchaseOut>(`/achat/purchases/${purchaseId}/validate`, {
        method: "POST",
      }),
    onSuccess: (_, purchaseId) => {
      qc.invalidateQueries({ queryKey: ["purchase", purchaseId] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
    },
  });
}

export interface PaymentData {
  payment_method: string;
  cheque_number?: string;
  cheque_due_date?: string; // YYYY-MM-DD
}

export function usePayPurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseId, ...payData }: { purchaseId: number } & PaymentData) =>
      apiFetch<PurchaseOut>(`/achat/purchases/${purchaseId}/pay`, {
        method: "POST",
        body: JSON.stringify(payData),
      }),
    onSuccess: (_, { purchaseId }) => {
      qc.invalidateQueries({ queryKey: ["purchase", purchaseId] });
      qc.invalidateQueries({ queryKey: ["purchases"] });
    },
  });
}

export function useDeletePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (purchaseId: number) =>
      apiFetch(`/achat/purchases/${purchaseId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchases"] }),
  });
}

// ===========================================================================
// Classic Workflow — Types
// ===========================================================================

export interface PurchaseOrderItemIn {
  product_id: number;
  quantity: number;
  unit_cost: number;
}

export interface PurchaseOrderItemOut {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  received_qty: number;
  unit_cost: string;
  total_cost: string;
}

export interface PurchaseOrderIn {
  supplier_id?: number | null;
  items: PurchaseOrderItemIn[];
  notes?: string;
}

export interface PurchaseOrderUpdateIn {
  supplier_id?: number | null;
  notes?: string | null;
}

export type POStatus = "draft" | "sent" | "partially_received" | "fully_received";

export interface PurchaseOrderListOut {
  id: number;
  reference: string;
  supplier_id: number | null;
  supplier_name: string | null;
  status: POStatus;
  total_cost: string;
  created_at: string;
}

export interface PurchaseOrderOut {
  id: number;
  reference: string;
  supplier_id: number | null;
  supplier_name: string | null;
  status: POStatus;
  total_cost: string;
  notes: string;
  created_by_id: number | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
  items: PurchaseOrderItemOut[];
}

// Goods Receipt
export interface GoodsReceiptItemIn {
  po_item_id: number;
  product_id: number;
  quantity: number;
  serial_numbers?: string[];
}

export interface GoodsReceiptItemOut {
  id: number;
  po_item_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_cost: string;
  serial_numbers: string[];
}

export interface GoodsReceiptIn {
  purchase_order_id: number;
  location_id?: number | null;
  items: GoodsReceiptItemIn[];
  notes?: string;
  supplier_bl_number?: string;
}

export type GRStatus = "draft" | "validated";

export interface GoodsReceiptListOut {
  id: number;
  reference: string;
  purchase_order_ref: string | null;
  status: GRStatus;
  created_at: string;
}

export interface GoodsReceiptOut {
  id: number;
  reference: string;
  purchase_order_id: number;
  purchase_order_ref: string | null;
  location_id: number | null;
  location_name: string | null;
  supplier_bl_number: string;
  status: GRStatus;
  notes: string;
  created_by_id: number | null;
  validated_at: string | null;
  created_at: string;
  updated_at: string;
  items: GoodsReceiptItemOut[];
}

// Purchase Invoice
export interface PurchaseInvoiceItemIn {
  gr_item_id?: number | null;
  product_id: number;
  quantity: number;
  unit_cost: number;
  tva_rate?: number | null;
}

export interface PurchaseInvoiceItemOut {
  id: number;
  gr_item_id: number | null;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_cost: string;
  total_cost: string;
  tva_rate: string;
  tva_amount: string;
}

export interface PurchaseInvoiceIn {
  goods_receipt_ids: number[];
  items: PurchaseInvoiceItemIn[];
  notes?: string;
  supplier_invoice_number?: string;
  timbre_fiscal?: number;
  rs_rate?: number;
}

export type InvoiceStatus = "draft" | "confirmed" | "partially_paid" | "paid";

export interface PurchasePaymentOut {
  id: number;
  invoice_id: number;
  amount: string;
  payment_method: string;
  cheque_number: string;
  cheque_due_date: string | null;
  reference: string;
  payment_date: string | null;
  notes: string;
  created_at: string;
}

export interface PurchaseInvoiceListOut {
  id: number;
  reference: string;
  supplier_invoice_number: string;
  supplier_name: string | null;
  status: InvoiceStatus;
  total_ht: string;
  tva_amount: string;
  timbre_fiscal: string;
  rs_rate: string;
  rs_amount: string;
  total_amount: string;
  net_a_payer: string;
  amount_paid: string;
  remaining_amount: string;
  created_at: string;
}

export interface PurchaseInvoiceOut {
  id: number;
  reference: string;
  supplier_invoice_number: string;
  goods_receipt_ids: number[];
  supplier_id: number | null;
  supplier_name: string | null;
  supplier_address: string;
  supplier_phone: string;
  supplier_matricule_fiscal: string;
  supplier_rc_number: string;
  status: InvoiceStatus;
  total_ht: string;
  tva_amount: string;
  timbre_fiscal: string;
  rs_rate: string;
  rs_amount: string;
  total_amount: string;
  net_a_payer: string;
  amount_paid: string;
  remaining_amount: string;
  notes: string;
  created_by_id: number | null;
  confirmed_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: PurchaseInvoiceItemOut[];
  payments: PurchasePaymentOut[];
}

export interface InvoicePayIn {
  amount: number;
  payment_method?: string;
  cheque_number?: string;
  cheque_due_date?: string;
  reference?: string;
  payment_date?: string;
  notes?: string;
}

// Supplier Ledger / Balance
export interface SupplierLedgerEntryOut {
  id: number;
  supplier_id: number;
  invoice_id: number;
  invoice_reference: string;
  entry_type: "debit" | "credit";
  amount: string;
  description: string;
  created_at: string;
}

export interface SupplierBalanceOut {
  supplier_id: number;
  supplier_name: string;
  total_debit: string;
  total_credit: string;
  balance: string;
}

// Credit Note
export interface CreditNoteItemIn {
  invoice_item_id: number;
  quantity: number;
  serial_numbers?: string[];
}

export interface CreditNoteIn {
  items: CreditNoteItemIn[];
  notes?: string;
}

export interface CreditNoteItemOut {
  id: number;
  invoice_item_id: number | null;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_cost: string;
  total_cost: string;
  tva_rate: string;
  tva_amount: string;
  serial_numbers: string[];
}

export interface CreditNoteListOut {
  id: number;
  reference: string;
  invoice_id: number;
  invoice_reference: string;
  supplier_name: string | null;
  status: "draft" | "validated";
  net_credit: string;
  created_at: string;
}

export interface CreditNoteOut {
  id: number;
  reference: string;
  invoice_id: number;
  invoice_reference: string;
  supplier_id: number | null;
  supplier_name: string | null;
  status: "draft" | "validated";
  total_ht: string;
  tva_amount: string;
  total_amount: string;
  net_credit: string;
  notes: string;
  created_by_id: number | null;
  validated_at: string | null;
  created_at: string;
  updated_at: string;
  items: CreditNoteItemOut[];
}

// ===========================================================================
// Classic Workflow — Hooks: Purchase Orders
// ===========================================================================

export function usePurchaseOrders(filters?: { status?: string; supplier_id?: number; search?: string }) {
  return useQuery<PurchaseOrderListOut[]>({
    queryKey: ["purchase-orders", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.supplier_id) params.set("supplier_id", String(filters.supplier_id));
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/achat/orders${qs ? `?${qs}` : ""}`);
    },
  });
}

export function usePurchaseOrder(id: number) {
  return useQuery<PurchaseOrderOut>({
    queryKey: ["purchase-order", id],
    queryFn: () => apiFetch(`/achat/orders/${id}`),
    enabled: id > 0,
  });
}

export function useCreatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PurchaseOrderIn) =>
      apiFetch<PurchaseOrderOut>("/achat/orders", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchase-orders"] }),
  });
}

export function useUpdatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: PurchaseOrderUpdateIn }) =>
      apiFetch<PurchaseOrderOut>(`/achat/orders/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["purchase-order", vars.id] });
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
    },
  });
}

export function useSendPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: number) =>
      apiFetch<PurchaseOrderOut>(`/achat/orders/${orderId}/send`, {
        method: "POST",
      }),
    onSuccess: (_, orderId) => {
      qc.invalidateQueries({ queryKey: ["purchase-order", orderId] });
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
    },
  });
}

export function useDeletePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: number) =>
      apiFetch(`/achat/orders/${orderId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchase-orders"] }),
  });
}

// ===========================================================================
// Classic Workflow — Hooks: Goods Receipts
// ===========================================================================

export function useGoodsReceipts(filters?: { purchase_order_id?: number; status?: string; search?: string; invoiced?: boolean }) {
  return useQuery<GoodsReceiptListOut[]>({
    queryKey: ["goods-receipts", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.purchase_order_id) params.set("purchase_order_id", String(filters.purchase_order_id));
      if (filters?.status) params.set("status", filters.status);
      if (filters?.search) params.set("search", filters.search);
      if (filters?.invoiced !== undefined) params.set("invoiced", String(filters.invoiced));
      const qs = params.toString();
      return apiFetch(`/achat/receipts${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useGoodsReceipt(id: number) {
  return useQuery<GoodsReceiptOut>({
    queryKey: ["goods-receipt", id],
    queryFn: () => apiFetch(`/achat/receipts/${id}`),
    enabled: id > 0,
  });
}

export function useCreateGoodsReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: GoodsReceiptIn) =>
      apiFetch<GoodsReceiptOut>("/achat/receipts", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goods-receipts"] }),
  });
}

export function useValidateGoodsReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (receiptId: number) =>
      apiFetch<GoodsReceiptOut>(`/achat/receipts/${receiptId}/validate`, {
        method: "POST",
      }),
    onSuccess: (_, receiptId) => {
      qc.invalidateQueries({ queryKey: ["goods-receipt", receiptId] });
      qc.invalidateQueries({ queryKey: ["goods-receipts"] });
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
    },
  });
}

export function useDeleteGoodsReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (receiptId: number) =>
      apiFetch(`/achat/receipts/${receiptId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goods-receipts"] }),
  });
}

// ===========================================================================
// Classic Workflow — Hooks: Purchase Invoices
// ===========================================================================

export function usePurchaseInvoices(filters?: { status?: string; search?: string }) {
  return useQuery<PurchaseInvoiceListOut[]>({
    queryKey: ["purchase-invoices", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.status) params.set("status", filters.status);
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/achat/invoices${qs ? `?${qs}` : ""}`);
    },
  });
}

export function usePurchaseInvoice(id: number) {
  return useQuery<PurchaseInvoiceOut>({
    queryKey: ["purchase-invoice", id],
    queryFn: () => apiFetch(`/achat/invoices/${id}`),
    enabled: id > 0,
  });
}

export function useCreatePurchaseInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PurchaseInvoiceIn) =>
      apiFetch<PurchaseInvoiceOut>("/achat/invoices", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchase-invoices"] }),
  });
}

export function useConfirmPurchaseInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invoiceId: number) =>
      apiFetch<PurchaseInvoiceOut>(`/achat/invoices/${invoiceId}/confirm`, {
        method: "POST",
      }),
    onSuccess: (_, invoiceId) => {
      qc.invalidateQueries({ queryKey: ["purchase-invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["purchase-invoices"] });
    },
  });
}

export function usePayPurchaseInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceId, ...payData }: { invoiceId: number } & InvoicePayIn) =>
      apiFetch<PurchaseInvoiceOut>(`/achat/invoices/${invoiceId}/pay`, {
        method: "POST",
        body: JSON.stringify(payData),
      }),
    onSuccess: (_, { invoiceId }) => {
      qc.invalidateQueries({ queryKey: ["purchase-invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["purchase-invoices"] });
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
    },
  });
}

export function useDeletePurchaseInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invoiceId: number) =>
      apiFetch(`/achat/invoices/${invoiceId}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["purchase-invoices"] }),
  });
}

// ===========================================================================
// Classic Workflow — Hooks: Supplier Balance / Ledger
// ===========================================================================

export function useSupplierBalance(supplierId: number) {
  return useQuery<SupplierBalanceOut>({
    queryKey: ["supplier-balance", supplierId],
    queryFn: () => apiFetch(`/achat/suppliers/${supplierId}/balance`),
    enabled: supplierId > 0,
  });
}

export function useSupplierLedger(supplierId: number) {
  return useQuery<SupplierLedgerEntryOut[]>({
    queryKey: ["supplier-ledger", supplierId],
    queryFn: () => apiFetch(`/achat/suppliers/${supplierId}/ledger`),
    enabled: supplierId > 0,
  });
}

// ===========================================================================
// Credit Note Hooks
// ===========================================================================

export function useCreditNotesForInvoice(invoiceId: number) {
  return useQuery<CreditNoteListOut[]>({
    queryKey: ["invoice-credit-notes", invoiceId],
    queryFn: () => apiFetch(`/achat/invoices/${invoiceId}/credit-notes`),
    enabled: invoiceId > 0,
  });
}

export function useCreditNote(id: number) {
  return useQuery<CreditNoteOut>({
    queryKey: ["credit-note", id],
    queryFn: () => apiFetch(`/achat/credit-notes/${id}`),
    enabled: id > 0,
  });
}

export function useCreateCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceId, data }: { invoiceId: number; data: CreditNoteIn }) =>
      apiFetch<CreditNoteOut>(`/achat/invoices/${invoiceId}/credit-notes`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, { invoiceId }) => {
      qc.invalidateQueries({ queryKey: ["invoice-credit-notes", invoiceId] });
    },
  });
}

export function useValidateCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<CreditNoteOut>(`/achat/credit-notes/${id}/validate`, {
        method: "POST",
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["credit-note", data.id] });
      qc.invalidateQueries({ queryKey: ["invoice-credit-notes", data.invoice_id] });
      qc.invalidateQueries({ queryKey: ["purchase-invoice", data.invoice_id] });
      qc.invalidateQueries({ queryKey: ["purchase-invoices"] });
      qc.invalidateQueries({ queryKey: ["stock"] });
      qc.invalidateQueries({ queryKey: ["serial-units"] });
      qc.invalidateQueries({ queryKey: ["movements"] });
      if (data.supplier_id) {
        qc.invalidateQueries({ queryKey: ["supplier-ledger", data.supplier_id] });
        qc.invalidateQueries({ queryKey: ["supplier-balance", data.supplier_id] });
      }
    },
  });
}

export function useDeleteCreditNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/achat/credit-notes/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoice-credit-notes"] });
    },
  });
}
