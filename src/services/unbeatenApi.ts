/**
 * "14-0 Unbeaten" API client. Player pools and win probabilities come from the
 * backend (stumpd-backend/services/unbeaten.js), which reads the trained
 * model's precomputed grids from MongoDB (ml_predictions).
 */
const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export type PoolRole = "Bat" | "Bowl" | "All";
export type BattingGroup = "opener" | "top" | "middle" | "lower";

export interface SeasonPlayer {
  name: string;
  team: string;          // franchise code that season (incl. retired: DC_OLD, GL, RPS, ...)
  role: PoolRole;
  battingAvg: number;
  strikeRate: number;
  runs: number;
  wickets: number;
  bowlingAvg: number;
  economy: number;
  battingPosition: number | null;   // most common position that season
  position: BattingGroup | null;
  isKeeper: boolean;
  isOverseas: boolean;
}

/** One draft spin: a random franchise season (e.g. KKR 2014) and its squad */
export interface Spin {
  season: number;
  team: string;
  teamName: string;
  players: SeasonPlayer[];
}

/** A drafted player, with the season their stats come from */
export interface DraftPick extends SeasonPlayer {
  season: number;
  teamName: string;
}

export interface Fixture {
  match: number;
  opponent: string;
  opponentName: string;
  venue: string;
  home: boolean;
  winProb: number;       // %
  sampleWon: boolean;
}

export interface SimResult {
  season: number;
  totalSims: number;
  unbeatenPct: number;          // Monte Carlo
  exactUnbeatenPct: number;     // product of fixture probabilities
  meanWins: number;
  expectedWins: number;
  distribution: number[];       // index = wins, value = simulated seasons
  exactDistribution: number[];  // index = wins, value = %
  sampleSeason: { wins: number; losses: number };
  fixtures: Fixture[];
  xi: {
    battingAvgStr: number;      // 0-1 model features
    battingSrStr: number;
    economyStr: number;
    bowlingSrStr: number;
    battingAvg: number;         // order-weighted, after out-of-position penalties
    battingSr: number;
    economy: number;
    bowlingSr: number;          // balls per wicket
    lineup: string[];           // batters 1-7 that count
    bowlers: string[];          // the 5 leading wicket-takers
    outOfPosition: { name: string; slot: number; usual: number }[];
  };
  // Expected-wins gain from a 5-point lift in each feature
  sensitivity: { battingAvg: number; battingSr: number; economy: number; bowlingSr: number };
  model: { name: string; trainingSeasons: string; version: string };
}

export const SQUAD_SIZE = 12;           // playing XI + impact player
export const SKIPS = 1;
export const SIMULATIONS = 10000;
export const LEAGUE_SEASON = 2027;      // every draft plays a hypothetical IPL 2027
// Same rules as the backend (services/unbeaten.js)
export const RULES = { minBowlers: 4, minKeepers: 1, minOpeners: 2, minMiddle: 2, maxOverseas: 4 };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(body?.error || `Request failed (${res.status})`);
  return body as T;
}

/** A random franchise season to pick the next player from */
export async function fetchSpin(excludeNames: string[] = []): Promise<Spin> {
  const q = excludeNames.length ? `?exclude=${encodeURIComponent(excludeNames.join(","))}` : "";
  return (await request<{ spin: Spin }>(`/api/unbeaten/spin${q}`)).spin;
}

/** Simulate the drafted 12 in the hypothetical IPL 2027 (slot: 1-11 batting order, 12 = impact) */
export async function simulateSeason(picks: (DraftPick & { slot: number })[], sims = SIMULATIONS): Promise<SimResult> {
  return (await request<{ result: SimResult }>("/api/unbeaten/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      players: picks.map(p => ({ name: p.name, season: p.season, slot: p.slot })),
      sims,
    }),
  })).result;
}

// ── Squad rules ──
export const isBowler = (p: SeasonPlayer) => p.role === "Bowl" || (p.role === "All" && p.wickets > 0);
// Openers and middle order count only batters and all-rounders, not tail-enders
export const isBatter = (p: SeasonPlayer) => p.role !== "Bowl";

export function ruleCounts(squad: SeasonPlayer[]) {
  return {
    bowlers: squad.filter(isBowler).length,
    keepers: squad.filter(p => p.isKeeper).length,
    openers: squad.filter(p => isBatter(p) && p.position === "opener").length,
    middle: squad.filter(p => isBatter(p) && p.position === "middle").length,
    overseas: squad.filter(p => p.isOverseas).length,
  };
}

/** Slots still owed to unmet minimums */
export function slotsNeeded(squad: SeasonPlayer[]) {
  const c = ruleCounts(squad);
  return Math.max(0, RULES.minBowlers - c.bowlers) + Math.max(0, RULES.minKeepers - c.keepers)
    + Math.max(0, RULES.minOpeners - c.openers) + Math.max(0, RULES.minMiddle - c.middle);
}

/**
 * Can `player` join `squad`? Overseas cap, and after the pick the unmet
 * minimums must still fit in the slots that are left.
 */
export function canPick(squad: SeasonPlayer[], player: SeasonPlayer) {
  if (squad.length >= SQUAD_SIZE) return false;
  if (player.isOverseas && ruleCounts(squad).overseas >= RULES.maxOverseas) return false;
  const after = [...squad, player];
  return slotsNeeded(after) <= SQUAD_SIZE - after.length;
}

// Display codes for franchises that no longer exist (the data keeps their pipeline codes)
const RETIRED_SHORT: Record<string, string> = { DC_OLD: "DEC", PW: "PWI", KTK: "KTK", RPS: "RPS", GL: "GL" };
export const shortTeam = (team: string) => RETIRED_SHORT[team] ?? team;

export const POSITION_LABELS: Record<BattingGroup, string> = {
  opener: "Opener", top: "No. 3", middle: "Middle", lower: "Lower",
};

export const ROLE_LABELS: Record<string, string> = {
  Bat: "Batter",
  Bowl: "Bowler",
  All: "All-Rounder",
};

export const ROLE_COLORS: Record<string, string> = {
  Bat: "#4ade80",
  Bowl: "#38bdf8",
  All: "#a78bfa",
};
