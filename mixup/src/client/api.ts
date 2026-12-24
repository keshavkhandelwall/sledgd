/** Talking to the server, and what this device remembers */

export async function call<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  let data: { success?: boolean; error?: string };
  try { data = await res.json(); } catch { throw new Error("Couldn't reach Mix-Up. Check your connection and try again."); }
  if (!data.success) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}

const read = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

/** Who this device is: no account needed */
export function visitor() {
  let id = read("mixup_visitor");
  if (!/^[a-z0-9-]{16,40}$/.test(id)) {
    id = crypto.randomUUID();
    write("mixup_visitor", id);
  }
  return id;
}
export const savedName = () => read("mixup_name").slice(0, 20);
export const saveName = (name: string) => write("mixup_name", name.trim());

let names: Promise<string[]> | null = null;
/** The public list of player names, for suggestions while typing */
export function playerNames() {
  names ??= fetch("/names.json").then(r => r.json()).catch(() => { names = null; return []; });
  return names;
}
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function suggest(list: string[], typed: string, limit = 4) {
  const t = fold(typed.trim());
  if (t.length < 2) return [];
  const out: string[] = [];
  for (const name of list) {
    const n = fold(name);
    if (n.startsWith(t) || n.includes(` ${t}`)) out.push(name);
    if (out.length >= limit) break;
  }
  return out;
}

/** Send to the phone's share sheet, or copy. Resolves to what to tell the player. */
export async function share(text: string) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return ""; }
    await navigator.clipboard.writeText(text);
    return "Copied. Paste it in a chat.";
  } catch (err) {
    return err instanceof DOMException && err.name === "AbortError" ? "" : "Couldn't copy from this browser.";
  }
}
