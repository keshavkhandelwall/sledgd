/**
 * Scenario game engine: pure functions, no React and no DOM, so the same code
 * runs in the browser and in the balance tests (tests/game).
 *
 * Angles are degrees seen from behind a right-handed batter: 0 is straight back
 * past the bowler, positive is the off side (right), negative is the leg side
 * (left), 180 is behind the keeper. Distances are 0 (batter) to 1 (boundary).
 */
export type Line = "leg" | "middle" | "off";
export type Length = "short" | "good" | "full" | "yorker";
export type Dir = "leg" | "straight" | "off";
export type Mode = "defend" | "ground" | "loft";
export type FieldName = "attack" | "balanced" | "spread" | "offside" | "legside";
export type Style = "fast" | "medium" | "spin";
export type Rng = () => number;

export interface Delivery { line: Line; length: Length; ms: number; move: number; slower: boolean }
/** err: how early (negative) or late (positive) the swing was, in ms */
export interface Shot { dir: Dir; mode: Mode; err: number }
export interface Fielder { name: string; a: number; d: number }
export type Timing = "none" | "perfect" | "good" | "poor" | "miss";
export interface Outcome {
  runs: number; wicket: boolean; wide: boolean;
  how: "bowled" | "lbw" | "caught" | "stopped" | "gap" | "boundary" | "beaten" | "left" | "wide" | "blocked";
  timing: Timing; early: boolean;
  /** Where the ball ended up, for drawing. d is 0 when it never left the pitch area. */
  a: number; d: number; air: boolean; fielder?: string;
}

export type Goal = "chase" | "survive" | "defend" | "bowlout";
export interface Bonus { kind: "ballsLeft" | "maxWkts" | "minWkts" | "maxRuns" | "minRuns"; n: number }
export interface Scenario {
  id: string; pack: string; title: string; story: string;
  goal: Goal; you: string; them: string; level: 1 | 2 | 3;
  balls: number;
  /** Runs the batting side needs. Unset when only survival or wickets matter. */
  runs?: number;
  /** Wickets the batting side has left. */
  wickets: number;
  /** Everyone still to bat, the two at the crease first. Skill is 0..1. */
  batters: { name: string; skill: number }[];
  style: Style; fields: FieldName[];
  /** Bowling scenarios: what these batters struggle against. */
  weak?: { line?: Line; length?: Length };
  bonus: [Bonus, Bonus];
}
export interface MatchState { runs: number; wkts: number; balls: number; striker: number; nonStriker: number; next: number }
export type Status = "playing" | "won" | "lost" | "tied";

export const LINES: Line[] = ["leg", "middle", "off"];
export const LENGTHS: Length[] = ["short", "good", "full", "yorker"];
export const youBat = (s: Scenario) => s.goal === "chase" || s.goal === "survive";

const f = (name: string, a: number, d: number): Fielder => ({ name, a, d });
const KEEPER = f("keeper", 180, 0.12), BOWLER = f("bowler", 0, 0.3);
export const FIELDS: Record<FieldName, Fielder[]> = {
  attack: [f("first slip", 157, 0.17), f("second slip", 147, 0.19), f("gully", 120, 0.25), f("point", 85, 0.42), f("cover", 52, 0.45), f("mid-off", 20, 0.45), f("mid-on", -20, 0.45), f("midwicket", -60, 0.42), f("fine leg", -140, 0.9)],
  balanced: [f("slip", 155, 0.17), f("point", 88, 0.45), f("cover", 48, 0.46), f("deep cover", 68, 0.95), f("mid-off", 18, 0.48), f("mid-on", -18, 0.48), f("midwicket", -55, 0.45), f("deep square leg", -88, 0.95), f("fine leg", -140, 0.92)],
  spread: [f("point", 88, 0.5), f("deep cover", 62, 0.95), f("long-off", 18, 0.95), f("long-on", -18, 0.95), f("deep midwicket", -50, 0.95), f("deep square leg", -86, 0.95), f("short midwicket", -42, 0.45), f("extra cover", 42, 0.48), f("third man", 145, 0.92)],
  offside: [f("backward point", 104, 0.48), f("point", 80, 0.46), f("cover", 58, 0.46), f("extra cover", 38, 0.46), f("deep cover", 70, 0.95), f("long-off", 24, 0.95), f("mid-off", 12, 0.48), f("mid-on", -22, 0.48), f("deep square leg", -88, 0.95)],
  legside: [f("point", 85, 0.46), f("mid-off", 20, 0.48), f("mid-on", -14, 0.48), f("midwicket", -42, 0.46), f("square leg", -76, 0.46), f("long-on", -26, 0.95), f("deep midwicket", -56, 0.95), f("deep square leg", -90, 0.95), f("fine leg", -140, 0.92)],
};
export const fieldOf = (name: FieldName) => [...FIELDS[name], KEEPER, BOWLER];

const pick = <T,>(items: T[], rng: Rng): T => items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
const between = (lo: number, hi: number, rng: Rng) => lo + (hi - lo) * rng();
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const gauss = (rng: Rng) => Math.sqrt(-2 * Math.log(1 - rng() * 0.999999)) * Math.cos(2 * Math.PI * rng());
function weighted<T extends string>(w: Record<T, number>, rng: Rng): T {
  const keys = Object.keys(w) as T[];
  let x = rng() * keys.reduce((s, k) => s + w[k], 0);
  for (const k of keys) { x -= w[k]; if (x <= 0) return k; }
  return keys[keys.length - 1];
}

/** Timing window in ms. About half of it is "perfect"; tailenders get far less. */
export const windowFor = (skill: number, level: 1 | 2 | 3) => (58 + 62 * skill) * [1.25, 1.05, 0.92][level - 1];

const DIR_ANGLE: Record<Dir, number> = { off: 62, straight: 0, leg: -62 };
const LINE_FIT: Record<Line, Record<Dir, number>> = {
  off: { off: 1.12, straight: 1, leg: 0.74 },
  middle: { off: 0.94, straight: 1.1, leg: 0.98 },
  leg: { off: 0.7, straight: 0.95, leg: 1.12 },
};
/** How well a shot suits a ball: above 1 is a natural shot, well below 1 is asking for trouble. */
export function shotFit(ball: Delivery, dir: Dir, mode: Mode) {
  if (mode === "defend") return 1.7;
  const fit = LINE_FIT[ball.line][dir];
  if (mode === "ground") return ball.length === "yorker" ? fit * 0.85 : fit;
  if (ball.length === "yorker") return fit * 0.62;
  if (ball.length === "good") return fit * 0.92;
  return fit * (ball.length === "short" && dir === "straight" ? 0.8 : 1.05);
}

const angleGap = (a: number, b: number) => { const g = Math.abs(a - b) % 360; return g > 180 ? 360 - g : g; };
const rad = (deg: number) => (deg * Math.PI) / 180;
const separation = (a1: number, d1: number, a2: number, d2: number) =>
  Math.sqrt(Math.max(0, d1 * d1 + d2 * d2 - 2 * d1 * d2 * Math.cos(rad(angleGap(a1, a2)))));
const nearest = (field: Fielder[], a: number, d: number) =>
  field.map(p => ({ name: p.name, gap: separation(a, d, p.a, p.d) })).sort((x, y) => x.gap - y.gap)[0];

export function resolveShot(ball: Delivery, shot: Shot | null, window: number, field: Fielder[], rng: Rng): Outcome {
  const base = { runs: 0, wicket: false, wide: false, early: !!shot && shot.err < 0, a: 180, d: 0, air: false };
  const w = window * (shot ? shotFit(ball, shot.dir, shot.mode) : 1);
  const r = shot ? Math.abs(shot.err) / w : Infinity;

  if (!shot || r >= 1.9) {
    // Missed or left alone: it only matters if it was hitting the stumps
    const hits = ball.length === "short" ? 0 : ball.line === "middle" ? (ball.length === "yorker" ? 0.88 : 0.72) : ball.line === "leg" ? 0.2 : 0.08;
    if (rng() < hits) return { ...base, wicket: true, how: rng() < 0.3 ? "lbw" : "bowled", timing: shot ? "miss" : "none" };
    return { ...base, how: shot ? "beaten" : "left", timing: shot ? "miss" : "none" };
  }

  if (r >= 1) {
    if (shot.mode === "loft") {
      const a = DIR_ANGLE[shot.dir] + between(-50, 50, rng), d = between(0.3, 0.68, rng);
      const near = nearest(field, a, d);
      if (near.gap < 0.34 && rng() < 0.62) return { ...base, wicket: true, how: "caught", timing: "poor", a, d, air: true, fielder: near.name };
      return { ...base, runs: rng() < 0.6 ? 1 : 2, how: "gap", timing: "poor", a, d, air: true };
    }
    const slips = field.filter(p => p.a > 115 && p.a < 175 && p.d < 0.3).length;
    const nick = (shot.mode === "defend" ? 0.07 : 0.13) + slips * 0.045;
    if (rng() < nick) return { ...base, wicket: true, how: "caught", timing: "poor", a: slips ? 154 : 180, d: slips ? 0.17 : 0.12, air: true, fielder: slips ? "slip" : "keeper" };
    // The lucky edge: past the slips and away
    if (shot.mode !== "defend" && !base.early && rng() < 0.08) return { ...base, runs: 4, how: "boundary", timing: "poor", a: between(125, 142, rng), d: 1 };
    return { ...base, runs: rng() < 0.15 ? 1 : 0, how: "stopped", timing: "poor", a: between(-80, 80, rng), d: 0.2 };
  }

  const perfect = r < 0.48;
  const timing: Timing = perfect ? "perfect" : "good";
  if (shot.mode === "defend") return { ...base, runs: rng() < 0.18 ? 1 : 0, how: "blocked", timing, a: between(-45, 45, rng), d: 0.14 };

  // Early swings drag the ball towards the leg side, late ones slice it to the off side
  const a = clamp(DIR_ANGLE[shot.dir] + (shot.err / w) * 30 + gauss(rng) * (perfect ? 13 : 19), -125, 125);

  if (shot.mode === "loft") {
    const carry = between(perfect ? 0.93 : 0.62, perfect ? 1.3 : 1.06, rng) * (ball.length === "full" ? 1.04 : ball.length === "yorker" ? 0.8 : 1);
    if (carry >= 1) return { ...base, runs: 6, how: "boundary", timing, a, d: 1.08, air: true };
    const near = nearest(field, a, carry);
    if (near.gap < 0.13 ? rng() < 0.86 : near.gap < 0.21 && rng() < 0.4) return { ...base, wicket: true, how: "caught", timing, a, d: carry, air: true, fielder: near.name };
    if (carry > 0.72 && near.gap > 0.24) return { ...base, runs: 4, how: "boundary", timing, a, d: 1, air: true };
    return { ...base, runs: near.gap > 0.24 ? 2 : 1, how: "gap", timing, a, d: carry, air: true };
  }

  const power = between(perfect ? 0.92 : 0.5, perfect ? 1.4 : 1.08, rng);
  // How far each fielder can reach. The bowler is still following through, so barely at all
  const reach = (p: Fielder) => (p.d > 0.8 ? (perfect ? 0.15 : 0.2) : p.name === "bowler" ? (perfect ? 0.025 : 0.05) : perfect ? 0.042 : 0.11);
  const inWay = field
    .filter(p => p.d <= power && angleGap(p.a, a) < 90 && Math.sin(rad(angleGap(p.a, a))) * p.d < reach(p))
    .sort((x, y) => x.d - y.d)[0];
  if (inWay) {
    const runs = inWay.d > 0.8 ? (rng() < 0.3 ? 2 : 1) : rng() < 0.45 ? 1 : 0;
    return { ...base, runs, how: "stopped", timing, a: inWay.a, d: inWay.d, fielder: inWay.name };
  }
  if (power >= 1) return { ...base, runs: 4, how: "boundary", timing, a, d: 1 };
  return { ...base, runs: power > 0.76 ? 2 : 1, how: "gap", timing, a, d: power };
}

// ── The computer's side ──────────────────────────────────────

const PACE: Record<Style, number> = { fast: 1180, medium: 1400, spin: 1700 };

/** A ball from the computer bowler. Harder levels find the yorker and the stumps more often. */
export function bowlDelivery(s: Scenario, rng: Rng): Delivery {
  const hard = s.level - 1, survival = s.goal === "survive";
  const length = weighted<Length>(s.style === "spin"
    ? { short: 1.4, good: 4, full: 3, yorker: 0.4 }
    : { short: survival ? 2.4 : 2, good: survival ? 4 : 2.6, full: 2.8, yorker: 0.7 + hard * 0.8 }, rng);
  const line = weighted<Line>({ leg: 1.4, middle: 2.4 + hard * 0.4, off: 3 }, rng);
  const slower = s.style !== "spin" && rng() < 0.1 + hard * 0.07;
  const ms = PACE[s.style] * (slower ? 1.28 : 1) * between(0.94, 1.06, rng) * (1 - hard * 0.03);
  return { line, length, ms, slower, move: gauss(rng) * (s.style === "spin" ? 0.55 : 0.3) };
}

export interface BowlPlan { line: Line; length: Length; slower: boolean }
export type Accuracy = "spot on" | "close" | "wayward";
/** Turn the plan into an actual ball. meter: how far from the middle it was stopped (-1..1). */
export function bowlPlan(plan: BowlPlan, meter: number, style: Style, rng: Rng): { ball: Delivery; wide: boolean; accuracy: Accuracy } {
  const miss = Math.abs(meter);
  const ball: Delivery = { ...plan, ms: PACE[style] * (plan.slower ? 1.28 : 1), move: gauss(rng) * 0.25 };
  if (miss < 0.2) return { ball, wide: false, accuracy: "spot on" };
  if (miss < 0.5) {
    if (rng() < 0.4) ball.length = LENGTHS[clamp(LENGTHS.indexOf(plan.length) + (plan.length === "yorker" || rng() < 0.5 ? -1 : 1), 0, 3)];
    return { ball, wide: false, accuracy: "close" };
  }
  ball.line = pick(LINES, rng);
  ball.length = plan.length === "yorker" ? "full" : pick<Length>(["short", "full"], rng);
  return { ball, wide: rng() < (miss - 0.5) * 0.7, accuracy: "wayward" };
}

/** The computer batter: how hard it hits depends on what it needs, its timing on how well you bowled. */
export function batterShot(s: Scenario, st: MatchState, ball: Delivery, history: BowlPlan[], accuracy: Accuracy, field: Fielder[], rng: Rng): Shot | null {
  const left = Math.max(1, s.balls - st.balls);
  const rate = s.runs ? ((s.runs - st.runs) / left) * 6 : 0;
  const loft = s.goal === "bowlout" ? 0.06 : clamp((rate - 4) / 15, 0.06, 0.72);
  const defend = s.goal === "bowlout" ? 0.62 : clamp(0.3 - rate / 24, 0, 0.3);
  const x = rng();
  const mode: Mode = x < loft ? "loft" : x < loft + defend ? "defend" : "ground";
  if (mode === "defend" && ball.line === "off" && rng() < 0.45) return null;

  const crowd = (dir: Dir) => field.filter(p => angleGap(p.a, DIR_ANGLE[dir]) < 34).length;
  const dir = (["off", "straight", "leg"] as Dir[])
    .map(d => ({ d, v: shotFit(ball, d, mode) * 3 - crowd(d) * 0.28 + rng() * 0.9 }))
    .sort((p, q) => q.v - p.v)[0].d;

  let spread = 78 - (s.level - 2) * 7;
  if (ball.length === "yorker") spread *= 1.2;
  if (ball.length === "full") spread *= 0.85;
  if (s.weak?.length === ball.length) spread *= 1.35;
  if (s.weak?.line === ball.line) spread *= 1.2;
  if (accuracy === "spot on") spread *= 1.1;
  if (accuracy === "wayward") spread *= 0.72;
  // Bowl the same thing again and again and they start waiting for it
  spread *= [1, 0.82, 0.62][history.slice(-2).filter(p => p.length === ball.length && p.line === ball.line).length];
  const last = history[history.length - 1];
  if (last && ball.slower !== last.slower) spread *= ball.slower ? 1.28 : 1.12;
  return { dir, mode, err: gauss(rng) * spread };
}

// ── Match state ──────────────────────────────────────────────

export const newMatch = (): MatchState => ({ runs: 0, wkts: 0, balls: 0, striker: 0, nonStriker: 1, next: 2 });

/** With "keep strike" on, turn down runs that would leave the weaker batter facing. */
export function runsTaken(s: Scenario, st: MatchState, out: Outcome, keepStrike: boolean) {
  if (!keepStrike || out.how === "boundary" || out.wicket) return out.runs;
  if (s.runs && st.runs + out.runs >= s.runs) return out.runs;
  const overEnds = (s.balls - st.balls - 1) % 6 === 0;
  if (overEnds) return out.runs % 2 ? out.runs : Math.max(0, out.runs - 1);
  return out.runs - (out.runs % 2);
}

export function applyBall(s: Scenario, st: MatchState, out: Outcome): MatchState {
  const n = { ...st, runs: st.runs + out.runs };
  if (out.wide) return { ...n, runs: n.runs + 1 };
  n.balls++;
  if (out.wicket) { n.wkts++; n.striker = n.next++; }
  else if (out.runs % 2) [n.striker, n.nonStriker] = [n.nonStriker, n.striker];
  if ((s.balls - n.balls) % 6 === 0) [n.striker, n.nonStriker] = [n.nonStriker, n.striker];
  return n;
}

export function status(s: Scenario, st: MatchState): Status {
  const reached = s.runs !== undefined && st.runs >= s.runs;
  const allOut = st.wkts >= s.wickets;
  if (reached) return youBat(s) ? "won" : "lost";
  if (allOut) return youBat(s) ? "lost" : "won";
  if (st.balls < s.balls) return "playing";
  if (s.goal === "survive") return "won";
  if (s.goal === "bowlout") return "lost";
  if (st.runs === s.runs! - 1) return "tied";
  return s.goal === "defend" ? "won" : "lost";
}

export function bonusMet(b: Bonus, s: Scenario, st: MatchState) {
  switch (b.kind) {
    case "ballsLeft": return s.balls - st.balls >= b.n;
    case "maxWkts": return st.wkts <= b.n;
    case "minWkts": return st.wkts >= b.n;
    case "maxRuns": return st.runs <= b.n;
    case "minRuns": return st.runs >= b.n;
  }
}
export const starsFor = (s: Scenario, st: MatchState) =>
  status(s, st) === "won" ? 1 + s.bonus.filter(b => bonusMet(b, s, st)).length : 0;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function bonusText(b: Bonus) {
  switch (b.kind) {
    case "ballsLeft": return `Finish with ${plural(b.n, "ball")} to spare`;
    case "maxWkts": return b.n === 0 ? "Don't lose a wicket" : `Lose no more than ${plural(b.n, "wicket")}`;
    case "minWkts": return `Take ${plural(b.n, "wicket")}`;
    case "maxRuns": return `Concede ${b.n} or fewer`;
    case "minRuns": return `Score ${b.n} or more on the way`;
  }
}
export function goalText(s: Scenario) {
  switch (s.goal) {
    case "chase": return `Score ${s.runs} off ${plural(s.balls, "ball")} with ${plural(s.wickets, "wicket")} left`;
    case "survive": return `Survive ${plural(s.balls, "ball")} with ${plural(s.wickets, "wicket")} left`;
    case "defend": return `Stop them scoring ${s.runs} off ${plural(s.balls, "ball")}`;
    case "bowlout": return `Take ${plural(s.wickets, "wicket")} in ${plural(s.balls, "ball")}${s.runs ? ` before they score ${s.runs}` : ""}`;
  }
}
