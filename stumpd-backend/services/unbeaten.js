/**
 * "14-0 Unbeaten" game mode.
 *
 * The user builds a playing 12 (XI + impact player) one pick at a time: every
 * pick spins a random franchise season (e.g. KKR 2014, SRH 2026), the user
 * takes one player from that squad (with that season's stats) and places them
 * in a batting-order slot. Squad rules: 4+ bowlers (bowlers or bowling
 * all-rounders), 1+ wicketkeeper, 2+ openers, 2+ middle-order batters, max 4
 * overseas. The 12 then plays a 14-match hypothetical IPL 2027 against the ten
 * current franchises at their latest squad strength.
 *
 * Win probabilities come live from the trained squad model (a logistic
 * regression on squad strength, venue and toss, trained on the same matches as
 * the main ensemble; see ml-pipeline/src/models/squad_model.py): this module
 * keeps ml-pipeline/unbeaten_worker.py running and sends it each drafted 12.
 * The worker turns the 12 into the model's squad-strength features (batting
 * average and strike rate weighted by batting order, with an out-of-position
 * penalty; bowling economy and strike rate) and returns P(win) against each
 * franchise, home and away. A Monte Carlo simulation then plays the season.
 */
import fs from "fs";
import path from "path";
import readline from "readline";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import MlPrediction from "../models/MlPrediction.js";

const MATCHES = 14;
const SQUAD_SIZE = 12;             // playing XI + impact player (slot 12)
export const LEAGUE_SEASON = 2027;
export const RULES = { minBowlers: 4, minKeepers: 1, minOpeners: 2, minMiddle: 2, maxOverseas: 4 };
const DEFAULT_SIMS = 10000;
const MAX_SIMS = 50000;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_DIR = path.resolve(__dirname, "..", "..", "ml-pipeline");
const POOLS_JSON = path.join(PIPELINE_DIR, "outputs", "results", "unbeaten_pools.json");

// ── Draft pools (cached: the docs only change when the loader is re-run) ──
let cache = { at: 0, seasons: null };
const CACHE_MS = 10 * 60 * 1000;

function poolsFromFile() {
    if (!fs.existsSync(POOLS_JSON)) return [];
    const data = JSON.parse(fs.readFileSync(POOLS_JSON, "utf8"));
    return data.seasons.map(s => ({ ...s, modelVersion: data.generated_at }));
}

async function loadSeasons() {
    if (cache.seasons && Date.now() - cache.at < CACHE_MS) return cache.seasons;
    let pools;
    try {
        pools = await MlPrediction.find({ kind: "season_pool" }).lean().maxTimeMS(8000);
    } catch (err) {
        console.warn("Unbeaten: MongoDB unavailable, reading pipeline output instead:", err.message);
    }
    // Fall back to the pipeline's JSON when MongoDB is unreachable or not loaded yet
    if (!pools?.length || !pools[0].teams?.length) pools = poolsFromFile();
    const seasons = new Map(pools.map(p => [p.season, {
        season: p.season, teams: p.teams, players: p.players, modelVersion: p.modelVersion,
    }]));
    cache = { at: Date.now(), seasons };
    return seasons;
}

export async function listSeasons() {
    const seasons = await loadSeasons();
    return [...seasons.values()]
        .sort((a, b) => a.season - b.season)
        .map(s => ({ season: s.season, teams: s.teams, playerCount: s.players.length }));
}

/** season: a year, or "random". Returns null when the season isn't loaded. */
export async function getSeason(season) {
    const seasons = await loadSeasons();
    if (!seasons.size) return null;
    const s = season === "random"
        ? [...seasons.values()][Math.floor(Math.random() * seasons.size)]
        : seasons.get(Number(season));
    if (!s) return null;
    return { season: s.season, teams: s.teams, players: s.players };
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
        const team = pick(s.teams);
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

// ── Live model scoring (ml-pipeline/unbeaten_worker.py) ──
function pythonBin() {
    if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
    const venv = process.platform === "win32"
        ? path.join(PIPELINE_DIR, ".venv", "Scripts", "python.exe")
        : path.join(PIPELINE_DIR, ".venv", "bin", "python");
    return fs.existsSync(venv) ? venv : "python";
}

let worker = null;   // { proc, ready: Promise, pending: Map<id, {resolve, reject}> }
let nextId = 1;

function startWorker() {
    const proc = spawn(pythonBin(), ["unbeaten_worker.py"], { cwd: PIPELINE_DIR, stdio: ["pipe", "pipe", "pipe"] });
    const pending = new Map();
    let markReady, failReady;
    const ready = new Promise((res, rej) => { markReady = res; failReady = rej; });
    ready.catch(() => {});
    proc.stderr.on("data", () => {});   // model loading progress; ignored
    readline.createInterface({ input: proc.stdout }).on("line", line => {
        let msg;
        try { msg = JSON.parse(line); } catch { return; }
        if (msg.ready) return markReady();
        const req = pending.get(msg.id);
        if (!req) return;
        pending.delete(msg.id);
        if (msg.error) req.reject(new Error(msg.error));
        else req.resolve(msg);
    });
    const fail = err => {
        failReady(err);
        for (const req of pending.values()) req.reject(err);
        pending.clear();
        if (worker?.proc === proc) worker = null;
    };
    proc.on("error", err => fail(new Error(`Couldn't start the model worker (${err.message})`)));
    proc.on("exit", code => fail(new Error(`Model worker exited (code ${code})`)));
    return { proc, ready, pending };
}

async function scoreSquad(picks) {
    if (!worker) worker = startWorker();
    const w = worker;
    await w.ready;
    const id = nextId++;
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { w.pending.delete(id); reject(new Error("Model worker timed out")); }, 30000);
        w.pending.set(id, {
            resolve: v => { clearTimeout(timer); resolve(v); },
            reject: e => { clearTimeout(timer); reject(e); },
        });
        w.proc.stdin.write(JSON.stringify({ id, picks }) + "\n");
    });
}

/** Start the model worker in the background so the first simulation is quick. */
export function warmUp() {
    if (!worker) worker = startWorker();
    worker.ready.catch(err => console.warn("Unbeaten model worker:", err.message));
}

// ── Season simulation ──
const strengthOf = o => o.batting_strength + o.batting_sr_strength + o.bowling_strength + o.bowling_sr_strength;

/**
 * 14 fixtures with 7 at home and 7 away. Every opponent is played once; the
 * strongest opponents get a second leg (as many as 14 fixtures allow).
 */
function schedule(opponents) {
    const byStrength = [...opponents].sort((a, b) => strengthOf(b) - strengthOf(a));
    const doubles = byStrength.slice(0, Math.max(0, MATCHES - opponents.length));
    const singles = byStrength.slice(doubles.length);
    const fixtures = [];
    for (const o of doubles) fixtures.push({ opp: o, home: true }, { opp: o, home: false });
    singles.forEach((o, k) => fixtures.push({ opp: o, home: k % 2 === 0 }));
    return fixtures.slice(0, MATCHES);
}

/** P(win) per fixture, from the worker's per-opponent home/away probabilities */
function fixtureProbs(fixtures, opponents, probs) {
    const byTeam = new Map(opponents.map((o, i) => [o.team, probs[i]]));
    return fixtures.map(f => byTeam.get(f.opp.team)[f.home ? "home" : "away"]);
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
 * players: [{ name, season, slot }] - the playing 12, each with the season their
 *          stats come from and their slot (1-11 batting order, 12 = impact player)
 */
export async function simulate({ players, sims = DEFAULT_SIMS }) {
    const seasons = await loadSeasons();
    const picks = Array.isArray(players) ? players : [];
    if (picks.length !== SQUAD_SIZE || new Set(picks.map(p => playerKey(p?.name))).size !== SQUAD_SIZE) {
        throw new UnbeatenError(`Pick exactly ${SQUAD_SIZE} different players`);
    }
    const slots = picks.map(p => Number(p.slot));
    if (new Set(slots).size !== SQUAD_SIZE || slots.some(s => !(s >= 1 && s <= SQUAD_SIZE))) {
        throw new UnbeatenError(`Each player needs a different slot from 1 to ${SQUAD_SIZE}`);
    }
    const xi = [];
    for (const { name, season: from, slot } of picks) {
        const player = seasons.get(Number(from))?.players.find(p => p.name === name);
        if (!player) throw new UnbeatenError(`${name} isn't in the IPL ${from} player pool`);
        xi.push({ ...player, season: Number(from), slot: Number(slot) });
    }
    const { broken } = checkRules(xi);
    if (broken.length) throw new UnbeatenError(`Your 12 needs ${broken.join(", ")}`);

    const scored = await scoreSquad(xi);
    const nSims = Math.max(1000, Math.min(MAX_SIMS, Math.round(Number(sims) || DEFAULT_SIMS)));
    const fixtures = schedule(scored.opponents);
    const probs = fixtureProbs(fixtures, scored.opponents, scored.probs);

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
    // Expected-wins gain if each strength feature were 0.05 higher: what to upgrade next
    const gain = key => +(expectedWins(fixtureProbs(fixtures, scored.opponents, scored.sensitivity[key])) - exp).toFixed(2);

    // Batters placed away from their usual position (their batting is penalised for it)
    const outOfPosition = xi
        .filter(p => p.slot <= 11 && p.role !== "Bowl" && p.battingPosition
            && Math.max(p.slot, 2) !== Math.max(p.battingPosition, 2))
        .map(p => ({ name: p.name, slot: p.slot, usual: p.battingPosition }));

    return {
        season: LEAGUE_SEASON,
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
        })),
        xi: {
            battingAvgStr: scored.xi.batting_strength,
            battingSrStr: scored.xi.batting_sr_strength,
            economyStr: scored.xi.bowling_strength,
            bowlingSrStr: scored.xi.bowling_sr_strength,
            battingAvg: +scored.xi.raw.batting_avg.toFixed(1),
            battingSr: +scored.xi.raw.batting_sr.toFixed(1),
            economy: +scored.xi.raw.economy.toFixed(2),
            bowlingSr: +scored.xi.raw.bowling_sr.toFixed(1),
            lineup: scored.xi.lineup,
            bowlers: scored.xi.bowlers,
            outOfPosition,
        },
        sensitivity: {
            battingAvg: gain("batting_strength"),
            battingSr: gain("batting_sr_strength"),
            economy: gain("bowling_strength"),
            bowlingSr: gain("bowling_sr_strength"),
        },
        model: {
            name: "Squad model (logistic regression)",
            trainingSeasons: "2008-2026",
            version: scored.model,
        },
    };
}
