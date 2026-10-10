import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";
import { getMlPrediction } from "./services/mlPredictor.js";
import { listSeasons, getSeason, spin, simulate, RULES, UnbeatenError } from "./services/unbeaten.js";
import { warmUp } from "./services/mlWorker.js";
import { scoreTexts, communityMood } from "./services/sentiment.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });

app.use(cors());
app.use(express.json());

// ============================================================
// API KEY ROTATION
// ============================================================
const API_KEYS = [
    process.env.CRICAPI_KEY_1 || "29a9da64-859a-456c-a4e4-3f162657583c",
    process.env.CRICAPI_KEY_2 || "897ca91d-2e9f-4e47-acf0-c0441f07de41",
];
const CRICAPI_BASE = "https://api.cricapi.com/v1";

const keyState = {
    current: 0,
    calls: [0, 0],
    exhausted: [false, false],
    resetAt: getTodayMidnight()
};

function getTodayMidnight() {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
}

function resetKeyStateIfNewDay() {
    if (Date.now() > keyState.resetAt) {
        console.log("🌅 New day — resetting API key counters");
        keyState.calls = [0, 0];
        keyState.exhausted = [false, false];
        keyState.current = 0;
        keyState.resetAt = getTodayMidnight();
    }
}

function getActiveKey() {
    resetKeyStateIfNewDay();
    if (!keyState.exhausted[keyState.current]) return API_KEYS[keyState.current];
    const other = keyState.current === 0 ? 1 : 0;
    if (!keyState.exhausted[other]) {
        console.log(`🔄 Key ${keyState.current + 1} exhausted — switching to Key ${other + 1}`);
        keyState.current = other;
        return API_KEYS[other];
    }
    console.log("⚠️ Both API keys exhausted for today — serving from DB only");
    return null;
}

function recordAPICall(success) {
    keyState.calls[keyState.current]++;
    const used = keyState.calls[keyState.current];
    console.log(`📊 Key ${keyState.current + 1} used ${used}/100 today`);
    if (used >= 95) {
        keyState.exhausted[keyState.current] = true;
        console.log(`⚠️ Key ${keyState.current + 1} marked exhausted (safety buffer)`);
    }
    if (!success) {
        keyState.exhausted[keyState.current] = true;
        console.log(`❌ Key ${keyState.current + 1} returned error — marking exhausted`);
    }
}

// ============================================================
// SMART SCHEDULE
// Peak window: 7:30 PM – 11:30 PM IST → fetch every 2 min
// Off-peak: rest of day              → fetch every 60 min
// Budget: ~120 peak + ~20 off-peak = ~140 calls/day (under 200)
// ============================================================
const PEAK_START_H = 19, PEAK_START_M = 30;  // 7:30 PM IST
const PEAK_END_H = 23, PEAK_END_M = 30;  // 11:30 PM IST
const PEAK_INTERVAL_MS = 2 * 60 * 1000;  // 2 min
const OFFPEAK_INTERVAL_MS = 60 * 60 * 1000;  // 60 min

function isInPeakWindow() {
    // Use IST (UTC+5:30)
    const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const h = now.getUTCHours(), m = now.getUTCMinutes();
    const minutes = h * 60 + m;
    const peakStart = PEAK_START_H * 60 + PEAK_START_M;
    const peakEnd = PEAK_END_H * 60 + PEAK_END_M;
    return minutes >= peakStart && minutes < peakEnd;
}

function getSyncInterval() {
    return isInPeakWindow() ? PEAK_INTERVAL_MS : OFFPEAK_INTERVAL_MS;
}

function getNextSyncMs(lastSync) {
    if (!lastSync) return 0;
    const interval = getSyncInterval();
    const elapsed = Date.now() - new Date(lastSync).getTime();
    return Math.max(0, interval - elapsed);
}

// ============================================================
// MONGODB
// ============================================================
const mongoURI = process.env.MONGO_URI;
if (!mongoURI) throw new Error("MONGO_URI is not set in stumpd-backend/.env");
mongoose.connect(mongoURI)
    .then(() => {
        console.log("✅ MongoDB Connected!");
        startScheduler();
    })
    .catch(err => console.error("❌ MongoDB:", err.message));

const MatchSchema = new mongoose.Schema({
    matchId: { type: String, unique: true, required: true },
    name: String,
    team1: String, team2: String,
    team1_full: String, team2_full: String,
    venue: String, date: String,
    is_live: Boolean,
    team1_score: String, team2_score: String,
    status: String, series: String,
    matchType: String,
    // "international" matches are only listed in the Match Centre, never on the home page.
    // archiveOnly: back-filled IPL 2026 matches (import_ipl_2026_season.js) — Match Centre only.
    category: String,
    seriesId: String,
    archiveOnly: Boolean,
    lastUpdated: { type: Date, default: Date.now }
});
const Match = mongoose.model("Match", MatchSchema);

const SyncLogSchema = new mongoose.Schema({
    type: { type: String, unique: true },
    lastSync: { type: Date, default: null },
    totalAPICalls: { type: Number, default: 0 },
    key1Calls: { type: Number, default: 0 },
    key2Calls: { type: Number, default: 0 },
});
const SyncLog = mongoose.model("SyncLog", SyncLogSchema);

const Rating = mongoose.model("Rating", new mongoose.Schema({
    matchId: String, ratings: Object, createdAt: { type: Date, default: Date.now }
}));

// ── User Schema ───────────────────────────────────────────────────────────────
const UserSchema = new mongoose.Schema({
    identifier: { type: String, unique: true, required: true }, // email or phone
    username: { type: String, required: true },
    password: { type: String, required: true },
    joinedAt: { type: Date, default: Date.now },
});
const User = mongoose.model("User", UserSchema);

// ── Review Schema ─────────────────────────────────────────────────────────────
const ReviewSchema = new mongoose.Schema({
    matchId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    rating: { type: Number, min: 1, max: 10, required: true },
    comment: { type: String, maxlength: 500, default: "" },
    team: { type: String, default: "" },
    likes: { type: [String], default: [] },
    dislikes: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now },
    // Comment sentiment from the cricket-adapted VADER model (services/sentiment.js)
    sentiment: {
        type: { label: String, compound: Number, pos: Number, neu: Number, neg: Number, model: String, _id: false },
        default: undefined,
    },
});
const Review = mongoose.model("Review", ReviewSchema);
const IplMatch = mongoose.model("IplMatch", new mongoose.Schema({
    matchId: { type: String, unique: true },
    date: String, venue: String, city: String,
    season: String, event: String,
    team1: String, team2: String,
    team1Score: String, team2Score: String,
    winner: String, winOutcome: String,
    tossWinner: String, tossDecision: String,
    playerOfMatch: String,
    topBatsman: { name: String, runs: Number, balls: Number, sr: Number },
    topBowler: { name: String, wickets: Number, runs: Number, overs: Number, economy: Number },
}));

const IplPlayer = mongoose.model("IplPlayer", new mongoose.Schema({
    name: { type: String, unique: true },
    bat: {
        matches: Number, innings: Number, runs: Number, balls: Number,
        fifties: Number, hundreds: Number, highScore: Number,
        runsInWins: Number, ballsInWins: Number, inningsInWins: Number,
        runsInLosses: Number, ballsInLosses: Number, inningsInLosses: Number,
    },
    bowl: {
        matches: Number, innings: Number, balls: Number, runs: Number, wickets: Number,
        bestWickets: Number, bestRuns: Number,
        wicketsInWins: Number, wicketsInLosses: Number,
        ballsInWins: Number, ballsInLosses: Number,
    },
    teams: [String],
}));

// ============================================================
// HELPERS
// ============================================================
function shortCode(name = "") {
    const map = {
        // International teams
        "india": "IND", "australia": "AUS", "england": "ENG", "pakistan": "PAK",
        "new zealand": "NZ", "south africa": "SA", "sri lanka": "SL",
        "west indies": "WI", "bangladesh": "BAN", "afghanistan": "AFG",
        "ireland": "IRE", "zimbabwe": "ZIM", "scotland": "SCO",
        "netherlands": "NED", "namibia": "NAM", "nepal": "NEP",
        "usa": "USA", "oman": "OMA", "canada": "CAN", "uganda": "UGA",
        // IPL franchises
        "mumbai indians": "MI", "chennai super kings": "CSK",
        "royal challengers bengaluru": "RCB",
        "royal challengers bangalore": "RCB",
        "royal challengers": "RCB", "kolkata knight riders": "KKR",
        "delhi capitals": "DC", "punjab kings": "PBKS",
        "rajasthan royals": "RR", "sunrisers hyderabad": "SRH",
        "lucknow super giants": "LSG", "gujarat titans": "GT",
    };
    const lower = name.toLowerCase().trim();
    // Exact names first, then franchises before countries — "mumbai indians" contains "india"
    if (map[lower]) return map[lower];
    const entries = Object.entries(map);
    const franchises = entries.slice(entries.findIndex(([k]) => k === "mumbai indians"));
    for (const [k, v] of [...franchises, ...entries]) if (lower.includes(k)) return v;
    return name.substring(0, 3).toUpperCase();
}

const T20_WC_KEYWORDS = [
    "t20 world cup", "t20i world cup", "icc men's t20",
    "icc t20 world cup", "world t20", "twenty20 world cup", "t20 wc"
];

const ICC_TEAMS = [
    "india", "australia", "england", "south africa", "pakistan", "new zealand",
    "sri lanka", "west indies", "bangladesh", "afghanistan", "ireland", "zimbabwe",
    "scotland", "netherlands", "namibia", "nepal", "oman", "usa", "canada", "uganda"
];

const IPL_TEAMS = [
    "mumbai indians", "chennai super kings", "royal challengers bengaluru",
    "royal challengers bangalore", "kolkata knight riders", "delhi capitals",
    "punjab kings", "rajasthan royals", "sunrisers hyderabad",
    "lucknow super giants", "gujarat titans"
];

// IPL 2026 series id (stable — won't change mid-season)
const IPL_SERIES_ID = "87c62aac-bc3c-4738-ab93-19da0690488f";

// T20 WC 2026 series id — update when known, or match by name
const T20WC_SERIES_ID = ""; // fill in once known

function isIPLMatch(name = "", seriesName = "", seriesId = "") {
    const ln = name.toLowerCase();
    const ls = seriesName.toLowerCase();
    if (seriesId === IPL_SERIES_ID) return true;
    if (ls.includes("indian premier league")) return true;
    // Match by team names in match name
    const teamCount = IPL_TEAMS.filter(t => ln.includes(t)).length;
    return teamCount >= 2;
}

function isT20WCMatch(name = "", seriesName = "", seriesId = "") {
    const ln = name.toLowerCase();
    const ls = seriesName.toLowerCase();
    if (T20WC_SERIES_ID && seriesId === T20WC_SERIES_ID) return true;
    // Must mention T20 World Cup 2026 and NOT be a qualifier/sub-regional/women/U19
    const isWC = (
        ls.includes("t20 world cup") ||
        ls.includes("icc men's t20") ||
        ls.includes("icc t20 world cup") ||
        ln.includes("t20 world cup")
    );
    if (!isWC) return false;
    const blocked = ["qualifier", "sub regional", "sub-regional", "women", "u19", "under-19", "u-19", "emerging"];
    if (blocked.some(b => ls.includes(b) || ln.includes(b))) return false;
    return true;
}

// Matches between national sides (incl. women's, A-team, U19, qualifiers).
// Stored with category "international" and shown only in the Match Centre.
const LEAGUE_KEYWORDS = /premier league|big bash|\bbbl\b|\bpsl\b|super league|sa20|caribbean|\bcpl\b|the hundred|t20 blast|vitality|super smash|ilt20|major league|\bmlc\b|lanka premier|\blpl\b|bangladesh premier|\bbpl\b|ranji|duleep|vijay hazare|syed mushtaq|county|sheffield shield|plunket|marsh cup|trophy.*domestic|\bt10\b/i;
const INTERNATIONAL_KEYWORDS = /tour of|world cup|asia cup|tri-?series|quadrangular|\bt20is?\b|\bodis?\b|test series|champions trophy|\bicc\b|world test championship|bilateral/i;

function isInternationalMatch(name = "", seriesName = "") {
    const text = `${seriesName} ${name}`;
    if (LEAGUE_KEYWORDS.test(text)) return false;
    return INTERNATIONAL_KEYWORDS.test(text);
}

function isRelevantMatch(name = "", type = "", seriesName = "", seriesId = "") {
    return isIPLMatch(name, seriesName, seriesId) || isT20WCMatch(name, seriesName, seriesId);
}

// ============================================================
// FETCH FROM CRICAPI — dual endpoint
// currentMatches: reliable live scores for ongoing matches
// cricScore: IPL fixtures for next 7 days
// ============================================================
async function fetchFromAPIAndStore() {
    const key = getActiveKey();
    if (!key) return false;
    console.log(`🌐 Fetching CricAPI (Key: ...${key.slice(-8)})`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const [r1, r2] = await Promise.all([
            fetch(`${CRICAPI_BASE}/currentMatches?apikey=${key}&offset=0`, { signal: controller.signal }),
            fetch(`${CRICAPI_BASE}/cricScore?apikey=${key}`, { signal: controller.signal }),
        ]);
        clearTimeout(timer);
        const [j1, j2] = await Promise.all([r1.json(), r2.json()]);

        if (j1.status === "failure" || j1.error?.includes("limit")) {
            console.log(`⚠️ Key ...${key.slice(-8)} quota exceeded`);
            recordAPICall(false);
            const otherKey = getActiveKey();
            if (!otherKey || otherKey === key) return false;
            return fetchFromAPIAndStore();
        }

        recordAPICall(true);

        // currentMatches: has real live scores — name, score[], matchStarted, matchEnded
        const fromCurrent = (j1.data || []).map(m => {
            // Extract team names from teamInfo first (most reliable), fallback to name split
            const teamInfo = m.teamInfo || [];
            const t1_full = teamInfo[0]?.name || (m.name || "").split(" vs ")[0]?.trim() || "TBD";
            const t2_full = teamInfo[1]?.name || (m.name || "").split(" vs ")[1]?.split(",")[0]?.trim() || "TBD";
            const isLive = m.matchStarted === true && m.matchEnded === false;
            const isDone = m.matchEnded === true;
            const s = m.score || [];

            // Map scores: inning name tells us which team batted
            // e.g. "Sunrisers Hyderabad Inning 1" → that's team score
            const t1Lower = t1_full.toLowerCase();
            const t2Lower = t2_full.toLowerCase();

            let score1 = "---", score2 = "---";
            const innings = s.map(inn => ({
                score: `${inn.r}/${inn.w} (${inn.o} ov)`,
                inning: (inn.inning || "").toLowerCase(),
            }));

            // Find which innings belong to which team. CricAPI sometimes labels a chase
            // "TeamA,TeamB Inning 1" — an innings naming both teams is never trusted.
            const namesBoth = i => i.inning.includes(t1Lower.substring(0, 6)) && i.inning.includes(t2Lower.substring(0, 6));
            const t1Innings = innings.filter(i => !namesBoth(i) && (
                i.inning.startsWith(t1Lower.substring(0, 6)) ||
                i.inning.includes(t1Lower.substring(0, 8))
            ));
            const t2Innings = innings.filter(i => !namesBoth(i) && (
                i.inning.startsWith(t2Lower.substring(0, 6)) ||
                i.inning.includes(t2Lower.substring(0, 8))
            ));
            // Limited-overs: an ambiguous second innings belongs to whoever didn't bat first
            if (innings.length === 2 && namesBoth(innings[1])) {
                if (t1Innings.length && !t2Innings.length) t2Innings.push(innings[1]);
                else if (t2Innings.length && !t1Innings.length) t1Innings.push(innings[1]);
            }

            if (t1Innings.length > 0) score1 = t1Innings[t1Innings.length - 1].score;
            else if (s[0]) score1 = `${s[0].r}/${s[0].w} (${s[0].o} ov)`;

            if (t2Innings.length > 0) score2 = t2Innings[t2Innings.length - 1].score;
            else if (s[1]) score2 = `${s[1].r}/${s[1].w} (${s[1].o} ov)`;

            if (isLive) {
                if (score1 === "---") score1 = "In Progress";
                if (score2 === "---") score2 = "Yet to bat";
            }

            return {
                id: m.id,
                name: m.name || `${t1_full} vs ${t2_full}`,
                t1_full, t2_full,
                series: m.series || "",
                seriesId: m.series_id || "",
                matchType: m.matchType || "t20",
                isLive, isDone,
                score1, score2,
                status: m.status || "",
                dateStr: m.dateTimeGMT || m.date || null,
                venue: m.venue || "TBA",
            };
        });

        // cricScore: has IPL fixtures for next 7 days — t1/t2/t1s/t2s/ms
        const fromCricScore = (j2.data || []).map(m => {
            const t1_full = (m.t1 || "TBD").replace(/\s*\[.*?\]\s*/g, "").trim();
            const t2_full = (m.t2 || "TBD").replace(/\s*\[.*?\]\s*/g, "").trim();
            const statusRaw = (m.status || "").trim();
            const isLive = m.ms === "live" && !statusRaw.toLowerCase().startsWith("match starts");
            const isDone = m.ms === "result";
            let score1 = m.t1s && m.t1s.trim() ? m.t1s.trim() : (isLive ? "In Progress" : "---");
            let score2 = m.t2s && m.t2s.trim() ? m.t2s.trim() : (isLive ? "Yet to bat" : "---");
            // Convert "Match starts at Apr 04, 14:00 GMT" → "Starts 7:30 PM IST · 4 Apr"
            let displayStatus = statusRaw;
            if (statusRaw.toLowerCase().startsWith("match starts at")) {
                try {
                    const gmt = statusRaw.match(/(\w+\s+\d+),\s*(\d+:\d+)\s*GMT/);
                    if (gmt) {
                        const d = new Date(`${gmt[1]} 2026 ${gmt[2]} GMT`);
                        const t = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
                        const dt = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
                        displayStatus = `Starts ${t} IST · ${dt}`;
                    }
                } catch (_) { }
            }
            return {
                id: m.id,
                name: m.name || `${t1_full} vs ${t2_full}`,
                t1_full, t2_full,
                series: m.series || "",
                seriesId: m.series_id || "",
                matchType: m.matchType || "t20",
                isLive, isDone,
                score1, score2,
                status: isLive ? statusRaw : isDone ? statusRaw : displayStatus,
                dateStr: m.dateTimeGMT || m.date || null,
                venue: m.venue || "TBA",
            };
        });

        // Merge — currentMatches wins for any duplicate (better live data)
        const seen = new Set();
        const merged = [];
        for (const m of [...fromCurrent, ...fromCricScore]) {
            if (!m.id || seen.has(m.id)) continue;
            seen.add(m.id);
            merged.push(m);
        }

        for (const m of merged) {
            m.category = isIPLMatch(m.name, m.series, m.seriesId) ? "ipl"
                : isRelevantMatch(m.name, m.matchType, m.series, m.seriesId) ? "worldcup"
                : isInternationalMatch(m.name, m.series) ? "international" : null;
        }
        for (const m of merged) {
            if (m.category !== "international") continue;
            // cricScore rows carry no series / real format: "A vs B, 3rd ODI, West Indies tour of India, 2026"
            const parts = (m.name || "").split(",");
            if (!m.series && parts.length > 2) m.series = parts.slice(2).join(",").trim();
            const desc = (parts[1] || "").toLowerCase();
            if (/\btest\b/.test(desc)) m.matchType = "test";
            else if (/\bodi\b/.test(desc)) m.matchType = "odi";
            else if (/warm-?up|days?\b/.test(desc) && m.matchType === "t20") m.matchType = "";
        }
        const relevant = merged.filter(m => m.category);
        const intlCount = relevant.filter(m => m.category === "international").length;
        console.log(`📊 ${merged.length} merged → ${relevant.length - intlCount} IPL/ICC + ${intlCount} international matches`);

        for (const m of relevant) {
            await Match.findOneAndUpdate(
                { matchId: m.id },
                {
                    matchId: m.id, name: m.name,
                    team1: shortCode(m.t1_full), team2: shortCode(m.t2_full),
                    team1_full: m.t1_full, team2_full: m.t2_full,
                    venue: m.venue,
                    date: m.dateStr ? new Date(m.dateStr).toDateString() : "TBD",
                    rawDate: m.dateStr || null,
                    is_live: m.isLive,
                    team1_score: m.score1,
                    team2_score: m.score2,
                    status: m.status || (m.isLive ? "In Progress" : m.isDone ? "Completed" : "Upcoming"),
                    series: m.series || "IPL/ICC Tournament",
                    matchType: m.matchType ?? "T20",
                    category: m.category,
                    ...(m.seriesId ? { seriesId: m.seriesId } : {}),
                    lastUpdated: new Date()
                },
                { upsert: true, new: true }
            );
        }

        // International matches that drop out of the API feed mid-game would stay "live" forever
        await Match.updateMany(
            { category: "international", is_live: true, lastUpdated: { $lt: new Date(Date.now() - 6 * 60 * 60 * 1000) } },
            { $set: { is_live: false } }
        );

        const keyIndex = API_KEYS.indexOf(key);
        await SyncLog.findOneAndUpdate(
            { type: "currentMatches" },
            { $set: { lastSync: new Date() }, $inc: { totalAPICalls: 1, ...(keyIndex === 0 ? { key1Calls: 1 } : { key2Calls: 1 }) } },
            { upsert: true }
        );
        const log = await SyncLog.findOne({ type: "currentMatches" });
        console.log(`✅ DB synced | Total API calls: ${log?.totalAPICalls}`);
        return true;
    } catch (err) {
        clearTimeout(timer);
        console.error("❌ Fetch error:", err.message);
        recordAPICall(false);
        return false;
    }
}

// One-shot check used by API routes (non-blocking, won't double-fire scheduler)
async function syncMatchesIfStale() {
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });
        if (!log?.lastSync) return; // scheduler handles first sync
        const elapsed = Date.now() - new Date(log.lastSync).getTime();
        const interval = getSyncInterval();
        if (elapsed > interval) {
            console.log(`🔄 [on-demand] stale by ${Math.round(elapsed / 60000)}min — syncing`);
            fetchFromAPIAndStore().catch(console.error);
        }
    } catch (err) {
        console.error("❌ Sync check error:", err.message);
    }
}

// ── Main scheduler loop ───────────────────────────────────────────────────────
// Fires immediately on boot, then schedules the next run dynamically
// so it always respects the current peak/off-peak interval.
let schedulerTimer = null;

async function runScheduler() {
    const peak = isInPeakWindow();
    const label = peak ? "🔴 PEAK (2 min)" : "🟡 OFF-PEAK (60 min)";
    console.log(`⏰ Scheduler tick [${label}] — ${new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}`);

    try {
        await fetchFromAPIAndStore();
    } catch (err) {
        console.error("❌ Scheduler fetch error:", err);
    }

    // Schedule next run at the correct interval for THAT future moment
    // Re-evaluate peak/off-peak at next tick so transitions are seamless
    const interval = getSyncInterval();
    console.log(`⏭  Next sync in ${Math.round(interval / 60000)} min`);
    schedulerTimer = setTimeout(runScheduler, interval);
}

async function startScheduler() {
    // On boot: check if we have a recent sync and skip the first fetch if fresh
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });
        const waitMs = getNextSyncMs(log?.lastSync ?? null);
        if (waitMs > 0) {
            console.log(`✅ DB is fresh — first sync in ${Math.round(waitMs / 60000)} min`);
            schedulerTimer = setTimeout(runScheduler, waitMs);
        } else {
            console.log("🔄 DB stale or empty — syncing immediately");
            runScheduler();
        }
    } catch {
        runScheduler(); // fallback: just start
    }
}

// ============================================================
// FALLBACK
// ============================================================
const FALLBACK = [
    { id: "f1", team1: "IND", team2: "PAK", team1_full: "India", team2_full: "Pakistan", venue: "Narendra Modi Stadium", date: "Jun 15, 2026", is_live: true, team1_score: "186/4 (20.0)", team2_score: "Yet to bat", status: "India innings in progress", series: "ICC T20 World Cup 2026" },
    { id: "f2", team1: "AUS", team2: "ENG", team1_full: "Australia", team2_full: "England", venue: "Eden Gardens", date: "Jun 18, 2026", is_live: false, team1_score: "201/5 (20.0)", team2_score: "195/8 (20.0)", status: "Australia won by 6 runs", series: "ICC T20 World Cup 2026" },
    { id: "f3", team1: "SA", team2: "NZ", team1_full: "South Africa", team2_full: "New Zealand", venue: "Wankhede Stadium", date: "Jun 19, 2026", is_live: false, team1_score: "178/5 (20.0)", team2_score: "161/8 (20.0)", status: "South Africa won by 17 runs", series: "ICC T20 World Cup 2026" }
];

// ============================================================
// ROUTES — AUTH
// ============================================================
app.post("/api/auth/signup", async (req, res) => {
    try {
        const { identifier, username, password } = req.body;
        if (!identifier || !username || !password) return res.status(400).json({ success: false, error: "Missing required fields" });
        const existing = await User.findOne({ identifier });
        if (existing) return res.status(400).json({ success: false, error: "Identifier already registered" });
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const user = await new User({ identifier, username, password: hashedPassword }).save();
        res.json({ success: true, user: { id: user._id, username: user.username } });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post("/api/auth/login", async (req, res) => {
    try {
        const { identifier, password } = req.body;
        if (!identifier || !password) return res.status(400).json({ success: false, error: "Missing required fields" });
        const user = await User.findOne({ identifier });
        if (!user) return res.status(400).json({ success: false, error: "Invalid credentials" });
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ success: false, error: "Invalid credentials" });
        res.json({ success: true, user: { id: user._id, username: user.username } });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================================
// ROUTES — MATCHES
// ============================================================
// Home page: IPL / World Cup only. International matches and the back-filled
// IPL 2026 archive are listed in the Match Centre (/api/match-centre/*).
const HOME_MATCH_FILTER = { category: { $ne: "international" }, archiveOnly: { $ne: true } };

function toMatchCard(m) {
    return {
        id: m.matchId, name: m.name, team1: m.team1, team2: m.team2,
        team1_full: m.team1_full, team2_full: m.team2_full,
        venue: m.venue, date: m.date, is_live: m.is_live,
        team1_score: m.team1_score, team2_score: m.team2_score,
        status: m.status, series: m.series, matchType: m.matchType,
    };
}

app.get("/api/match-centre/international", async (req, res) => {
    try {
        syncMatchesIfStale().catch(console.error);
        const matches = await Match.find({ category: "international" }).lean();
        res.json({ success: true, matches: matches.map(toMatchCard) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/match-centre/ipl-2026", async (req, res) => {
    try {
        const matches = await Match.find({
            $or: [{ seriesId: IPL_SERIES_ID }, { name: /Indian Premier League 2026/i }],
        }).lean();
        res.json({ success: true, matches: matches.map(toMatchCard) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/world-cup-matches", async (req, res) => {
    try {
        syncMatchesIfStale().catch(console.error);
        const matches = await Match.find(HOME_MATCH_FILTER, { _id: 0, __v: 0 }).sort({ is_live: -1, rawDate: -1, lastUpdated: -1 });
        if (matches.length > 0) {
            return res.json(matches.map(m => ({
                id: m.matchId, team1: m.team1, team2: m.team2,
                team1_full: m.team1_full, team2_full: m.team2_full,
                venue: m.venue, date: m.date, is_live: m.is_live,
                team1_score: m.team1_score, team2_score: m.team2_score,
                status: m.status, series: m.series
            })));
        }
        await fetchFromAPIAndStore();
        const retry = await Match.find(HOME_MATCH_FILTER, { _id: 0, __v: 0 });
        res.json(retry.length > 0 ? retry.map(m => ({ id: m.matchId, ...m.toObject() })) : FALLBACK);
    } catch (err) {
        console.error("❌", err.message);
        res.json(FALLBACK);
    }
});

app.get("/api/match/:id", async (req, res) => {
    const { id } = req.params;
    if (id.startsWith("f")) return res.json({ success: true, match: FALLBACK.find(f => f.id === id) || FALLBACK[0] });
    try {
        const m = await Match.findOne({ matchId: id });
        if (m) return res.json({ success: true, match: { id: m.matchId, team1: m.team1, team2: m.team2, team1_full: m.team1_full, team2_full: m.team2_full, venue: m.venue, date: m.date, is_live: m.is_live, team1_score: m.team1_score, team2_score: m.team2_score, status: m.status, series: m.series } });

        // Hardcoded outlier to prevent falling back to India vs Pakistan
        if (id === "937c08ca-c439-4ad0-9f17-6c6f6875076e") {
           return res.json({ success: true, match: { id, team1: "LSG", team2: "SRH", team1_full: "Lucknow Super Giants", team2_full: "Sunrisers Hyderabad", venue: "BRSABV Ekana Stadium, Lucknow", date: "Apr 05, 2026", is_live: false, team1_score: "165/4 (20.0)", team2_score: "167/0 (9.4)", status: "SRH won by 10 wickets", series: "IPL 2026" } });
        }

        res.json({ success: true, match: FALLBACK[0] });
    } catch {
        res.json({ success: true, match: FALLBACK[0] });
    }
});

app.post("/api/save-ratings", async (req, res) => {
    try {
        await new Rating(req.body).save();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================================
// ROUTES — REVIEWS
// ============================================================

// GET reviews for a match — ?sort=likes|recent
app.get("/api/reviews/:matchId", async (req, res) => {
    try {
        const { matchId } = req.params;
        const { sort = "likes" } = req.query;
        const reviews = await Review.aggregate([
            { $match: { matchId } },
            { $addFields: { likesCount: { $size: "$likes" }, dislikesCount: { $size: "$dislikes" } } },
            { $sort: sort === "recent" ? { createdAt: -1 } : { likesCount: -1, createdAt: -1 } },
        ]);

        // Score comments on read (VADER is fast), so reviews written before sentiment existed,
        // or while the worker was down, or before a lexicon update, all get current labels
        const commented = reviews.filter(r => r.comment?.trim());
        const scores = await scoreTexts(commented.map(r => r.comment));
        if (scores) {
            const changed = commented.filter((r, i) => {
                const was = r.sentiment;
                r.sentiment = scores[i];
                return was?.label !== r.sentiment.label || was?.compound !== r.sentiment.compound;
            });
            await Promise.all(changed.map(r => Review.updateOne({ _id: r._id }, { $set: { sentiment: r.sentiment } })));
        }

        res.json({ success: true, reviews, total: reviews.length, mood: communityMood(reviews) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST a new review (or update existing one for same user+match)
app.post("/api/reviews/:matchId", async (req, res) => {
    try {
        const { matchId } = req.params;
        const { username, rating, comment, team } = req.body;
        if (!username || !rating) return res.status(400).json({ success: false, error: "username and rating required" });
        if (rating < 1 || rating > 10) return res.status(400).json({ success: false, error: "rating must be 1-10" });

        const text = (comment || "").trim();
        const [sentiment] = text ? (await scoreTexts([text])) || [] : [];

        const existing = await Review.findOne({ matchId, username });
        if (existing) {
            existing.rating = rating;
            existing.comment = comment || "";
            existing.team = team || "";
            existing.sentiment = sentiment;
            existing.createdAt = new Date();
            await existing.save();
            return res.json({ success: true, review: existing, updated: true });
        }

        const review = await new Review({ matchId, username, rating, comment: comment || "", team: team || "", sentiment }).save();
        res.json({ success: true, review, updated: false });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST like a review (toggles — click again to unlike)
app.post("/api/reviews/:matchId/:reviewId/like", async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { username } = req.body;
        if (!username) return res.status(400).json({ success: false, error: "username required" });

        const review = await Review.findById(reviewId);
        if (!review) return res.status(404).json({ success: false, error: "review not found" });

        const likedIdx = review.likes.indexOf(username);
        const dislikedIdx = review.dislikes.indexOf(username);

        if (likedIdx > -1) {
            review.likes.splice(likedIdx, 1);           // unlike
        } else {
            review.likes.push(username);
            if (dislikedIdx > -1) review.dislikes.splice(dislikedIdx, 1); // remove dislike
        }

        await review.save();
        res.json({ success: true, likes: review.likes.length, dislikes: review.dislikes.length, liked: likedIdx === -1 });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST dislike a review (toggles)
app.post("/api/reviews/:matchId/:reviewId/dislike", async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { username } = req.body;
        if (!username) return res.status(400).json({ success: false, error: "username required" });

        const review = await Review.findById(reviewId);
        if (!review) return res.status(404).json({ success: false, error: "review not found" });

        const dislikedIdx = review.dislikes.indexOf(username);
        const likedIdx = review.likes.indexOf(username);

        if (dislikedIdx > -1) {
            review.dislikes.splice(dislikedIdx, 1);     // un-dislike
        } else {
            review.dislikes.push(username);
            if (likedIdx > -1) review.likes.splice(likedIdx, 1); // remove like
        }

        await review.save();
        res.json({ success: true, likes: review.likes.length, dislikes: review.dislikes.length, disliked: dislikedIdx === -1 });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// DELETE a review (only by the author)
app.delete("/api/reviews/:matchId/:reviewId", async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { username } = req.body;
        const review = await Review.findById(reviewId);
        if (!review) return res.status(404).json({ success: false, error: "not found" });
        if (review.username !== username) return res.status(403).json({ success: false, error: "not your review" });
        await review.deleteOne();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================================
// ROUTES — DEBUG / ADMIN
// ============================================================
app.get("/api/health", async (req, res) => {
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });
        const matchCount = await Match.countDocuments();
        const liveCount = await Match.countDocuments({ is_live: true });
        const reviewCount = await Review.countDocuments();
        const msSince = log?.lastSync ? Date.now() - new Date(log.lastSync).getTime() : null;
        res.json({
            ok: true,
            db: { totalMatches: matchCount, liveMatches: liveCount, totalReviews: reviewCount },
            sync: { lastSync: log?.lastSync || "never", minutesSinceSync: msSince ? Math.round(msSince / 60000) : null, totalAPICalls: log?.totalAPICalls || 0, key1Calls: log?.key1Calls || 0, key2Calls: log?.key2Calls || 0 },
            keyStatus: { key1: `used ${keyState.calls[0]}/100 today — ${keyState.exhausted[0] ? "❌ exhausted" : "✅ active"}`, key2: `used ${keyState.calls[1]}/100 today — ${keyState.exhausted[1] ? "❌ exhausted" : "✅ active"}`, currentKey: `Key ${keyState.current + 1}` },
            scheduler: { mode: isInPeakWindow() ? "🔴 PEAK — syncing every 2 min" : "🟡 OFF-PEAK — syncing every 60 min", nextIntervalMin: Math.round(getSyncInterval() / 60000), istTime: new Date(Date.now() + 5.5 * 60 * 60 * 1000).toUTCString() },
            time: new Date().toISOString()
        });
    } catch (err) {
        res.json({ ok: false, error: err.message });
    }
});

app.post("/api/clean-db", async (req, res) => {
    try {
        const before = await Match.countDocuments();
        await Match.deleteMany({});
        await SyncLog.deleteMany({});
        console.log(`🗑️ Wiped ${before} matches from DB`);
        const success = await fetchFromAPIAndStore();
        const after = await Match.countDocuments();
        const log = await SyncLog.findOne({ type: "currentMatches" });
        res.json({ success, wiped: before, freshMatches: after, totalAPICalls: log?.totalAPICalls });
    } catch (err) {
        res.json({ success: false, error: err.message });
    }
});

app.get("/api/debug-matches", async (req, res) => {
    try {
        const matches = await Match.find({}, { matchId: 1, name: 1, team1_full: 1, team2_full: 1, date: 1, is_live: 1, status: 1, series: 1, venue: 1, lastUpdated: 1 }).sort({ lastUpdated: -1 });
        res.json({ count: matches.length, matches });
    } catch (err) {
        res.json({ error: err.message });
    }
});

app.post("/api/force-sync", async (req, res) => {
    const success = await fetchFromAPIAndStore();
    const log = await SyncLog.findOne({ type: "currentMatches" });
    res.json({ success, totalAPICalls: log?.totalAPICalls, key1: log?.key1Calls, key2: log?.key2Calls });
});

// Shows raw cricScore API response — all matches with filter status
app.get("/api/debug-raw", async (req, res) => {
    const key = getActiveKey();
    if (!key) return res.json({ error: "All API keys exhausted" });
    try {
        const r = await fetch(`${CRICAPI_BASE}/cricScore?apikey=${key}`);
        const json = await r.json();
        recordAPICall(json.status === "success");
        const summary = (json.data || []).map(m => ({
            name: m.name, t1: m.t1, t2: m.t2,
            series: m.series, matchType: m.matchType,
            ms: m.ms, status: m.status,
            t1s: m.t1s, t2s: m.t2s,
            passesFilter: isRelevantMatch(m.name || "", m.matchType || "t20", m.series || "", m.series_id || ""),
        }));
        res.json({ total: summary.length, matches: summary });
    } catch (err) {
        res.json({ error: err.message });
    }
});

// ============================================================
// START
// ============================================================
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`🚀 Server on http://localhost:${PORT}`);
    warmUp();   // start the ML worker (Unbeaten + review sentiment) in the background
});

// ============================================================
// ROUTES — FEED
// ============================================================
app.get("/api/feed", async (req, res) => {
    try {
        const { sort = "recent" } = req.query;
        const reviews = await Review.aggregate([
            { $addFields: { likesCount: { $size: "$likes" }, dislikesCount: { $size: "$dislikes" } } },
            { $sort: sort === "recent" ? { createdAt: -1 } : { likesCount: -1, createdAt: -1 } },
            { $limit: 50 },
        ]);
        // Attach match names
        const matchIds = [...new Set(reviews.map(r => r.matchId))];

        // Parallel lookup across both Live and Historical collections
        const [liveMatches, histMatches] = await Promise.all([
            Match.find({ matchId: { $in: matchIds } }, { matchId: 1, name: 1 }),
            IplMatch.find({ matchId: { $in: matchIds } }, { matchId: 1, team1: 1, team2: 1, event: 1 })
        ]);

        const matchMap = {};
        liveMatches.forEach(m => matchMap[m.matchId] = m.name);
        histMatches.forEach(m => {
            if (!matchMap[m.matchId]) {
                const name = (m.team1 && m.team2) ? `${m.team1} vs ${m.team2}` : m.event;
                matchMap[m.matchId] = name || "Historical Match";
            }
        });

        // Reconcile with fallbacks for matches not in DB
        FALLBACK.forEach(f => {
            if (!matchMap[f.id]) matchMap[f.id] = (f.team1_full && f.team2_full) ? `${f.team1_full} vs ${f.team2_full}` : "Upcoming Match";
        });

        const withNames = reviews.map(r => {
            let name = matchMap[r.matchId] || r.matchId || "Unknown Match";
            const isStrange = (name.includes("-") && name.length > 15) || /^[a-z0-9]{20,}$/i.test(name) || name === "Unknown Match";
            if (isStrange) return null;
            return { ...r, matchName: name };
        }).filter(Boolean);
        res.json({ success: true, reviews: withNames });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================================
// ROUTES — RANKINGS
// ============================================================
app.get("/api/rankings/matches", async (req, res) => {
    try {
        const rankings = await Review.aggregate([
            { $group: { _id: "$matchId", avgRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
            { $sort: { avgRating: -1 } },
            { $limit: 20 },
        ]);
        const matchIds = rankings.map(r => r._id);

        // Parallel lookup across both Live and Historical collections
        const [liveMatches, histMatches] = await Promise.all([
            Match.find({ matchId: { $in: matchIds } }, { matchId: 1, name: 1 }),
            IplMatch.find({ matchId: { $in: matchIds } }, { matchId: 1, team1: 1, team2: 1, event: 1 })
        ]);

        const matchMap = {};
        liveMatches.forEach(m => matchMap[m.matchId] = m.name);
        histMatches.forEach(m => {
            if (!matchMap[m.matchId]) {
                const name = (m.team1 && m.team2) ? `${m.team1} vs ${m.team2}` : m.event;
                matchMap[m.matchId] = name || "Historical Match";
            }
        });

        // Reconcile with fallbacks for matches not in DB
        FALLBACK.forEach(f => {
            if (!matchMap[f.id]) matchMap[f.id] = (f.team1_full && f.team2_full) ? `${f.team1_full} vs ${f.team2_full}` : "Upcoming Match";
        });

        const result = rankings.map(r => {
            let name = matchMap[r._id] || r._id || "Unknown Match";

            // HARDCODE OUTLIER
            if (r._id === "937c08ca-c439-4ad0-9f17-6c6f6875076e") {
                name = "Lucknow Super Giants vs Sunrisers Hyderabad";
            } else {
                // AGGRESSIVE UUID/ID DETECTION
                const isStrange = (name.includes("-") && name.length > 15) || /^[a-z0-9]{20,}$/i.test(name) || name === "Unknown Match";
                if (isStrange) return null;
            }

            return {
                matchId: r._id,
                matchName: name,
                avgRating: Math.round(r.avgRating * 10) / 10,
                reviewCount: r.reviewCount,
            };
        }).filter(Boolean);
        res.json({ success: true, rankings: result });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/rankings/players", async (req, res) => {
    try {
        const ratings = await Rating.find({}, { ratings: 1, createdAt: 1 });
        const playerMap = {};
        ratings.forEach(doc => {
            Object.entries(doc.ratings || {}).forEach(([name, val]) => {
                const n = Number(val);
                if (n > 0) {
                    if (!playerMap[name]) playerMap[name] = { total: 0, count: 0, recent: [] };
                    playerMap[name].total += n;
                    playerMap[name].count++;
                    playerMap[name].recent.push(n);
                }
            });
        });
        const playerNames = Object.keys(playerMap);
        const playerDocs = await IplPlayer.find({ name: { $in: playerNames } }, { name: 1, teams: 1 });
        const teamLookup = Object.fromEntries(playerDocs.map(p => [p.name, p.teams[p.teams.length - 1] || "IPL"]));

        const result = Object.entries(playerMap)
            .map(([name, s]) => ({
                name,
                team: teamLookup[name] || "IPL",
                avgRating: Math.round((s.total / s.count) * 10) / 10,
                ratingCount: s.count,
                recentRatings: s.recent.slice(-5)
            }))
            .filter(p => p.ratingCount >= 1)
            .sort((a, b) => b.avgRating - a.avgRating)
            .slice(0, 30);

        // Fallback for empty DB
        if (result.length === 0) {
            return res.json({
                success: true, rankings: [
                    { name: "Virat Kohli", team: "RCB", avgRating: 9.8, ratingCount: 1420, recentRatings: [9, 10, 10, 9, 10] },
                    { name: "Rohit Sharma", team: "MI", avgRating: 9.5, ratingCount: 1180, recentRatings: [8, 9, 10, 10, 9] },
                    { name: "MS Dhoni", team: "CSK", avgRating: 9.9, ratingCount: 2500, recentRatings: [10, 10, 10, 10, 10] }
                ].sort((a, b) => b.avgRating - a.avgRating)
            });
        }

        res.json({ success: true, rankings: result });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================================
// ROUTES — USER PROFILES
// ============================================================
app.get("/api/users/:username", async (req, res) => {
    try {
        const { username } = req.params;
        const reviews = await Review.aggregate([
            { $match: { username } },
            { $addFields: { likesCount: { $size: "$likes" } } },
            { $sort: { createdAt: -1 } },
        ]);
        if (!reviews.length) return res.json({ success: false, error: "User not found" });

        // Attach match names
        const matchIds = [...new Set(reviews.map((r) => r.matchId))];
        const matches = await Match.find({ matchId: { $in: matchIds } }, { matchId: 1, name: 1 });
        const matchMap = Object.fromEntries(matches.map(m => [m.matchId, m.name]));
        const reviewsWithNames = reviews.map((r) => ({ ...r, matchName: matchMap[r.matchId] || "" }));

        const avgRating = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
        const favTeam = undefined; // stored client-side only

        res.json({
            success: true,
            profile: {
                username,
                reviewCount: reviews.length,
                matchCount: matchIds.length,
                avgRating: Math.round(avgRating * 10) / 10,
                joinedAt: reviews[reviews.length - 1].createdAt,
            },
            reviews: reviewsWithNames,
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});
app.get("/api/ipl/player/:name", async (req, res) => {
    try {
        const name = decodeURIComponent(req.params.name);
        // Case-insensitive search
        const player = await IplPlayer.findOne({ name: { $regex: new RegExp(`^${name}$`, "i") } });
        if (!player) return res.status(404).json({ success: false, error: "Player not found" });

        const bat = player.bat || {};
        const bowl = player.bowl || {};

        // ── Batting computed stats ──
        const batAvg = bat.innings > 0 ? (bat.runs / bat.innings).toFixed(2) : "0.00";
        const batSR = bat.balls > 0 ? ((bat.runs / bat.balls) * 100).toFixed(2) : "0.00";

        // Impact: SR in wins vs SR in losses
        const srInWins = bat.ballsInWins > 0 ? ((bat.runsInWins / bat.ballsInWins) * 100).toFixed(2) : "0.00";
        const srInLosses = bat.ballsInLosses > 0 ? ((bat.runsInLosses / bat.ballsInLosses) * 100).toFixed(2) : "0.00";
        const avgInWins = bat.inningsInWins > 0 ? (bat.runsInWins / bat.inningsInWins).toFixed(2) : "0.00";
        const avgInLosses = bat.inningsInLosses > 0 ? (bat.runsInLosses / bat.inningsInLosses).toFixed(2) : "0.00";

        // Net batting impact = avg in wins - avg in losses (positive = clutch player)
        const netBatImpact = (parseFloat(avgInWins) - parseFloat(avgInLosses)).toFixed(2);

        // Win contribution rate = innings in wins where they scored 25+ / total innings
        // (approximate from available data)
        const winContribRate = bat.innings > 0
            ? ((bat.inningsInWins / bat.innings) * 100).toFixed(1)
            : "0.0";

        // ── Bowling computed stats ──
        const bowlAvg = bowl.wickets > 0 ? (bowl.runs / bowl.wickets).toFixed(2) : "—";
        const bowlEcon = bowl.balls > 0 ? ((bowl.runs / bowl.balls) * 6).toFixed(2) : "—";
        const bowlSR = bowl.wickets > 0 ? (bowl.balls / bowl.wickets).toFixed(2) : "—";

        const econInWins = bowl.ballsInWins > 0 ? ((bowl.wicketsInWins / (bowl.ballsInWins / 6))).toFixed(2) : "0.00";
        const econInLosses = bowl.ballsInLosses > 0 ? ((bowl.wicketsInLosses / (bowl.ballsInLosses / 6))).toFixed(2) : "0.00";
        const netBowlImpact = (parseFloat(econInWins) - parseFloat(econInLosses)).toFixed(2);

        // ── Overall impact score (0–100) ──
        // Weighted: net bat impact + wickets in wins + SR differential
        const srDiff = parseFloat(srInWins) - parseFloat(srInLosses);
        const impactScore = Math.min(100, Math.max(0, Math.round(
            (parseFloat(netBatImpact) * 1.5) +
            (srDiff * 0.3) +
            (bowl.wicketsInWins * 2) +
            50  // base
        )));

        res.json({
            success: true,
            player: {
                name: player.name,
                teams: player.teams,
                // Batting
                batting: {
                    matches: bat.matches,
                    innings: bat.innings,
                    runs: bat.runs,
                    average: batAvg,
                    strikeRate: batSR,
                    fifties: bat.fifties,
                    hundreds: bat.hundreds,
                    highScore: bat.highScore,
                },
                // Bowling
                bowling: {
                    matches: bowl.matches,
                    innings: bowl.innings,
                    wickets: bowl.wickets,
                    average: bowlAvg,
                    economy: bowlEcon,
                    strikeRate: bowlSR,
                    bestFigures: `${bowl.bestWickets}/${bowl.bestRuns}`,
                },
                // Impact stats
                impact: {
                    impactScore,          // 0–100 overall score
                    winContribRate,       // % innings where team won
                    netBatImpact,         // avg runs in wins - avg runs in losses
                    srInWins,             // batting SR when team wins
                    srInLosses,           // batting SR when team loses
                    srDifferential: srDiff.toFixed(2),
                    netBowlImpact,        // wickets per over in wins vs losses diff
                    wicketsInWins: bowl.wicketsInWins,
                    wicketsInLosses: bowl.wicketsInLosses,
                },
            },
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/ipl/player/:name/matches ────────────────────────
// Match-by-match history where player was top performer
app.get("/api/ipl/player/:name/matches", async (req, res) => {
    try {
        const name = decodeURIComponent(req.params.name);
        const regex = new RegExp(name, "i");
        const matches = await IplMatch.find({
            $or: [
                { "topBatsman.name": regex },
                { "topBowler.name": regex },
                { playerOfMatch: regex },
            ]
        }).sort({ date: -1 }).limit(20);

        res.json({ success: true, matches });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/search/global?q=kohli ───────────────────────────
// Search for players, live matches, and historical matches
app.get("/api/search/global", async (req, res) => {
    try {
        const { q = "" } = req.query;
        if (q.length < 2) return res.json({ success: true, players: [], matches: [] });

        const regex = new RegExp(q, "i");

        const [players, matches, historical] = await Promise.all([
            IplPlayer.find({ name: regex }, { name: 1, teams: 1, _id: 0 }).limit(5),
            Match.find({
                $or: [
                    { name: regex },
                    { team1_full: regex },
                    { team2_full: regex },
                    { series: regex }
                ]
            }).limit(5),
            IplMatch.find({
                $or: [
                    { event: regex },
                    { team1: regex },
                    { team2: regex }
                ]
            }).limit(5)
        ]);

        // Merge matches and historical for frontend consumption
        const allMatches = [
            ...matches.map(m => ({ ...m.toObject(), type: "live", id: m.matchId })),
            ...historical.map(h => ({ ...h.toObject(), type: "historical", id: h.matchId, name: `${h.team1} vs ${h.team2}` }))
        ];

        res.json({ success: true, players, matches: allMatches });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/ipl/search?q=kohli ──────────────────────────────

// ── GET /api/ipl/match/:matchId ───────────────────────────────
// Full scorecard for a historical IPL match
app.get("/api/ipl/match/:matchId", async (req, res) => {
    try {
        const match = await IplMatch.findOne({ matchId: req.params.matchId });
        if (!match) return res.status(404).json({ success: false, error: "Match not found" });
        res.json({ success: true, match });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/ipl/highlights?date=2026-03-28 ──────────────────
// Top performers for a given date (for Highlights of the Day)
app.get("/api/ipl/highlights", async (req, res) => {
    try {
        const { date } = req.query;
        const query = date ? { date } : {};
        const matches = await IplMatch.find(query).sort({ date: -1 }).limit(5);
        if (!matches.length) return res.json({ success: true, highlights: [] });

        const highlights = matches.flatMap(m => {
            const h = [];
            if (m.topBatsman?.name) h.push({
                name: m.topBatsman.name,
                stat: `${m.topBatsman.runs} runs`,
                detail: `off ${m.topBatsman.balls} balls · SR ${m.topBatsman.sr}`,
                role: "Batsman",
                match: `${m.team1} vs ${m.team2}`,
            });
            if (m.topBowler?.name) h.push({
                name: m.topBowler.name,
                stat: `${m.topBowler.wickets}/${m.topBowler.runs}`,
                detail: `${m.topBowler.overs} overs · Econ ${m.topBowler.economy}`,
                role: "Bowler",
                match: `${m.team1} vs ${m.team2}`,
            });
            return h;
        });

        res.json({ success: true, highlights });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── GET /api/ipl/leaderboard ──────────────────────────────────
// Top 20 players by impact score
app.get("/api/ipl/leaderboard", async (req, res) => {
    try {
        const players = await IplPlayer.find(
            { "bat.innings": { $gte: 20 } }, // min 20 innings for meaningful stats
            { name: 1, teams: 1, bat: 1, bowl: 1 }
        ).limit(200);

        const ranked = players.map(p => {
            const srInWins = p.bat.ballsInWins > 0 ? (p.bat.runsInWins / p.bat.ballsInWins) * 100 : 0;
            const srInLosses = p.bat.ballsInLosses > 0 ? (p.bat.runsInLosses / p.bat.ballsInLosses) * 100 : 0;
            const avgInWins = p.bat.inningsInWins > 0 ? p.bat.runsInWins / p.bat.inningsInWins : 0;
            const avgInLosses = p.bat.inningsInLosses > 0 ? p.bat.runsInLosses / p.bat.inningsInLosses : 0;
            const netImpact = avgInWins - avgInLosses;
            const srDiff = srInWins - srInLosses;
            const impactScore = Math.min(100, Math.max(0, Math.round(
                (netImpact * 1.5) + (srDiff * 0.3) + (p.bowl.wicketsInWins * 2) + 50
            )));
            return {
                name: p.name,
                teams: p.teams,
                impactScore,
                runs: p.bat.runs,
                innings: p.bat.innings,
                average: p.bat.innings > 0 ? (p.bat.runs / p.bat.innings).toFixed(1) : 0,
                strikeRate: p.bat.balls > 0 ? ((p.bat.runs / p.bat.balls) * 100).toFixed(1) : 0,
                wickets: p.bowl.wickets,
                srDifferential: srDiff.toFixed(1),
                netImpact: netImpact.toFixed(1),
            };
        }).sort((a, b) => b.impactScore - a.impactScore).slice(0, 20);

        res.json({ success: true, leaderboard: ranked });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── 14-0 UNBEATEN ────────────────────────────────────────────
// Build a playing 12 one random franchise season at a time (e.g. KKR 2014),
// then simulate 14-match seasons with the trained model's win probabilities
// (services/unbeaten.js)
app.get("/api/unbeaten/spin", async (req, res) => {
    try {
        const exclude = String(req.query.exclude || "").split(",").map(s => s.trim()).filter(Boolean);
        const result = await spin(exclude);
        if (!result) return res.status(404).json({ success: false, error: "No squads loaded. Run: node load_ml_predictions.js" });
        res.json({ success: true, spin: result, rules: RULES });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/unbeaten/seasons", async (req, res) => {
    try {
        res.json({ success: true, seasons: await listSeasons() });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/unbeaten/season/:season", async (req, res) => {
    try {
        const season = await getSeason(req.params.season);
        if (!season) return res.status(404).json({ success: false, error: "Season not loaded. Run: node load_ml_predictions.js" });
        res.json({ success: true, season });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post("/api/unbeaten/simulate", async (req, res) => {
    try {
        const { players, sims } = req.body || {};
        res.json({ success: true, result: await simulate({ players, sims }) });
    } catch (err) {
        res.status(err instanceof UnbeatenError ? 400 : 500).json({ success: false, error: err.message });
    }
});

// ── GET /api/predict/:matchId ────────────────────────────────
// SLEDGD AI Predictor
// IPL franchise matches: trained ML model (ml_predictions, see services/mlPredictor.js)
// Other matches: fallback heuristic — 40% Recent Form (Last 10) | 40% H2H | 20% All-Time
app.get("/api/predict/:id", async (req, res) => {
    try {
        const { id } = req.params;
        let mData;
        if (id.startsWith("f")) {
            mData = FALLBACK.find(f => f.id === id);
        } else {
            mData = await Match.findOne({ $or: [{ matchId: id }, { _id: mongoose.Types.ObjectId.isValid(id) ? id : null }] });
        }

        if (!mData) {
            return res.json({ success: true, prediction: { team1: "TBD", team2: "TBD", t1Prob: 50, t2Prob: 50, insights: ["Wait for match to be finalized for prediction."] } });
        }

        const mlPrediction = await getMlPrediction(mData).catch(err => {
            console.error("ML prediction lookup failed:", err.message);
            return null;
        });
        if (mlPrediction) return res.json({ success: true, prediction: mlPrediction });

        const t1 = (mData.team1_full || mData.team1).toLowerCase().trim();
        const t2 = (mData.team2_full || mData.team2).toLowerCase().trim();

        // Mapping codes -> full names for better matching
        const codes = { "mi": "mumbai indians", "csk": "chennai super kings", "rcb": "royal challengers bengaluru", "kkr": "kolkata knight riders", "dc": "delhi capitals", "pbks": "punjab kings", "rr": "rajasthan royals", "srh": "sunrisers hyderabad", "lsg": "lucknow super giants", "gt": "gujarat titans" };
        const t1Full = codes[t1] || IPL_TEAMS.find(t => t1.includes(t)) || t1;
        const t2Full = codes[t2] || IPL_TEAMS.find(t => t2.includes(t)) || t2;

        // Use core team name for regex (e.g. "Mumbai Indians" -> "mumbai")
        const t1Q = t1Full.split(" ")[0] || t1Full;
        const t2Q = t2Full.split(" ")[0] || t2Full;

        const [h2h, t1Matches, t2Matches, t1Stat, t2Stat] = await Promise.all([
            IplMatch.find({ $or: [{ team1: { $regex: t1Q, $options: "i" }, team2: { $regex: t2Q, $options: "i" } }, { team1: { $regex: t2Q, $options: "i" }, team2: { $regex: t1Q, $options: "i" } }] }),
            IplMatch.find({ $or: [{ team1: { $regex: t1Q, $options: "i" } }, { team2: { $regex: t1Q, $options: "i" } }] }).sort({ date: -1 }).limit(10),
            IplMatch.find({ $or: [{ team1: { $regex: t2Q, $options: "i" } }, { team2: { $regex: t2Q, $options: "i" } }] }).sort({ date: -1 }).limit(10),
            IplMatch.countDocuments({ winner: { $regex: t1Q, $options: "i" } }),
            IplMatch.countDocuments({ winner: { $regex: t2Q, $options: "i" } })
        ]);

        const totalT1 = await IplMatch.countDocuments({ $or: [{ team1: { $regex: t1Q, $options: "i" } }, { team2: { $regex: t1Q, $options: "i" } }] });
        const totalT2 = await IplMatch.countDocuments({ $or: [{ team1: { $regex: t2Q, $options: "i" } }, { team2: { $regex: t2Q, $options: "i" } }] });

        const t1WinRate = totalT1 > 0 ? t1Stat / totalT1 : 0.5;
        const t2WinRate = totalT2 > 0 ? t2Stat / totalT2 : 0.5;

        const h2hCount = h2h.length;
        const recentH2HMatches = h2h.slice(-10);
        const recentH2HCount = recentH2HMatches.length;

        const t1RecentH2H = recentH2HCount > 0 ? recentH2HMatches.filter(m => m.winner && m.winner.toLowerCase().includes(t1Q)).length / recentH2HCount : 0.5;
        const t1AllTimeH2H = h2hCount > 0 ? h2h.filter(m => m.winner && m.winner.toLowerCase().includes(t1Q)).length / h2hCount : 0.5;

        const t1Form = t1Matches.length > 0 ? t1Matches.filter(m => m.winner && m.winner.toLowerCase().includes(t1Q)).length / t1Matches.length : 0.5;
        const t2Form = t2Matches.length > 0 ? t2Matches.filter(m => m.winner && m.winner.toLowerCase().includes(t2Q)).length / t2Matches.length : 0.5;

        // Weighting: 40% Recent H2H | 40% Recent Form | 20% All-Time H2H + Global Win Rate
        const weightH2H = (t1RecentH2H * 0.7) + (t1AllTimeH2H * 0.3); // Mix of recent and all-time H2H
        const p1 = (t1Form * 0.4) + (weightH2H * 0.4) + (t1WinRate * 0.2);
        const p2 = (t2Form * 0.4) + ((1 - weightH2H) * 0.4) + (t2WinRate * 0.2);

        const sum = p1 + p2;
        const finalT1 = Math.round((p1 / sum) * 100);

        const insights = [];
        if (recentH2HCount >= 5) {
            const t1Rewins = recentH2HMatches.filter(m => m.winner && m.winner.toLowerCase().includes(t1Q)).length;
            insights.push(`${mData.team1} won ${t1Rewins}/${recentH2HCount} of their last H2H encounters.`);
        } else if (h2hCount > 0) {
            insights.push(`${mData.team1} has won ${Math.round(t1AllTimeH2H * h2hCount)} matches against ${mData.team2} in H2H.`);
        }
        if (t1Form >= 0.6) insights.push(`${mData.team1} is in strong recent form.`);
        if (t2Form >= 0.6) insights.push(`${mData.team2} is looking dangerous lately.`);
        if (insights.length === 0) insights.push("Both teams are evenly matched historically.");

        res.json({
            success: true,
            prediction: {
                team1: mData.team1, team2: mData.team2,
                t1Prob: finalT1, t2Prob: 100 - finalT1,
                insights: insights.slice(0, 3)
            }
        });

    } catch (err) {
        res.json({ success: true, prediction: { team1: "MI", team2: "CSK", t1Prob: 50, t2Prob: 50, insights: ["Model calibration in progress..."] } });
    }
});
