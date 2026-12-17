import { createRequestId } from "./requestId";
export type Role = "HQ_ADMIN" | "STORE_MANAGER" | "ENGINEER";
export type Store = {
  id: string;
  code: string;
  name: string;
  region: string;
  address: string;
  status: "ACTIVE" | "DISABLED";
  version: number;
};
export type Member = {
  id: string;
  email: string;
  displayName: string;
  contactPhone: string;
  role: Role;
  status: string;
  version: number;
  stores: Store[];
};
export type Session = {
  id: string;
  displayName: string;
  email: string;
  contactPhone: string;
  role: Role;
  memberVersion: number;
  allowedStores: Store[];
  repairProfileComplete: boolean;
  permissions: string[];
};
export type Page<T> = { items: T[]; page: number; size: number; total: number };
type Tokens = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
};
export type LoginResult = {
  user: { id: string; email: string; displayName: string };
  token: Tokens;
};
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");
let currentTokens: Tokens | null = null;
let authRevision = 0;
let loggingOut = false;
// One-time removal of the former persistent token format; never read or migrate its credentials.
try { localStorage.removeItem("repair_auth_tokens"); } catch { /* Storage may be disabled. */ }
export const roleNames: Record<Role, string> = {
  HQ_ADMIN: "总部管理员", STORE_MANAGER: "门店管理员", ENGINEER: "维修工程师",
};
export function tokens(): Tokens | null { return currentTokens; }
export function saveTokens(value: Tokens | null) {
  authRevision++;
  currentTokens = value ? {
    accessToken: value.accessToken,
    accessTokenExpiresAt: value.accessTokenExpiresAt,
    refreshTokenExpiresAt: value.refreshTokenExpiresAt,
  } : null;
}
const authChannel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("repair-auth-state");
function expired() {
  saveTokens(null);
  window.dispatchEvent(new Event("repair-auth-expired"));
}
authChannel?.addEventListener("message", event => { if (event.data === "signed-out") expired(); });
export function clearSession() { expired(); authChannel?.postMessage("signed-out"); }
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public requestId?: string) { super(message); }
}
const pendingKeys = new Map<string, string>();
let refreshing: Promise<void> | null = null;
async function authLock<T>(work: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request("repair-auth-cookie", work);
  return work();
}
function refreshTokens(): Promise<void> {
  if (loggingOut) return Promise.reject(new ApiError(401, "SESSION_REVOKED", "正在退出登录"));
  if (!refreshing) {
    const revision = authRevision;
    const promise = authLock(async () => {
      if (revision !== authRevision || loggingOut) throw new ApiError(401, "SESSION_REVOKED", "会话已更新");
      const result = await api<Tokens>("/auth/token/refresh", { method: "POST", anonymous: true });
      if (revision !== authRevision || loggingOut) throw new ApiError(401, "SESSION_REVOKED", "会话已更新");
      saveTokens(result);
    }).catch(error => {
      if (revision === authRevision) expired();
      throw error;
    }).finally(() => { if (refreshing === promise) refreshing = null; });
    refreshing = promise;
  }
  return refreshing;
}
export async function restoreTokens(): Promise<boolean> {
  if (tokens()) return true;
  try { await refreshTokens(); return true; }
  catch (error) {
    if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
    throw error;
  }
}
export async function logoutSession(): Promise<void> {
  loggingOut = true;
  authRevision++;
  try {
    await authLock(() => api<void>("/auth/logout", { method: "POST", anonymous: true }));
    clearSession();
  } finally { loggingOut = false; }
}
export async function api<T>(path: string, options: {
  method?: string; body?: unknown; anonymous?: boolean; invitation?: string;
  retry?: boolean; idempotencyKey?: string; responseType?: "blob";
} = {}): Promise<T> {
  const method = options.method || "GET";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const multipart = options.body instanceof FormData;
  if (multipart) delete headers["Content-Type"];
  if ((!options.anonymous || path === "/auth/logout") && tokens()) headers.Authorization = "Bearer " + tokens()!.accessToken;
  if (options.invitation) headers["X-Repair-Invitation"] = options.invitation;
  if (method !== "GET" && (path.startsWith("/auth/") || path === "/repair/invitations/accept")) headers["X-Repair-CSRF"] = "1";
  const signature = method + path + (options.idempotencyKey || JSON.stringify(options.body));
  if (path.startsWith("/repair/") && !path.startsWith("/repair/invitations/accept") && !path.startsWith("/repair/invitations/preview") && method !== "GET") {
    if (!pendingKeys.has(signature)) pendingKeys.set(signature, options.idempotencyKey || createRequestId());
    headers["Idempotency-Key"] = pendingKeys.get(signature)!;
  }
  let response: Response;
  try {
    response = await fetch(apiBaseUrl + path, {
      method, headers, credentials: "include",
      body: options.body === undefined ? undefined : multipart ? (options.body as FormData) : JSON.stringify(options.body),
    });
  } catch { throw new Error("网络连接失败，请检查连接后重试；已填写的内容会保留。"); }
  if (response.status === 401 && !options.anonymous && !options.retry && tokens()) {
    await refreshTokens();
    return api<T>(path, { ...options, retry: true });
  }
  if (response.ok && options.responseType === "blob") return (await response.blob()) as T;
  let data;
  try { data = response.status === 204 ? null : await response.json(); }
  catch { throw new ApiError(response.status, "INVALID_RESPONSE", "服务响应异常，请稍后重试。"); }
  if (!response.ok) throw new ApiError(response.status, data?.code || "REQUEST_FAILED", data?.message || "请求失败，请重试", data?.requestId);
  pendingKeys.delete(signature);
  return data as T;
}
export function errorText(error: unknown) { return error instanceof Error ? error.message : "操作失败，请重试"; }
