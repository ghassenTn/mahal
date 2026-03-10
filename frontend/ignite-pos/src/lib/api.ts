/**
 * API client with JWT token management.
 *
 * - Stores access + refresh tokens in localStorage.
 * - Auto-attaches Bearer token to every request.
 * - Auto-refreshes expired access tokens transparently.
 */

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

/** Base origin for media / static files served by Django. */
export const MEDIA_BASE = import.meta.env.VITE_MEDIA_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Token storage
// ---------------------------------------------------------------------------
const TOKEN_KEY = "dukkan_access";
const REFRESH_KEY = "dukkan_refresh";

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

// ---------------------------------------------------------------------------
// Core fetch wrapper
// ---------------------------------------------------------------------------
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });

    if (!res.ok) {
      clearTokens();
      return null;
    }

    const data = await res.json();
    localStorage.setItem(TOKEN_KEY, data.access);
    return data.access;
  } catch {
    clearTokens();
    return null;
  }
}

export interface ApiError {
  status: number;
  detail: string;
  code?: string; // e.g. "subscription_required"
}

function extractDetail(body: Record<string, unknown>, status: number): string {
  const raw = body.detail ?? body.message ??
    (typeof body === "string" ? body : `Request failed (${status})`);
  return Array.isArray(raw) ? raw.join(", ") : String(raw);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  // Attach access token
  const token = getAccessToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  // If 401 and we have a refresh token, try to refresh
  if (res.status === 401 && getRefreshToken()) {
    if (!isRefreshing) {
      isRefreshing = true;
      refreshPromise = refreshAccessToken();
    }

    const newToken = await refreshPromise;
    isRefreshing = false;
    refreshPromise = null;

    if (newToken) {
      headers["Authorization"] = `Bearer ${newToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw {
      status: res.status,
      detail: extractDetail(body, res.status),
      code: body.code,
    } as ApiError;
  }

  // 204 No Content — nothing to parse
  if (res.status === 204) {
    return undefined as unknown as T;
  }

  return res.json() as Promise<T>;
}

/**
 * Upload a file via multipart/form-data (no JSON Content-Type).
 */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  method: "POST" | "PUT" | "PATCH" = "POST",
): Promise<T> {
  const headers: Record<string, string> = {};

  const token = getAccessToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: formData,
  });

  // If 401 and we have a refresh token, try to refresh
  if (res.status === 401 && getRefreshToken()) {
    if (!isRefreshing) {
      isRefreshing = true;
      refreshPromise = refreshAccessToken();
    }

    const newToken = await refreshPromise;
    isRefreshing = false;
    refreshPromise = null;

    if (newToken) {
      headers["Authorization"] = `Bearer ${newToken}`;
      res = await fetch(`${API_BASE}${path}`, { method, headers, body: formData });
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw { status: res.status, detail: extractDetail(body, res.status) } as ApiError;
  }

  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Auth-specific API calls
// ---------------------------------------------------------------------------
export interface TokenPair {
  access: string;
  refresh: string;
}

export interface UserInfo {
  id: number;
  username: string;
  role: string;
  shop_id: number | null;
  shop_name: string | null;
  shop_code: string | null;
  subscription_status: string | null; // "trial" | "active" | "expired" | "frozen"
  trial_days_remaining: number;
  can_create_data: boolean;
}

export async function apiLogin(
  shopCode: string,
  username: string,
  password: string,
): Promise<TokenPair> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ shop_code: shopCode, username, password }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw { status: res.status, detail: body.detail ?? "Identifiants invalides." } as ApiError;
  }

  return res.json();
}

export interface RegisterResult extends TokenPair {
  shop_code: string;
}

export async function apiRegister(
  username: string,
  password: string,
  shop_name: string,
): Promise<RegisterResult> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, shop_name }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw { status: res.status, detail: body.detail ?? "Registration failed." } as ApiError;
  }

  return res.json();
}

export async function apiMe(): Promise<UserInfo> {
  return apiFetch<UserInfo>("/auth/me");
}

// ---------------------------------------------------------------------------
// Shop management API calls
// ---------------------------------------------------------------------------
export interface ShopInfo {
  id: number;
  name: string;
  slug: string;
  code: string;
  role: string;
}

export interface ShopSwitchResult {
  access: string;
  refresh: string;
  shop: ShopInfo;
}

/** List all shops the current user is a member of. */
export async function apiListShops(): Promise<ShopInfo[]> {
  return apiFetch<ShopInfo[]>("/auth/shops");
}

/** Create a new shop and switch to it. Returns new tokens. */
export async function apiCreateShop(name: string): Promise<ShopSwitchResult> {
  return apiFetch<ShopSwitchResult>("/auth/shops", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

/** Switch the user's active shop. Returns new tokens. */
export async function apiSwitchShop(shopId: number): Promise<ShopSwitchResult> {
  return apiFetch<ShopSwitchResult>(`/auth/shops/${shopId}/switch`, {
    method: "POST",
  });
}

// ---------------------------------------------------------------------------
// User management API calls
// ---------------------------------------------------------------------------
export interface ShopMember {
  id: number;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  date_joined: string;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  email?: string;
  role?: string;
}

export interface UpdateUserPayload {
  email?: string;
  role?: string;
  is_active?: boolean;
}

/** List all users in the caller's active shop. */
export async function apiListUsers(search = ""): Promise<ShopMember[]> {
  const q = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiFetch<ShopMember[]>(`/auth/users${q}`);
}

/** Create a new user in the caller's shop. */
export async function apiCreateUser(data: CreateUserPayload): Promise<ShopMember> {
  return apiFetch<ShopMember>("/auth/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/** Update a user's role, email, or active status. */
export async function apiUpdateUser(userId: number, data: UpdateUserPayload): Promise<ShopMember> {
  return apiFetch<ShopMember>(`/auth/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

/** Delete a user from the shop. */
export async function apiDeleteUser(userId: number): Promise<void> {
  return apiFetch<void>(`/auth/users/${userId}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Subscription API calls
// ---------------------------------------------------------------------------
export interface SubscriptionInfo {
  subscription_status: string;
  trial_days_remaining: number;
  trial_end: string | null;
  trial_start: string | null;
  can_create_data: boolean;
  frozen_at: string | null;
}

/** Get subscription info for the current shop. */
export async function apiGetSubscription(): Promise<SubscriptionInfo> {
  return apiFetch<SubscriptionInfo>("/auth/subscription");
}

/** Activate subscription (admin-triggered after payment). */
export async function apiActivateSubscription(): Promise<SubscriptionInfo> {
  return apiFetch<SubscriptionInfo>("/auth/subscription/activate", {
    method: "POST",
  });
}
