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
    credentials: API_BASE ? "include" : "same-origin",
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

// Some embedded preview gateways strip both authentication headers and cookies.
// After a rejected retry, send the same signed token in a POST body to an
// explicitly enabled, allowlisted same-origin relay. Never put tokens in URLs.
async function previewRelay(path, method, body, signal) {
  if (API_BASE) throw new Error("Authentication failed");
  return fetch("/api/_preview-relay", {
    method: "POST", credentials: "same-origin", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, method, body: body ? JSON.parse(body) : null, token }),
  });
}

async function request(path, options = {}, retry = true) {
  if (!token) await login();
  let res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    credentials: API_BASE ? "include" : "same-origin",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Mira-Token": token,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401 && retry) {
    await login();
    return request(path, options, false);
  }
  if (res.status === 401 && !retry && !API_BASE) {
    res = await previewRelay(path, options.method || "GET", options.body, options.signal);
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// SSE over POST allows the same authenticated request body as /chat.
async function streamChat(message, { signal, onEvent, shareCycleHistory = false }) {
  if (!token) await login();
  const send = () => fetch(`${API_BASE}/api/chat/stream`, {
    method: "POST", signal,
    credentials: API_BASE ? "include" : "same-origin",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-Mira-Token": token },
    body: JSON.stringify({ message, share_cycle_history: shareCycleHistory }),
  });
  let res = await send();
  if (res.status === 401) {
    await login();
    res = await send();
    if (res.status === 401 && !API_BASE) {
      res = await previewRelay("/chat/stream", "POST", JSON.stringify({ message, share_cycle_history: shareCycleHistory }), signal);
    }
  }
  // Disabled or older servers have not saved the message yet.
  if (res.status === 404 || res.status === 405) {
    const result = await request("/chat", { method: "POST", body: JSON.stringify({ message, share_cycle_history: shareCycleHistory }), signal });
    onEvent("done", result);
    return;
  }
  if (!res.ok || !res.body) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let complete = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      // Normalise CRLF even if split across reads.
      buffer = buffer.replace(/\r\n/g, "\n");
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const lines = frame.split("\n");
        const eventName = lines.find((line) => line.startsWith("event:"))?.slice(6).trim();
        const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
        if (!eventName || !data) continue;
        const parsed = JSON.parse(data);
        if (eventName === "error") throw new Error(parsed.message || "Mira couldn't finish her reply.");
        if (eventName === "done") complete = true;
        onEvent(eventName, parsed);
      }
      if (done) break;
    }
    if (!complete) throw new Error("Connection ended before Mira finished. Please try again.");
  } finally {
    reader.releaseLock();
  }
}

export const api = {
  streamChat,
  get: (p) => request(p),
  post: (p, body) => request(p, { method: "POST", body: JSON.stringify(body) }),
  patch: (p, body) => request(p, { method: "PATCH", body: JSON.stringify(body) }),
  del: (p) => request(p, { method: "DELETE" }),
  me: () => (cachedUser ? Promise.resolve(cachedUser) : request("/auth/me")),
};
