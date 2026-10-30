import { useEffect, useState } from "react";
import { authFetch } from "../services/auth";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

// The push service wants the server's public key as raw bytes
function keyToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

/** "Remind me" for an upcoming match: a push notification shortly before it starts. */
export default function RemindMe({ matchId }: { matchId: string }) {
  const storageKey = `sledgd_reminder_${matchId}`;
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "working" | "on" | "blocked" | "error">(
    () => (localStorage.getItem(storageKey) ? "on" : "idle")
  );

  useEffect(() => {
    if (!supported) return;
    fetch(`${API}/api/push/public-key`).then(r => r.ok ? r.json() : null).then(d => setPublicKey(d?.key ?? null)).catch(() => {});
  }, [supported]);

  // Hidden where push can't work (old browsers, or the server has no keys configured)
  if (!supported || !publicKey) return null;

  async function enable() {
    setState("working");
    try {
      if (await Notification.requestPermission() !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.getSubscription()
        ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey!) });
      const res = await authFetch("/api/push/subscribe", { method: "POST", body: JSON.stringify({ matchId, subscription }) });
      if (!res.ok) throw new Error();
      localStorage.setItem(storageKey, "1");
      setState("on");
    } catch {
      setState("error");
    }
  }

  const label = {
    idle: "🔔 Remind me when it starts",
    working: "Setting up…",
    on: "✓ We'll remind you before it starts",
    blocked: "Notifications are blocked in your browser settings",
    error: "Couldn't set the reminder. Try again",
  }[state];

  return (
    <button onClick={state === "idle" || state === "error" ? enable : undefined} disabled={state === "working" || state === "on"} style={{
      padding: "10px 18px", borderRadius: 100, fontSize: 12, fontWeight: 800, cursor: state === "idle" || state === "error" ? "pointer" : "default",
      background: state === "on" ? "var(--live-dim, rgba(182,255,59,0.14))" : "var(--accent)",
      color: state === "on" ? "var(--live, #b6ff3b)" : "var(--on-accent)",
      border: state === "on" ? "1px solid var(--live, #b6ff3b)" : "none",
    }}>{label}</button>
  );
}
