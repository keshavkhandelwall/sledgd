/**
 * Mix-Up: name as many answers as you can before time runs out. Everyday answers score a single,
 * deep cuts score up to six. In a room, if two of you give the same answer it's a mix-up: both run out, no runs.
 * Pure rules shared by the server, the screens and the tests.
 */

export const RUNS = [1, 2, 3, 4, 6] as const;
export const TIER_NAMES = ["Single", "Two", "Three", "Four", "Six"] as const;
/** Today's Mix-Up: an over of six prompts, one answer each */
export const TODAY_BALLS = 6;
export const TODAY_SECONDS = 30;
/** Wrong names allowed on one ball before it's a dot */
export const TODAY_TRIES = 3;
const FIRST_DAY = Date.UTC(2026, 11, 27);
/** Today's date in India, as YYYY-MM-DD: the daily game turns over at midnight there */
export const indiaDay = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
/** Today's Mix-Up #1 was 27 December 2026 */
export const dayNumber = (day: string) => Math.round((Date.parse(`${day}T00:00:00Z`) - FIRST_DAY) / 86_400_000) + 1;
/** Milliseconds until the next day's game */
export const untilTomorrow = (now = Date.now()) => {
  const india = now + 5.5 * 3_600_000;
  return 86_400_000 - (india % 86_400_000);
};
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

/** How often each pack comes up when several are in play: IPL most, overseas leagues least */
export const PACK_WEIGHT: Record<Exclude<Pack, "all" | "women">, number> = {
  ipl: 30, stars: 17, nations: 15, cups: 10, fun: 9, teams: 6, words: 5, grounds: 5, leagues: 3,
};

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
export const ROOM_CODE = /^[A-HJ-NP-Z]{5}$/;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** A random game code: five of the 24 letters, each equally likely (about 8 million codes) */
export function newCode() {
  let code = "";
  while (code.length < 5) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < 240) code += CODE_LETTERS[b % 24];      // 240 = 10 x 24: no letter favoured
  }
  return code;
}     // no I or O: they look like 1 and 0
