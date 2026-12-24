/**
 * Mix-Up: name as many answers as you can before time runs out. Everyday answers score a single,
 * deep cuts score up to six. In a room, if two of you give the same answer it's a mix-up: both run out, no runs.
 * Pure rules shared by the server, the screens and the tests.
 */

export const RUNS = [1, 2, 3, 4, 6] as const;
export const TIER_NAMES = ["Single", "Two", "Three", "Four", "Six"] as const;
export const MAX_ANSWERS = 60;           // per player per round
export const MAX_GUESS = 60;             // characters
export const ROOM_MAX_PLAYERS = 20;

export const PACKS = {
  all: "Everything",
  stars: "Star players",
  ipl: "IPL and WPL",
  nations: "Country against country",
  cups: "World Cups and tournaments",
  grounds: "Famous grounds",
  leagues: "Leagues round the world",
  women: "Women's cricket",
  words: "Cricket words and things",
  fun: "Fun facts and odd moments",
  teams: "Countries and trophies",
} as const;
export type Pack = keyof typeof PACKS;

export interface Graded { key: string; name: string; tier: number }
export interface Scored extends Graded { runs: number; mixup: string[] }

/**
 * One round: any answer given by two or more players is a mix-up, and nobody scores it.
 * names: who each visitor is, for saying who you collided with.
 */
export function scoreRound(answers: Record<string, Graded[]>, names: Record<string, string>): Record<string, Scored[]> {
  const givers = new Map<string, string[]>();
  for (const [visitor, list] of Object.entries(answers)) for (const a of list) givers.set(a.key, [...(givers.get(a.key) ?? []), visitor]);
  return Object.fromEntries(Object.entries(answers).map(([visitor, list]) => [visitor, list.map(a => {
    const others = (givers.get(a.key) ?? []).filter(v => v !== visitor).map(v => names[v] ?? "Someone");
    return { ...a, runs: others.length ? 0 : RUNS[a.tier], mixup: others };
  })]));
}

export const cleanName = (name: unknown) => (typeof name === "string" ? name.replace(/[\p{C}\s]+/gu, " ").trim() : "");
export function nameError(name: string) {
  if (!name) return "Enter a name";
  if (name.length > 20) return "Keep your name to 20 letters";
  return null;
}
export const validVisitor = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{16,40}$/.test(v);
export const ROOM_CODE = /^[A-HJ-NP-Z]{5}$/;     // no I or O: they look like 1 and 0
