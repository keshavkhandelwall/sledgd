// Login session: the token the backend issued at login / signup, kept in this browser.
// Every request that acts as the user goes through authFetch so the token is attached.

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "sledgd_token";

export interface SessionUser { id: string; username: string }

export function saveSession(token: string, user: SessionUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem("sledgd_username", user.username);
  localStorage.setItem("sledgd_userId", user.id);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("sledgd_userId");
  localStorage.removeItem("sledgd_username");
}

/** Signup checks done before asking for a username; the backend enforces the same rules. "" = fine. */
export function credentialsError(identifier: string, password: string) {
  const id = identifier.trim();
  if (!id || !password.trim()) return "Please fill all fields";
  const isPhone = /^\+?\d{8,15}$/.test(id.replace(/[\s().-]/g, ""));
  if (!isPhone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) return "Enter a valid email or phone number";
  if (password.length < 6) return "Password must be at least 6 characters";
  if (new TextEncoder().encode(password).length > 72) return "Password can be at most 72 characters";
  return "";
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const isLoggedIn = () => !!getToken();

/** fetch() against the API with the session token; a 401 means the session expired, so it is cleared. */
export async function authFetch(path: string, init: RequestInit = {}) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 401 && token) clearSession();
  return res;
}
