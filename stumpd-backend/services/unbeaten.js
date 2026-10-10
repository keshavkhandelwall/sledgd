/**
 * "14-0 Unbeaten" game mode.
 *
 * The user builds a playing 12 (XI + impact player) one pick at a time: every
 * pick spins a random franchise season (e.g. KKR 2014, SRH 2026) and the user
 * takes one player from that squad, with that season's stats. Squad rules:
 * 4+ bowlers (bowlers or bowling all-rounders), 1+ wicketkeeper, 2+ openers,
 * 2+ middle-order batters, max 4 overseas. The 12 then plays a 14-match
 * league season in the hypothetical IPL 2027 (LEAGUE_SEASON), against the ten
 * current franchises at their latest squad strength.
 *
 * Win probabilities come from the trained stacking ensemble, precomputed by
 * ml-pipeline/src/prediction/unbeaten_grid.py as grids over the XI's batting
 * and bowling strength (ml_predictions, kind "unbeaten_grid"). Here we map the
 * drafted XI onto those two features with the same formula the model was
 * trained on, read each fixture's probability off the grid, then run a Monte
 * Carlo simulation over the 14 fixtures.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import MlPrediction from "../models/MlPrediction.js";

const MATCHES = 14;
const SQUAD_SIZE = 12;          // playing XI + impact player
export const LEAGUE_SEASON = 2027; // league-only season in the grids (no draftable players)
export const RULES = { minBowlers: 4, minKeepers: 1, minOpeners: 2, minMiddle: 2, maxOverseas: 4 };
const DEFAULT_SIMS = 10000;
const MAX_SIMS = 50000;

// Same constants as ml-pipeline/src/features/team_strength.py
const IPL_AVG_BATTING_AVG = 28.0;
const IPL_AVG_ECONOMY = 8.5;

const clip01 = x => Math.max(0, Math.min(1, x));
const mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;

// ── Data access (cached: the docs only change when the loader is re-run) ──
let cache = { at: 0, seasons: null };
const CACHE_MS = 10 * 60 * 1000;

const RESULTS_JSON = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
    "..", "..", "ml-pipeline", "outputs", "results", "unbeaten_grids.json");

/** Same shapes as the Mongo docs, read straight from the pipeline output */
function docsFromFile() {
    if (!fs.existsSync(RESULTS_JSON)) return null;
    const data = JSON.parse(fs.readFileSync(RESULTS_JSON, "utf8"));
    const pools = [], grids = [];
    for (const s of data.seasons) {
        pools.push({ season: s.season, players: s.players, modelVersion: data.generated_at });
        for (const o of s.opponents) {
            grids.push({ season: s.season, team2: o.team, team2Name: o.teamName, venue: o.homeVenue,
                battingStr: o.battingStr, bowlingStr: o.bowlingStr, gridHome: o.gridHome, gridAway: o.gridAway });
        }
    }
    return [pools, grids];
}

async function loadSeasons() {
    if (cache.seasons && Date.now() - cache.at < CACHE_MS) return cache.seasons;
    let pools, grids;
    try {
        [pools, grids] = await Promise.all([
            MlPrediction.find({ kind: "season_pool" }).lean().maxTimeMS(8000),
            MlPrediction.find({ kind: "unbeaten_grid" }).lean().maxTimeMS(8000),
        ]);
    } catch (err) {
        console.warn("Unbeaten: MongoDB unavailable, reading pipeline output instead:", err.message);
    }
    // Fall back to the pipeline's JSON when MongoDB is unreachable or not loaded yet
    if (!pools?.length) [pools, grids] = docsFromFile() || [[], []];
    const seasons = new Map();
    for (const p of pools) {
        seasons.set(p.season, { season: p.season, players: p.players, opponents: [], modelVersion: p.modelVersion });
    }
    for (const g of grids) {
        seasons.get(g.season)?.opponents.push({
            team: g.team2, teamName: g.team2Name, homeVenue: g.venue,
            battingStr: g.battingStr, bowlingStr: g.bowlingStr,
            gridHome: g.gridHome, gridAway: g.gridAway,
        });
    }
    for (const s of seasons.values()) s.opponents.sort((a, b) => a.team.localeCompare(b.team));
    cache = { at: Date.now(), seasons };
    return seasons;
}

function teamsOf(s) {
    return s.opponents.map(o => ({ team: o.team, teamName: o.teamName }));
}

export async function listSeasons() {
    const seasons = await loadSeasons();
    return [...seasons.values()]
        .sort((a, b) => a.season - b.season)
        .map(s => ({ season: s.season, teams: teamsOf(s), playerCount: s.players.length }));
}

const pick = xs => xs[Math.floor(Math.random() * xs.length)];

/**
 * Identity key for one person across seasons. 2008-2025 data uses initials
 * ("V Kohli") and 2026 uses full names ("Virat Kohli"), so compare on first
 * initial + surname to stop the same player being drafted twice.
 */
function playerKey(name) {
    const parts = String(name).trim().toLowerCase().split(/\s+/);
    return parts.length < 2 ? parts[0] : `${parts[0][0]} ${parts.at(-1)}`;
}

/**
 * One draft spin: a random franchise season (e.g. KKR 2014) and its squad,
 * minus anyone already drafted (`excludeNames`).
 */
export async function spin(excludeNames = []) {
    const seasons = [...(await loadSeasons()).values()].filter(s => s.players.length);
    if (!seasons.length) return null;
    const taken = new Set(excludeNames.map(playerKey));
    for (let attempt = 0; attempt < 20; attempt++) {
        const s = pick(seasons);
        const team = pick(s.opponents);
        const squad = s.players.filter(p => p.team === team.team && !taken.has(playerKey(p.name)));
        if (squad.length) return { season: s.season, team: team.team, teamName: team.teamName, players: squad };
    }
    return null;
}

const isBowler = p => p.role === "Bowl" || (p.role === "All" && p.wickets > 0);
// Openers and middle order count only batters and all-rounders, not tail-enders
const isBatter = p => p.role !== "Bowl";

/** Rule counts for a squad, and the rules it breaks */
export function checkRules(squad) {
    const counts = {
        bowlers: squad.filter(isBowler).length,
        keepers: squad.filter(p => p.isKeeper).length,
        openers: squad.filter(p => isBatter(p) && p.position === "opener").length,
        middle: squad.filter(p => isBatter(p) && p.position === "middle").length,
        overseas: squad.filter(p => p.isOverseas).length,
    };
    const broken = [];
    if (counts.bowlers < RULES.minBowlers) broken.push(`at least ${RULES.minBowlers} bowlers or bowling all-rounders (has ${counts.bowlers})`);
    if (counts.keepers < RULES.minKeepers) broken.push("a wicketkeeper");
    if (counts.openers < RULES.minOpeners) broken.push(`at least ${RULES.minOpeners} openers (has ${counts.openers})`);
    if (counts.middle < RULES.minMiddle) broken.push(`at least ${RULES.minMiddle} middle-order batters (has ${counts.middle})`);
    if (counts.overseas > RULES.maxOverseas) broken.push(`at most ${RULES.maxOverseas} overseas players (has ${counts.overseas})`);
    return { counts, broken };
}

/** season: a year, or "random". Returns null when the season isn't loaded. */
export async function getSeason(season) {
    const seasons = await loadSeasons();
    if (!seasons.size) return null;
    const s = season === "random"
        ? [...seasons.values()][Math.floor(Math.random() * seasons.size)]
        : seasons.get(Number(season));
    if (!s) return null;
    return { season: s.season, teams: teamsOf(s), players: s.players };
}

// ── XI -> model features ──
/** Batting/bowling strength of a drafted XI, exactly as team_strength.py scores a franchise. */
export function xiStrength(xi) {
    const batters = xi.filter(p => p.battingAvg > 0)
        .sort((a, b) => b.battingAvg - a.battingAvg).slice(0, 3);
    const bowlers = xi.filter(p => p.wickets > 0 && p.economy > 0)
        .sort((a, b) => b.wickets - a.wickets).slice(0, 3);
    const batAvg = batters.length ? mean(batters.map(p => p.battingAvg)) : IPL_AVG_BATTING_AVG;
    const econ = bowlers.length ? mean(bowlers.map(p => p.economy)) : IPL_AVG_ECONOMY;
    return {
        battingStr: clip01(batAvg / 60),
        bowlingStr: clip01((12 - econ) / 6),
        topBatters: batters.map(p => p.name),
        topBowlers: bowlers.map(p => p.name),
        topBattingAvg: +batAvg.toFixed(2),
        topBowlingEconomy: +econ.toFixed(2),
    };
}

/** Bilinear interpolation of P(XI wins) on a grid over [0,1] x [0,1]. */
function gridProb(grid, bat, bowl) {
    const n = grid.length - 1;
    const x = clip01(bat) * n, y = clip01(bowl) * n;
    const i = Math.min(Math.floor(x), n - 1), j = Math.min(Math.floor(y), n - 1);
    const fx = x - i, fy = y - j;
    return grid[i][j] * (1 - fx) * (1 - fy) + grid[i + 1][j] * fx * (1 - fy)
        + grid[i][j + 1] * (1 - fx) * fy + grid[i + 1][j + 1] * fx * fy;
}

/**
 * 14 fixtures with 7 at home and 7 away. Every opponent is played once; the
 * strongest opponents get a second leg (as many as 14 fixtures allow), so the
 * schedule is fixed for a season and doesn't vary between runs.
 */
function schedule(opponents) {
    const byStrength = [...opponents].sort((a, b) =>
        (b.battingStr + b.bowlingStr) - (a.battingStr + a.bowlingStr));
    const doubles = byStrength.slice(0, Math.max(0, MATCHES - opponents.length));
    const singles = byStrength.slice(doubles.length);
    const fixtures = [];
    for (const o of doubles) fixtures.push({ opp: o, home: true }, { opp: o, home: false });
    singles.forEach((o, k) => fixtures.push({ opp: o, home: k % 2 === 0 }));
    return fixtures.slice(0, MATCHES);
}

function fixtureProbs(fixtures, bat, bowl) {
    return fixtures.map(f => gridProb(f.home ? f.opp.gridHome : f.opp.gridAway, bat, bowl));
}

/** Exact P(wins = k) for independent fixtures (Poisson-binomial). */
function exactDistribution(probs) {
    let dist = [1];
    for (const p of probs) {
        const next = new Array(dist.length + 1).fill(0);
        dist.forEach((q, k) => { next[k] += q * (1 - p); next[k + 1] += q * p; });
        dist = next;
    }
    return dist;
}

const expectedWins = probs => probs.reduce((s, p) => s + p, 0);

export class UnbeatenError extends Error {}

/**
 * season:  the league season (its franchises are the 14 opponents)
 * players: [{ name, season }] - the playing 12, each with the season their stats come from
 */
export async function simulate({ season = LEAGUE_SEASON, players, sims = DEFAULT_SIMS }) {
    const seasons = await loadSeasons();
    const s = seasons.get(Number(season));
    if (!s) throw new UnbeatenError(`Season ${season} is not available`);
    const opponents = s.opponents;

    const picks = Array.isArray(players) ? players : [];
    if (picks.length !== SQUAD_SIZE || new Set(picks.map(p => playerKey(p?.name))).size !== SQUAD_SIZE) {
        throw new UnbeatenError(`Pick exactly ${SQUAD_SIZE} different players`);
    }
    const xi = [];
    for (const { name, season: from } of picks) {
        const player = seasons.get(Number(from))?.players.find(p => p.name === name);
        if (!player) throw new UnbeatenError(`${name} isn't in the IPL ${from} player pool`);
        xi.push({ ...player, season: Number(from) });
    }
    const { broken } = checkRules(xi);
    if (broken.length) throw new UnbeatenError(`Your 12 needs ${broken.join(", ")}`);

    const nSims = Math.max(1000, Math.min(MAX_SIMS, Math.round(Number(sims) || DEFAULT_SIMS)));
    const strength = xiStrength(xi);
    const fixtures = schedule(opponents);
    const probs = fixtureProbs(fixtures, strength.battingStr, strength.bowlingStr);

    // Monte Carlo over whole seasons
    const distribution = new Array(MATCHES + 1).fill(0);
    let sample = null;
    for (let sim = 0; sim < nSims; sim++) {
        let wins = 0;
        const results = sim === 0 ? [] : null;
        for (let m = 0; m < probs.length; m++) {
            const won = Math.random() < probs[m];
            if (won) wins++;
            results?.push(won);
        }
        distribution[wins]++;
        if (results) sample = results;
    }

    const exact = exactDistribution(probs);
    const exp = expectedWins(probs);
    const STEP = 0.05;
    const expAt = (bat, bowl) => expectedWins(fixtureProbs(fixtures, bat, bowl));

    return {
        season: s.season,
        totalSims: nSims,
        unbeatenPct: +(distribution[MATCHES] / nSims * 100).toFixed(3),
        exactUnbeatenPct: +(exact[MATCHES] * 100).toFixed(4),
        meanWins: +(distribution.reduce((acc, f, w) => acc + f * w, 0) / nSims).toFixed(2),
        expectedWins: +exp.toFixed(2),
        distribution,
        exactDistribution: exact.map(p => +(p * 100).toFixed(4)),
        sampleSeason: {
            wins: sample.filter(Boolean).length,
            losses: sample.filter(w => !w).length,
        },
        fixtures: fixtures.map((f, m) => ({
            match: m + 1,
            opponent: f.opp.team,
            opponentName: f.opp.teamName,
            venue: f.home ? "Home" : f.opp.homeVenue || "Away",
            home: f.home,
            winProb: +(probs[m] * 100).toFixed(1),
            sampleWon: sample[m],
            opponentBattingStr: f.opp.battingStr,
            opponentBowlingStr: f.opp.bowlingStr,
        })),
        xi: strength,
        // Expected-wins gain from a 0.05 lift in each strength feature: what to upgrade next
        sensitivity: {
            batting: +(expAt(strength.battingStr + STEP, strength.bowlingStr) - exp).toFixed(2),
            bowling: +(expAt(strength.battingStr, strength.bowlingStr + STEP) - exp).toFixed(2),
        },
        model: {
            name: "Stacking ensemble (5 models)",
            trainingSeasons: "2008-2026",
            version: s.modelVersion,
        },
    };
}
