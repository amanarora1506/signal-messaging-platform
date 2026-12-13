import { getToken } from "./auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = "Request failed";
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      detail = res.statusText || detail;
    }
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  register: (body: object) => request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  verifyOtp: (body: object) => request<{ access_token: string }>("/auth/verify-otp", { method: "POST", body: JSON.stringify(body) }),
  login: (body: object) => request<{ access_token: string }>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/auth/logout", { method: "POST" }),
  me: () => request("/auth/me"),
  updateMe: (body: object) => request("/auth/me", { method: "PATCH", body: JSON.stringify(body) }),
  searchUsers: (q: string) => request(`/users/search?q=${encodeURIComponent(q)}`),
  contacts: () => request("/contacts"),
  addContact: (body: object) => request("/contacts", { method: "POST", body: JSON.stringify(body) }),
  deleteContact: (id: number) => request(`/contacts/${id}`, { method: "DELETE" }),
  conversations: () => request("/conversations"),
  conversation: (id: number) => request(`/conversations/${id}`),
  createDirect: (body: object) => request("/conversations/direct", { method: "POST", body: JSON.stringify(body) }),
  messages: (id: number) => request(`/conversations/${id}/messages?limit=80`),
  markRead: (id: number) => request(`/conversations/${id}/read`, { method: "POST" }),
  createGroup: (body: object) => request("/groups", { method: "POST", body: JSON.stringify(body) }),
  updateGroup: (id: number, body: object) => request(`/groups/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  addGroupMember: (id: number, user_id: number) =>
    request(`/groups/${id}/members`, { method: "POST", body: JSON.stringify({ user_id }) }),
  removeGroupMember: (id: number, user_id: number) =>
    request(`/groups/${id}/members/${user_id}`, { method: "DELETE" }),
};
