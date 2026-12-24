import { dayNumber } from "./scenarios.ts";

/** Long Shot on this device: today's results and the daily streak. The server keeps the scores that count. */
const KEY = "sledgd_longshot";
export const SHOTS = 6;
/** text: the prompt, so results saved before a change of prompts are dropped */
export interface Shot { q: number; text: string; name: string | null; metres: number }
export interface LongShotSave { day: number; shots: Shot[]; lastDone: number; streak: number; best: number }

export function loadLongShot(): LongShotSave {
  const blank = { day: 0, shots: [], lastDone: 0, streak: 0, best: 0 };
  try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return blank; }
}
export const totalOf = (shots: Shot[]) => shots.reduce((n, s) => n + s.metres, 0);
/** Days in a row. Yesterday's streak still stands until today is over. */
export const longShotStreak = (s: LongShotSave, today = dayNumber()) => (s.lastDone >= today - 1 ? s.streak : 0);

/** Save today's shots; the sixth completes the over and extends the streak. */
export function saveShots(day: number, shots: Shot[]): LongShotSave {
  const s = loadLongShot();
  if (shots.length >= SHOTS && s.lastDone !== day) {
    s.streak = longShotStreak(s, day) + 1;
    s.lastDone = day;
    s.best = Math.max(s.best, totalOf(shots));
  }
  s.day = day;
  s.shots = shots;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked: nothing is kept */ }
  return s;
}

/** A guest's random id, so one browser gets one result a day */
export function guestId() {
  let id = localStorage.getItem("sledgd_voter_id");
  if (!id) {
    id = `anon_${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2).padEnd(8, "0")}`;
    localStorage.setItem("sledgd_voter_id", id);
  }
  return id;
}

/** Names to offer while typing: some word starts with what was typed, best known first */
export function suggest(names: string[], typed: string, tried: string[] = []) {
  const t = typed.trim().toLowerCase();
  if (t.length < 3) return [];
  return names.filter(n => {
    const name = n.toLowerCase();
    return (name.startsWith(t) || name.split(" ").some(w => w.startsWith(t)) || name.includes(` ${t}`)) && !tried.includes(n);
  }).slice(0, 4);
}

/** The result to paste into a chat. It gives no answers away. */
export function shareText(number: number, shots: Shot[], link: string) {
  const line = [...shots].sort((a, b) => a.q - b.q).map(s => (s.metres ? `${s.metres}m` : "dot")).join(" | ");
  return `Long Shot #${number}: ${totalOf(shots)}m in one over\n${line}\n${link}`;
}

// ── Beat Your Friend ──
export interface BoardPlayer { name: string; host: boolean; you: boolean; total: number; shots?: { name: string | null; metres: number }[] }
export interface Board { code: string; day: number; number: number; finished: boolean; joined: boolean; playable: boolean; players: BoardPlayer[] }

const read = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };
/** The name friends see: the last one used here, else the account's */
export const boardName = () => (read("sledgd_board_name") || read("sledgd_username")).slice(0, 20);
export const saveBoardName = (name: string) => write("sledgd_board_name", name.trim());

/** The last challenge played or sent from here, so its board can be found again for a few days */
export const rememberChallenge = (code: string, day: number) => write("sledgd_challenge", `${day}:${code}`);
export function recentChallenge(today: number) {
  const [day, code] = read("sledgd_challenge").split(":");
  return code && Number(day) < today && Number(day) >= today - 3 ? code : null;
}

export const challengeText = (total: number, link: string) => `I hit ${total}m in one over of Long Shot. Can you hit further?\n${link}`;

/** Who won, from this player's side: against the challenger, or for the challenger against the best friend so far */
export function boardHeadline(players: BoardPlayer[]) {
  const you = players.find(p => p.you), rival = you?.host ? players.find(p => !p.you) : players.find(p => p.host);
  if (!you) return "";
  if (!rival) return "Nobody has taken you on yet";
  const gap = you.total - rival.total;
  return gap === 0 ? `Level with ${rival.name}` : gap > 0 ? `You beat ${rival.name} by ${gap}m` : `${rival.name} beat you by ${-gap}m`;
}
