// API client — auto-logs-in the demo account, attaches bearer token.

// When the web demo and the API deploy to separate origins (e.g. Vercel:
// VITE_API_URL=https://mira-api.vercel.app), calls go there; otherwise they
// stay same-origin relative and hit the Vite dev proxy in local dev.
const API_BASE = (import.meta?.env?.VITE_API_URL || "").replace(/\/+$/, "");

// localStorage throws SecurityError in sandboxed preview iframes (opaque origin).
// Never let storage kill the app: fall back to in-memory.
const memory = {};
const store = {
  get(k) {
    try { return window.localStorage.getItem(k); } catch { return k in memory ? memory[k] : null; }
  },
  set(k, v) {
    memory[k] = v;
    try { window.localStorage.setItem(k, v); } catch { /* sandboxed — memory only */ }
  },
};

const EMAIL = "demo@mira.app";
const PASSWORD = "mira1234";

let token = store.get("mira_token") || null;
let cachedUser = null;
try { cachedUser = JSON.parse(store.get("mira_user") || "null"); } catch { cachedUser = null; }

async function login() {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error("demo login failed");
  const data = await res.json();
  token = data.access_token;
  cachedUser = data.user;
  store.set("mira_token", token);
  store.set("mira_user", JSON.stringify(data.user));
  return data;
}

async function request(path, options = {}) {
  if (!token) await login();
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    await login();
    return request(path, options);
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: "POST", body: JSON.stringify(body) }),
  patch: (p, body) => request(p, { method: "PATCH", body: JSON.stringify(body) }),
  del: (p) => request(p, { method: "DELETE" }),
  me: () => (cachedUser ? Promise.resolve(cachedUser) : request("/auth/me")),
};
