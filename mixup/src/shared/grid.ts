/**
 * Cricket tic-tac-toe: three headings down the side, three across the top. Claim a square by naming a
 * player who fits both (played for CSK and for Australia, say). Three in a row wins.
 * This file is the pure part, shared by the server and the tests.
 */

export type Mark = "X" | "O";
/** A heading, with every man who fits it: positions in players.json, best known first (lowest number) */
export interface GridCat { id: number; g: "ipl" | "nation" | "feat"; label: string; full: string; ids: number[] }
export interface Board { rows: number[]; cols: number[] }

export const TURN_SECONDS = 30;
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Players a fan could know: the best known 2,500 */
const KNOWN = 2500;
/** Every square needs at least this many well-known players who fit */
const ENOUGH = 3;

export function fits(a: GridCat, b: GridCat): number[] {
  const other = new Set(b.ids);
  return a.ids.filter(id => other.has(id));
}

/** A fresh board: IPL sides and countries down the side, anything across the top, every square answerable */
export function makeBoard(cats: GridCat[], random: () => number): Board {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const side = cats.filter(c => c.g !== "feat");
  for (let tries = 0; tries < 4000; tries++) {
    const rows: GridCat[] = [];
    while (rows.length < 3) {
      const c = pick(side);
      if (!rows.includes(c)) rows.push(c);
    }
    if (!rows.some(c => c.g === "ipl")) continue;
    const cols: GridCat[] = [];
    // Across the top: lean towards countries and feats, so it isn't all IPL
    for (let n = 0; n < 40 && cols.length < 3; n++) {
      const pool = random() < 0.7 ? cats.filter(c => c.g !== "ipl") : cats;
      const c = pick(pool);
      if (rows.includes(c) || cols.includes(c)) continue;
      // Two countries rarely share a player; skip those squares
      if (c.g === "nation" && rows.some(r => r.g === "nation")) continue;
      if (rows.every(r => fits(r, c).filter(id => id < KNOWN).length >= ENOUGH)) cols.push(c);
    }
    if (cols.length === 3) return { rows: rows.map(c => c.id), cols: cols.map(c => c.id) };
  }
  throw new Error("couldn't make a board");
}

export function winner(cells: (Mark | null)[]): { mark: Mark; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line.map(i => cells[i]);
    if (a && a === b && a === c) return { mark: a, line };
  }
  return null;
}

export const other = (m: Mark): Mark => (m === "X" ? "O" : "X");

/**
 * Can this side still make three in a row? Every square of some line must be theirs already, or empty
 * and still answerable (`open`: someone not yet on the board fits it).
 */
export function canStillWin(cells: (Mark | null)[], mark: Mark, open: boolean[]) {
  return LINES.some(line => line.every(i => cells[i] === mark || (!cells[i] && open[i])));
}
/** Neither side can win any more: call it a draw now rather than filling the board */
export const deadlocked = (cells: (Mark | null)[], open: boolean[]) => !canStillWin(cells, "X", open) && !canStillWin(cells, "O", open);

/** The sides you can play for when matched with a stranger; every win counts for your side */
export const FAN_TEAMS = {
  CSK: "Chennai Super Kings", MI: "Mumbai Indians", RCB: "Royal Challengers Bengaluru", KKR: "Kolkata Knight Riders",
  SRH: "Sunrisers Hyderabad", RR: "Rajasthan Royals", DC: "Delhi Capitals", PBKS: "Punjab Kings",
} as const;
export type FanTeam = keyof typeof FAN_TEAMS;
export const isFanTeam = (t: unknown): t is FanTeam => typeof t === "string" && Object.hasOwn(FAN_TEAMS, t);
/** Strangers from the same side are only paired after waiting this long for a rival */
export const SAME_TEAM_AFTER_MS = 15_000;
/** Miss this many turns in a row and the game goes to the other player */
export const FORFEIT_AFTER = 3;
/** Nobody free after this long: a stand-in opponent is found */
export const STAND_IN_AFTER_MS = 30_000;

/**
 * The stand-in's square: finish its own line, else block, else the square on the most lines it can still make.
 * `open`: squares that can still be answered. Null if there's nothing to take.
 */
export function standInSquare(cells: (Mark | null)[], me: Mark, open: boolean[], random: () => number): number | null {
  const free = cells.flatMap((c, i) => (!c && open[i] ? [i] : []));
  if (!free.length) return null;
  const finishes = (m: Mark) => free.find(i => LINES.some(l => l.includes(i) && l.every(j => j === i || cells[j] === m)));
  const win = finishes(me);
  if (win !== undefined) return win;
  const block = finishes(me === "X" ? "O" : "X");
  if (block !== undefined) return block;
  const worth = (i: number) => LINES.filter(l => l.includes(i) && l.every(j => cells[j] === me || (!cells[j] && open[j]))).length + random();
  return free.reduce((best, i) => (worth(i) > worth(best) ? i : best));
}
