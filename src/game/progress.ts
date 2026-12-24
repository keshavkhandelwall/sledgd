import { dayNumber } from "./scenarios.ts";

/** Best stars per scenario and the daily streak, kept on this device. */
const KEY = "sledgd_scenarios";
export interface Progress { stars: Record<string, number>; lastDay: number; streak: number }

export function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { stars: p.stars ?? {}, lastDay: p.lastDay ?? 0, streak: p.streak ?? 0 };
  } catch { return { stars: {}, lastDay: 0, streak: 0 }; }
}

/** Days in a row. Yesterday's streak still stands until today is over. */
export const currentStreak = (p: Progress, today = dayNumber()) => (p.lastDay >= today - 1 ? p.streak : 0);

/** Finishing the scenario of the day counts for the streak, win or lose. */
export function recordResult(id: string, stars: number, daily: boolean): Progress {
  const p = loadProgress(), today = dayNumber();
  p.stars[id] = Math.max(p.stars[id] ?? 0, stars);
  if (daily && p.lastDay !== today) { p.streak = currentStreak(p, today) + 1; p.lastDay = today; }
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked: progress just isn't kept */ }
  return p;
}
