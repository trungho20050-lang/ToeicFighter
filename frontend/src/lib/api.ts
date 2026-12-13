import { useAuthStore } from "@/stores/authStore";
import type { AuthResult } from "@/types/toeic";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return API_BASE + (url.startsWith("/") ? url : "/" + url);
}

let refreshing: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const { refreshToken, setTokens, logout } = useAuthStore.getState();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) { logout(); return false; }
    const data = (await res.json()) as AuthResult;
    setTokens(data.accessToken, data.refreshToken);
    useAuthStore.getState().setUser(data.user);
    return true;
  } catch {
    return false;
  }
}

function refreshOnce() {
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

async function raw(path: string, method: string, body?: unknown, retry = true): Promise<Response> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Không thể kết nối máy chủ");
  }
  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    if (await refreshOnce()) return raw(path, method, body, false);
    if (typeof window !== "undefined" && !useAuthStore.getState().accessToken) {
      if (!/^\/(login|register)?$/.test(window.location.pathname)) window.location.href = "/login";
    }
  }
  return res;
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await raw(path, method, body);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (!res.ok) {
    const d = data as { error?: string; message?: string; errors?: string[]; title?: string } | null;
    const msg = d && typeof d === "object"
      ? d.message || d.error || (d.errors && d.errors.join("; ")) || d.title || `Lỗi ${res.status}`
      : `Lỗi ${res.status}`;
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>(p, "GET"),
  post: <T>(p: string, b?: unknown) => request<T>(p, "POST", b ?? {}),
  put: <T>(p: string, b?: unknown) => request<T>(p, "PUT", b ?? {}),
  patch: <T>(p: string, b?: unknown) => request<T>(p, "PATCH", b ?? {}),
  del: <T>(p: string) => request<T>(p, "DELETE"),
};

export async function loginWith(path: "/auth/login" | "/auth/register" | "/auth/google", body: unknown) {
  const r = await api.post<AuthResult>(path, body);
  useAuthStore.getState().setSession(r.accessToken, r.refreshToken, r.user);
  return r;
}

export async function logoutSession() {
  const { refreshToken, logout } = useAuthStore.getState();
  try {
    await api.post<void>("/auth/logout", { refreshToken });
  } catch {
    /* ignore network error on logout; still clear local session */
  } finally {
    logout();
  }
}
