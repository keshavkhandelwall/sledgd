/** What this phone remembers of today's over */
import { RUNS, TODAY_BALLS, indiaDay } from "../shared/game";

/** One ball as this phone remembers it */
export type Ball = { startedAt: number; tries: number; answer: { name: string; tier: number } | null; over: boolean };

const KEY = (day: string) => `mixup_today_${day}`;
export function load(day: string): Ball[] {
  try { return JSON.parse(localStorage.getItem(KEY(day)) ?? "[]") as Ball[]; } catch { return []; }
}
export function keep(day: string, balls: Ball[]) {
  try {
    localStorage.setItem(KEY(day), JSON.stringify(balls));
    // Only today's is needed
    for (const k of Object.keys(localStorage)) if (k.startsWith("mixup_today_") && k !== KEY(day)) localStorage.removeItem(k);
  } catch { /* storage blocked: the over still works, it just won't survive a reload */ }
}
/** What this phone scored today, for the home page; null if not played */
export function todaysScore(): { runs: number; done: boolean } | null {
  try {
    const k = Object.keys(localStorage).find(x => x.startsWith("mixup_today_"));
    if (!k) return null;
    const balls = JSON.parse(localStorage.getItem(k) ?? "[]") as Ball[];
    if (!balls.length || k !== KEY(indiaDay())) return null;
    return { runs: total(balls), done: balls.length >= TODAY_BALLS && balls.every(b => b.over) };
  } catch { return null; }
}
export const runsOf = (b: Ball) => (b.answer ? RUNS[b.answer.tier] : 0);
export const total = (balls: Ball[]) => balls.reduce((n, b) => n + runsOf(b), 0);
