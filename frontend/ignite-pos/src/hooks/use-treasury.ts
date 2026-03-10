/**
 * Treasury (Trésorerie) API types + React Query hooks.
 *
 * Covers: Financial Accounts, Cash Sessions, Cash Movements,
 *         Fund Transfers, Expense Categories, Expenses, Overview.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

// Financial Account
export interface FinancialAccount {
  id: number;
  name: string;
  account_type: "cash" | "bank" | "intermediate";
  balance: string;
  initial_balance: string;
  is_default: boolean;
  is_active: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface FinancialAccountIn {
  name: string;
  account_type?: "cash" | "bank" | "intermediate";
  initial_balance?: number;
  is_default?: boolean;
  notes?: string;
}

export interface FinancialAccountUpdateIn {
  name?: string;
  notes?: string;
  is_active?: boolean;
}

// Cash Session
export interface CashMovement {
  id: number;
  session_id: number;
  movement_type: "in" | "out";
  amount: string;
  reason: string;
  performed_by_id: number | null;
  performed_by_name: string | null;
  created_at: string;
}

export interface CashSession {
  id: number;
  account_id: number;
  account_name: string;
  opened_by_id: number | null;
  opened_by_name: string | null;
  closed_by_id: number | null;
  closed_by_name: string | null;
  status: "open" | "closed";
  opening_amount: string;
  expected_amount: string;
  counted_amount: string | null;
  discrepancy: string;
  notes: string;
  opened_at: string;
  closed_at: string | null;
  total_sales_cash: string;
  total_movements_in: string;
  total_movements_out: string;
  movements: CashMovement[];
}

export interface CashSessionListItem {
  id: number;
  account_id: number;
  account_name: string;
  opened_by_name: string | null;
  status: "open" | "closed";
  opening_amount: string;
  expected_amount: string;
  counted_amount: string | null;
  discrepancy: string;
  opened_at: string;
  closed_at: string | null;
}

export interface OpenSessionIn {
  account_id: number;
  opening_amount?: number;
  notes?: string;
}

export interface CloseSessionIn {
  counted_amount: number;
  notes?: string;
}

export interface CashMovementIn {
  movement_type: "in" | "out";
  amount: number;
  reason: string;
}

// Fund Transfer
export interface FundTransfer {
  id: number;
  source_id: number;
  source_name: string;
  destination_id: number;
  destination_name: string;
  amount: string;
  reference: string;
  notes: string;
  performed_by_id: number | null;
  performed_by_name: string | null;
  created_at: string;
}

export interface FundTransferIn {
  source_id: number;
  destination_id: number;
  amount: number;
  reference?: string;
  notes?: string;
}

// Expense Category
export interface ExpenseCategory {
  id: number;
  name: string;
  description: string;
  created_at: string;
}

export interface ExpenseCategoryIn {
  name: string;
  description?: string;
}

// Expense
export interface Expense {
  id: number;
  date: string;
  category_id: number | null;
  category_name: string | null;
  description: string;
  amount: string;
  tva_amount: string;
  total_amount: string;
  payment_source_id: number;
  payment_source_name: string;
  reference: string;
  notes: string;
  created_by_id: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseIn {
  date: string;
  category_id?: number | null;
  description: string;
  amount: number;
  tva_amount?: number;
  payment_source_id: number;
  reference?: string;
  notes?: string;
}

export interface ExpenseUpdateIn {
  date?: string;
  category_id?: number | null;
  description?: string;
  amount?: number;
  tva_amount?: number;
  payment_source_id?: number;
  reference?: string;
  notes?: string;
}

// Overview
export interface TreasuryOverview {
  total_cash: string;
  total_bank: string;
  total_intermediate: string;
  grand_total: string;
  total_expenses_month: string;
  open_sessions_count: number;
  accounts: FinancialAccount[];
}

// ---------------------------------------------------------------------------
// Query Keys
// ---------------------------------------------------------------------------
const KEYS = {
  overview: ["treasury", "overview"] as const,
  accounts: ["treasury", "accounts"] as const,
  sessions: ["treasury", "sessions"] as const,
  session: (id: number) => ["treasury", "sessions", id] as const,
  activeSession: (accountId?: number) =>
    ["treasury", "sessions", "active", accountId ?? "default"] as const,
  movements: (sessionId: number) =>
    ["treasury", "sessions", sessionId, "movements"] as const,
  transfers: ["treasury", "transfers"] as const,
  expenseCategories: ["treasury", "expense-categories"] as const,
  expenses: ["treasury", "expenses"] as const,
};

// ---------------------------------------------------------------------------
// Hooks: Overview
// ---------------------------------------------------------------------------
export function useTreasuryOverview() {
  return useQuery<TreasuryOverview>({
    queryKey: KEYS.overview,
    queryFn: () => apiFetch("/treasury/overview"),
  });
}

// ---------------------------------------------------------------------------
// Hooks: Financial Accounts
// ---------------------------------------------------------------------------
export function useAccounts(opts?: { type?: string; active?: boolean }) {
  const params = new URLSearchParams();
  if (opts?.type) params.set("account_type", opts.type);
  if (opts?.active !== undefined) params.set("is_active", String(opts.active));
  const q = params.toString();
  return useQuery<FinancialAccount[]>({
    queryKey: [...KEYS.accounts, opts?.type, opts?.active],
    queryFn: () => apiFetch(`/treasury/accounts${q ? `?${q}` : ""}`),
  });
}

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation<FinancialAccount, Error, FinancialAccountIn>({
    mutationFn: (data) =>
      apiFetch("/treasury/accounts", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation<
    FinancialAccount,
    Error,
    { id: number; data: FinancialAccountUpdateIn }
  >({
    mutationFn: ({ id, data }) =>
      apiFetch(`/treasury/accounts/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: (id) =>
      apiFetch(`/treasury/accounts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks: Cash Sessions
// ---------------------------------------------------------------------------
export function useSessions(opts?: { accountId?: number; status?: string }) {
  const params = new URLSearchParams();
  if (opts?.accountId) params.set("account_id", String(opts.accountId));
  if (opts?.status) params.set("status", opts.status);
  const q = params.toString();
  return useQuery<CashSessionListItem[]>({
    queryKey: [...KEYS.sessions, opts?.accountId, opts?.status],
    queryFn: () => apiFetch(`/treasury/sessions${q ? `?${q}` : ""}`),
  });
}

export function useSession(sessionId: number) {
  return useQuery<CashSession>({
    queryKey: KEYS.session(sessionId),
    queryFn: () => apiFetch(`/treasury/sessions/${sessionId}`),
    enabled: sessionId > 0,
  });
}

export function useActiveSession(accountId?: number) {
  const params = accountId ? `?account_id=${accountId}` : "";
  return useQuery<CashSession | null>({
    queryKey: KEYS.activeSession(accountId),
    queryFn: async () => {
      try {
        const result = await apiFetch<CashSession>(
          `/treasury/sessions/active/current${params}`
        );
        return result ?? null; // apiFetch returns undefined for 204
      } catch (err: any) {
        if (err?.status === 204) return null;
        throw err;
      }
    },
  });
}

export function useOpenSession() {
  const qc = useQueryClient();
  return useMutation<CashSession, Error, OpenSessionIn>({
    mutationFn: (data) =>
      apiFetch("/treasury/sessions/open", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.sessions });
      qc.invalidateQueries({ queryKey: KEYS.overview });
      qc.invalidateQueries({ queryKey: ["treasury", "sessions", "active"] });
    },
  });
}

export function useCloseSession() {
  const qc = useQueryClient();
  return useMutation<
    CashSession,
    Error,
    { sessionId: number; data: CloseSessionIn }
  >({
    mutationFn: ({ sessionId, data }) =>
      apiFetch(`/treasury/sessions/${sessionId}/close`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.sessions });
      qc.invalidateQueries({ queryKey: KEYS.overview });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks: Cash Movements
// ---------------------------------------------------------------------------
export function useMovements(sessionId: number) {
  return useQuery<CashMovement[]>({
    queryKey: KEYS.movements(sessionId),
    queryFn: () => apiFetch(`/treasury/sessions/${sessionId}/movements`),
    enabled: sessionId > 0,
  });
}

export function useCreateMovement() {
  const qc = useQueryClient();
  return useMutation<
    CashMovement,
    Error,
    { sessionId: number; data: CashMovementIn }
  >({
    mutationFn: ({ sessionId, data }) =>
      apiFetch(`/treasury/sessions/${sessionId}/movements`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: KEYS.session(vars.sessionId) });
      qc.invalidateQueries({ queryKey: KEYS.movements(vars.sessionId) });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks: Fund Transfers
// ---------------------------------------------------------------------------
export function useTransfers() {
  return useQuery<FundTransfer[]>({
    queryKey: KEYS.transfers,
    queryFn: () => apiFetch("/treasury/transfers"),
  });
}

export function useCreateTransfer() {
  const qc = useQueryClient();
  return useMutation<FundTransfer, Error, FundTransferIn>({
    mutationFn: (data) =>
      apiFetch("/treasury/transfers", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.transfers });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks: Expense Categories
// ---------------------------------------------------------------------------
export function useExpenseCategories() {
  return useQuery<ExpenseCategory[]>({
    queryKey: KEYS.expenseCategories,
    queryFn: () => apiFetch("/treasury/expense-categories"),
  });
}

export function useCreateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation<ExpenseCategory, Error, ExpenseCategoryIn>({
    mutationFn: (data) =>
      apiFetch("/treasury/expense-categories", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenseCategories });
    },
  });
}

export function useUpdateExpenseCategory() {
  const qc = useQueryClient();
  return useMutation<
    ExpenseCategory,
    Error,
    { id: number; data: ExpenseCategoryIn }
  >({
    mutationFn: ({ id, data }) =>
      apiFetch(`/treasury/expense-categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenseCategories });
    },
  });
}

export function useDeleteExpenseCategory() {
  const qc = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: (id) =>
      apiFetch(`/treasury/expense-categories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenseCategories });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks: Expenses
// ---------------------------------------------------------------------------
export function useExpenses(opts?: {
  categoryId?: number;
  sourceId?: number;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}) {
  const params = new URLSearchParams();
  if (opts?.categoryId) params.set("category_id", String(opts.categoryId));
  if (opts?.sourceId) params.set("source_id", String(opts.sourceId));
  if (opts?.dateFrom) params.set("date_from", opts.dateFrom);
  if (opts?.dateTo) params.set("date_to", opts.dateTo);
  if (opts?.search) params.set("search", opts.search);
  const q = params.toString();
  return useQuery<Expense[]>({
    queryKey: [
      ...KEYS.expenses,
      opts?.categoryId,
      opts?.sourceId,
      opts?.dateFrom,
      opts?.dateTo,
      opts?.search,
    ],
    queryFn: () => apiFetch(`/treasury/expenses${q ? `?${q}` : ""}`),
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation<Expense, Error, ExpenseIn>({
    mutationFn: (data) =>
      apiFetch("/treasury/expenses", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenses });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation<Expense, Error, { id: number; data: ExpenseUpdateIn }>({
    mutationFn: ({ id, data }) =>
      apiFetch(`/treasury/expenses/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenses });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: (id) =>
      apiFetch(`/treasury/expenses/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.expenses });
      qc.invalidateQueries({ queryKey: KEYS.accounts });
      qc.invalidateQueries({ queryKey: KEYS.overview });
    },
  });
}
