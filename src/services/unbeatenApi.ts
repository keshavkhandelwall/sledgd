/**
 * "14-0 Unbeaten" API client. Player pools and win probabilities come from the
 * backend (stumpd-backend/services/unbeaten.js), which reads the trained
 * model's precomputed grids from MongoDB (ml_predictions).
 */
const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export type PoolRole = "Bat" | "Bowl" | "All";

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
}

export interface SeasonData {
  season: number;
  teams: { team: string; teamName: string }[];
  players: SeasonPlayer[];
}

/** One draft spin: a random season + franchise and its squad */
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
  opponentBattingStr: number;
  opponentBowlingStr: number;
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
    battingStr: number;
    bowlingStr: number;
    topBatters: string[];
    topBowlers: string[];
    topBattingAvg: number;
    topBowlingEconomy: number;
  };
  sensitivity: { batting: number; bowling: number };
  model: { name: string; trainingSeasons: string; version: string };
}

export const XI_SIZE = 11;
export const MIN_BOWLERS = 5;
export const SIMULATIONS = 10000;
export const RESPINS = 3;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(body?.error || `Request failed (${res.status})`);
  return body as T;
}

/** season: a year, or "random" */
export async function fetchSeason(season: number | "random" = "random"): Promise<SeasonData> {
  return (await request<{ season: SeasonData }>(`/api/unbeaten/season/${season}`)).season;
}

/** A random season + franchise to pick the next player from */
export async function fetchSpin(excludeNames: string[] = []): Promise<Spin> {
  const q = excludeNames.length ? `?exclude=${encodeURIComponent(excludeNames.join(","))}` : "";
  return (await request<{ spin: Spin }>(`/api/unbeaten/spin${q}`)).spin;
}

/** leagueSeason: the season whose franchises the XI plays against */
export async function simulateSeason(leagueSeason: number, picks: DraftPick[], sims = SIMULATIONS): Promise<SimResult> {
  return (await request<{ result: SimResult }>("/api/unbeaten/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      season: leagueSeason,
      players: picks.map(p => ({ name: p.name, season: p.season })),
      sims,
    }),
  })).result;
}

export const isBowlingOption = (p: SeasonPlayer) => p.wickets > 0;

// Display codes for franchises that no longer exist (the data keeps their pipeline codes)
const RETIRED_SHORT: Record<string, string> = { DC_OLD: "DEC", PW: "PWI", KTK: "KTK", RPS: "RPS", GL: "GL" };
export const shortTeam = (team: string) => RETIRED_SHORT[team] ?? team;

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
