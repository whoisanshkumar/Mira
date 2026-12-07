/**
 * Mira mobile API client.
 * Set EXPO_PUBLIC_API_URL to your machine's LAN IP when testing on a device,
 * e.g. EXPO_PUBLIC_API_URL=http://192.168.1.7:8000 npx expo start
 */
import { Platform } from "react-native";

const HOST = Platform.OS === "android" ? "10.0.2.2" : "localhost";
export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${HOST}:8000`;

const EMAIL = "demo@mira.app";
const PASSWORD = "mira1234";

let token: string | null = null;
let cachedUser: any = null;

async function login() {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error("demo login failed");
  const data = await res.json();
  token = data.access_token;
  cachedUser = data.user;
  return data;
}

async function request<T>(path: string, options: { method?: string; body?: any } = {}, retry = true): Promise<T> {
  if (!token) await login();
  const res = await fetch(`${API_URL}/api${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 401 && retry) {
    await login();
    return request<T>(path, options, false);
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null as T;
  return res.json();
}

export const api = {
  get: <T = any>(p: string) => request<T>(p),
  post: <T = any>(p: string, body: any) => request<T>(p, { method: "POST", body }),
  patch: <T = any>(p: string, body: any) => request<T>(p, { method: "PATCH", body }),
  del: <T = any>(p: string) => request<T>(p, { method: "DELETE" }),
  me: () => (cachedUser ? Promise.resolve(cachedUser) : request("/auth/me")),
};
