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

/** A franchise season to draft from, e.g. KKR 2014 */
export interface Squad {
  season: number;
  team: string;
  teamName: string;
  players: SeasonPlayer[];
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
  team: string;
  teamName: string;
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(body?.error || `Request failed (${res.status})`);
  return body as T;
}

/** A random franchise season to draft from */
export async function fetchRandomTeam(): Promise<Squad> {
  return (await request<{ squad: Squad }>("/api/unbeaten/team/random")).squad;
}

/** Simulate the XI picked from `squad` against that season's other franchises */
export async function simulateSeason(squad: Squad, players: string[], sims = SIMULATIONS): Promise<SimResult> {
  return (await request<{ result: SimResult }>("/api/unbeaten/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ season: squad.season, team: squad.team, players, sims }),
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
