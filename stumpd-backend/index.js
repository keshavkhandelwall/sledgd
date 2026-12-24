import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import webpush from "web-push";
import { getMlPrediction } from "./services/mlPredictor.js";
import { listSeasons, getSeason, spin, simulate, RULES, UnbeatenError } from "./services/unbeaten.js";
import { warmUp } from "./services/mlWorker.js";
import { scoreTexts, communityMood } from "./services/sentiment.js";
import { moderationFlag, REPORTS_TO_HIDE } from "./services/moderation.js";
import { makeInsights, toCsv } from "./services/insights.js";
import * as longshot from "./services/longshot.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });

// CORS_ORIGIN: comma-separated list of allowed frontends (unset = allow all, for local dev)
app.use(cors(process.env.CORS_ORIGIN ? { origin: process.env.CORS_ORIGIN.split(",").map(o => o.trim()) } : undefined));
app.use(express.json({ limit: "100kb" }));
app.use((err, req, res, next) => {   // unreadable body: answer in JSON like every other route
    if (err.type === "entity.parse.failed") return res.status(400).json({ success: false, error: "Invalid request body" });
    next(err);
});
app.set("trust proxy", 1);   // behind Render / Railway's proxy: rate-limit by the real client IP

// Routes that spend CricAPI hits or wipe data. In production set ADMIN_TOKEN
// and send it as the x-admin-token header; locally they stay open.
function requireAdmin(req, res, next) {
    const token = process.env.ADMIN_TOKEN;
    if (token ? req.get("x-admin-token") === token : process.env.NODE_ENV !== "production") return next();
    res.status(403).json({ error: "admin only" });
}

// ============================================================
// AUTH
// Login / signup hand out a signed token; every write that acts as a user reads
// the user from that token, never from the request body.
// ============================================================
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
if (!process.env.JWT_SECRET) console.warn("⚠️ JWT_SECRET not set — using a random one, so logins reset on every restart");
const TOKEN_TTL = "30d";

const signToken = user => jwt.sign({ sub: String(user._id), username: user.username }, JWT_SECRET, { expiresIn: TOKEN_TTL });

function readUser(req) {
    const header = req.get("authorization") || "";
    if (!header.startsWith("Bearer ")) return null;
    try {
        const { sub, username } = jwt.verify(header.slice(7), JWT_SECRET);
        return { id: sub, username };
    } catch {
        return null;
    }
}

function requireUser(req, res, next) {
    req.user = readUser(req);
    if (!req.user) return res.status(401).json({ success: false, error: "Please log in first" });
    next();
}

// Brute-force and spam protection, per IP
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false, message: { success: false, error: "Too many attempts. Try again in a few minutes." } });
const writeLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false, message: { success: false, error: "You're going too fast. Slow down a little." } });

// ============================================================
// CRICAPI QUOTA
// Every request to CricAPI costs one hit, and each key gets CRICAPI_DAILY_LIMIT
// hits a day (free plan: 100). Usage lives in Mongo so a restart or a sleeping
// free-tier host never forgets what it has spent; CricAPI's own info.hitsToday
// overrides our count whenever a response carries it.
// ============================================================
const API_KEYS = [process.env.CRICAPI_KEY_1, process.env.CRICAPI_KEY_2].filter(Boolean);
if (!API_KEYS.length) console.warn("⚠️ CRICAPI_KEY_1 / CRICAPI_KEY_2 not set — serving matches from DB only");
const CRICAPI_BASE = process.env.CRICAPI_BASE || "https://api.cricapi.com/v1";   // override only to test against a mock
const DAILY_LIMIT = Number(process.env.CRICAPI_DAILY_LIMIT) || 100;
const SAFETY_BUFFER = 5;   // hits per key never spent, in case our count drifts from CricAPI's

// CricAPI's quota day is assumed to roll over at 00:00 UTC
const quotaDay = () => new Date().toISOString().slice(0, 10);

function msToQuotaDayEnd() {
    const end = new Date();
    end.setUTCHours(24, 0, 0, 0);
    return end.getTime() - Date.now();
}

async function hitsToday(keyIndex) {
    const doc = await ApiUsage.findOne({ day: quotaDay(), keyIndex }).lean();
    return doc?.hits || 0;
}

async function hitsLeft() {
    let left = 0;
    for (let i = 0; i < API_KEYS.length; i++) left += Math.max(0, DAILY_LIMIT - SAFETY_BUFFER - await hitsToday(i));
    return left;
}

// First key that can still afford `cost` hits today, or null
async function pickKey(cost) {
    for (let i = 0; i < API_KEYS.length; i++) {
        if (await hitsToday(i) + cost <= DAILY_LIMIT - SAFETY_BUFFER) return i;
    }
    return null;
}

async function recordHits(keyIndex, hits, reportedHitsToday = 0) {
    const day = quotaDay();
    const doc = await ApiUsage.findOneAndUpdate({ day, keyIndex }, { $inc: { hits } }, { upsert: true, new: true });
    if (reportedHitsToday > doc.hits) await ApiUsage.updateOne({ day, keyIndex }, { $set: { hits: reportedHitsToday } });
    console.log(`📊 Key ${keyIndex + 1} used ${Math.max(doc.hits, reportedHitsToday)}/${DAILY_LIMIT} today`);
}

async function markKeyExhausted(keyIndex) {
    await ApiUsage.updateOne({ day: quotaDay(), keyIndex }, { $set: { hits: DAILY_LIMIT } }, { upsert: true });
    console.log(`❌ Key ${keyIndex + 1} refused by CricAPI — parked until tomorrow`);
}

// ============================================================
// SMART SCHEDULE
// Polls fast only while a match people follow is on, and spreads the day's
// remaining hits over that time:
//   hot  — an IPL / World Cup match is live or starts within 30 min → every 2+ min
//   warm — only international matches are live                       → every 15 min
//   idle — nothing on                                                → every 2 hours
// Idle costs ~24 hits a day; the rest of both keys' budget goes to hot ticks.
// ============================================================
const MIN_HOT_INTERVAL_MS = 2 * 60 * 1000;
const WARM_INTERVAL_MS = 15 * 60 * 1000;
const IDLE_INTERVAL_MS = 2 * 60 * 60 * 1000;
const HOT_HORIZON_MS = 5 * 60 * 60 * 1000;   // one T20 plus slack; doubleheaders slow down in the evening
const HOT_TICK_COST = 1.1;                    // currentMatches every tick, cricScore every 30 min
const CRICSCORE_EVERY_MS = 30 * 60 * 1000;
const FINISHED = /won|tied|no result|abandon|drawn|cancel/i;

// CricAPI's dateTimeGMT has no zone suffix ("2026-04-04T14:00:00")
const parseGMT = s => s ? new Date(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`) : null;

async function getSyncMode() {
    const live = await Match.find({ is_live: true, archiveOnly: { $ne: true } }, { category: 1 }).lean();
    if (live.some(m => m.category !== "international")) return "hot";
    const now = Date.now();
    const upcoming = await Match.find(
        { category: { $in: ["ipl", "worldcup"] }, is_live: false, archiveOnly: { $ne: true }, rawDate: { $ne: null } },
        { rawDate: 1, status: 1 }
    ).lean();
    const startingSoon = upcoming.some(m => {
        const start = parseGMT(m.rawDate)?.getTime();
        return start && start - now < 30 * 60 * 1000 && now - start < 15 * 60 * 1000 && !FINISHED.test(m.status || "");
    });
    if (startingSoon) return "hot";
    return live.length ? "warm" : "idle";
}

async function getSyncInterval(mode) {
    if (mode === "warm") return WARM_INTERVAL_MS;
    if (mode !== "hot") return IDLE_INTERVAL_MS;
    const dayLeft = msToQuotaDayEnd();
    const idleReserve = Math.ceil(dayLeft / IDLE_INTERVAL_MS) * 2;
    const budget = await hitsLeft() - idleReserve;
    if (budget <= 0) return IDLE_INTERVAL_MS;
    return Math.max(MIN_HOT_INTERVAL_MS, Math.ceil(Math.min(HOT_HORIZON_MS, dayLeft) * HOT_TICK_COST / budget));
}

// ============================================================
// MONGODB
// ============================================================
const mongoURI = process.env.MONGO_URI;
if (!mongoURI) throw new Error("MONGO_URI is not set in stumpd-backend/.env");
// Mongoose reconnects by itself once connected, but never retries a failed first
// attempt: without this loop one hiccup at start-up would leave the app down for good.
async function connectDatabase() {
    for (let waitMs = 2000; ; waitMs = Math.min(waitMs * 2, 30000)) {
        try {
            await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 10000 });
            console.log("✅ MongoDB Connected!");
            return startScheduler();
        } catch (err) {
            console.error(`❌ MongoDB: ${err.message} (retrying in ${waitMs / 1000}s)`);
            await mongoose.disconnect().catch(() => {});
            await new Promise(resolve => setTimeout(resolve, waitMs));
        }
    }
}
connectDatabase();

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
    rawDate: String,   // CricAPI dateTimeGMT; drives the "starting soon" check in getSyncMode
    lastUpdated: { type: Date, default: Date.now }
});
const Match = mongoose.model("Match", MatchSchema);

// CricAPI hits spent per key per quota day
const ApiUsageSchema = new mongoose.Schema({
    day: String, keyIndex: Number, hits: { type: Number, default: 0 },
});
ApiUsageSchema.index({ day: 1, keyIndex: 1 }, { unique: true });
const ApiUsage = mongoose.model("ApiUsage", ApiUsageSchema);

const SyncLogSchema = new mongoose.Schema({
    type: { type: String, unique: true },
    lastSync: { type: Date, default: null },
    lastCricScore: { type: Date, default: null },
    totalAPICalls: { type: Number, default: 0 },
    key1Calls: { type: Number, default: 0 },
    key2Calls: { type: Number, default: 0 },
});
const SyncLog = mongoose.model("SyncLog", SyncLogSchema);

// Fan Meter: one vote per voter per match. voterId is the user's id, or an
// anonymous id the browser keeps for guests. side is a position, not a team code.
const FanVoteSchema = new mongoose.Schema({
    matchId: String, voterId: String,
    side: { type: String, enum: ["team1", "tourist", "team2"] },
    updatedAt: { type: Date, default: Date.now },
});
FanVoteSchema.index({ matchId: 1, voterId: 1 }, { unique: true });

// Long Shot: the first result a player gets for each of the day's prompts, and how many people gave each answer.
// metres 0 = ran out of time
// Kept by the prompt's text, so changing the prompts can't leave a result against the wrong one.
const LongShotAnswerSchema = new mongoose.Schema({ voterId: String, day: Number, prompt: String, name: String, metres: Number }, { timestamps: true });
LongShotAnswerSchema.index({ voterId: 1, day: 1, prompt: 1 }, { unique: true });
const LongShotTallySchema = new mongoose.Schema({ _id: String, counts: Object });   // _id "day:prompt", counts { playerId: n }
const FanVote = mongoose.model("FanVote", FanVoteSchema);
const LongShotAnswer = mongoose.model("LongShotResult", LongShotAnswerSchema);
const LongShotTally = mongoose.model("LongShotTally", LongShotTallySchema);
// Beat Your Friend: a link to one day's over. The scores themselves are the players' LongShotResults.
const LongShotChallengeSchema = new mongoose.Schema({ code: String, day: Number, voterId: String, prompts: [String] }, { timestamps: true });
LongShotChallengeSchema.index({ code: 1 }, { unique: true });
LongShotChallengeSchema.index({ voterId: 1, day: 1 }, { unique: true });
const LongShotPlayerSchema = new mongoose.Schema({ code: String, voterId: String, name: String }, { timestamps: true });
LongShotPlayerSchema.index({ code: 1, voterId: 1 }, { unique: true });
const LongShotChallenge = mongoose.model("LongShotChallenge", LongShotChallengeSchema);
const LongShotPlayer = mongoose.model("LongShotPlayer", LongShotPlayerSchema);

// Match reminders: one browser push subscription per match it asked to be reminded about
const PushSubSchema = new mongoose.Schema({
    matchId: String, endpoint: String, subscription: Object, userId: String,
    notified: { type: Boolean, default: false }, createdAt: { type: Date, default: Date.now },
});
PushSubSchema.index({ matchId: 1, endpoint: 1 }, { unique: true });
const PushSub = mongoose.model("PushSub", PushSubSchema);

// Player ratings: one sheet per user per team per match ({ "Jasprit Bumrah": 9.4, ... })
const RatingSchema = new mongoose.Schema({
    matchId: { type: String, index: true }, userId: String, username: String, team: String,
    ratings: Object, createdAt: { type: Date, default: Date.now },
});
RatingSchema.index({ matchId: 1, userId: 1, team: 1 });
const Rating = mongoose.model("Rating", RatingSchema);

// ── User Schema ───────────────────────────────────────────────────────────────
const UserSchema = new mongoose.Schema({
    identifier: { type: String, unique: true, required: true }, // email or phone
    username: { type: String, unique: true, required: true },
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
    userId: String,
    // Moderation: hidden reviews are left out of every public list
    reports: { type: [String], default: [] },
    hidden: { type: Boolean, default: false },
    flagReason: String,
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
const ALL_ENDPOINTS = ["currentMatches", "cricScore"];
let syncInFlight = null;

// Concurrent callers (scheduler, on-demand, admin) share one fetch
function fetchFromAPIAndStore(endpoints = ALL_ENDPOINTS) {
    syncInFlight ??= doFetchAndStore(endpoints).finally(() => { syncInFlight = null; });
    return syncInFlight;
}

async function doFetchAndStore(endpoints) {
    const keyIndex = await pickKey(endpoints.length);
    if (keyIndex === null) {
        console.log("⚠️ CricAPI quota used up for today — serving from DB only");
        return false;
    }
    const key = API_KEYS[keyIndex];
    console.log(`🌐 Fetching CricAPI ${endpoints.join(" + ")} (Key ${keyIndex + 1})`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const [j1, j2] = await Promise.all(ALL_ENDPOINTS.map(ep => endpoints.includes(ep)
            ? fetch(`${CRICAPI_BASE}/${ep}?apikey=${key}${ep === "currentMatches" ? "&offset=0" : ""}`, { signal: controller.signal }).then(r => r.json())
            : { status: "skipped", data: [] }));
        clearTimeout(timer);
        const replies = [j1, j2].filter(j => j.status !== "skipped");

        const refused = replies.find(j => j.status === "failure");
        if (refused) {
            console.log(`⚠️ CricAPI refused Key ${keyIndex + 1}: ${refused.reason || refused.error || "no reason given"}`);
            await markKeyExhausted(keyIndex);
            return doFetchAndStore(endpoints);
        }

        await recordHits(keyIndex, endpoints.length, Math.max(...replies.map(j => j.info?.hitsToday || 0)));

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

        // Matches that drop out of the API feed mid-game would stay "live" forever (and keep the scheduler hot)
        const staleBefore = hours => new Date(Date.now() - hours * 60 * 60 * 1000);
        await Match.updateMany({ category: "international", is_live: true, lastUpdated: { $lt: staleBefore(6) } }, { $set: { is_live: false } });
        await Match.updateMany({ category: { $in: ["ipl", "worldcup"] }, is_live: true, lastUpdated: { $lt: staleBefore(1.5) } }, { $set: { is_live: false } });

        await SyncLog.findOneAndUpdate(
            { type: "currentMatches" },
            {
                $set: { lastSync: new Date(), ...(endpoints.includes("cricScore") ? { lastCricScore: new Date() } : {}) },
                $inc: { totalAPICalls: endpoints.length, [keyIndex === 0 ? "key1Calls" : "key2Calls"]: endpoints.length },
            },
            { upsert: true }
        );
        const log = await SyncLog.findOne({ type: "currentMatches" });
        console.log(`✅ DB synced | Total API calls: ${log?.totalAPICalls}`);
        return true;
    } catch (err) {
        clearTimeout(timer);
        console.error("❌ Fetch error:", err.message);
        await recordHits(keyIndex, endpoints.length).catch(() => {});   // the request may still have counted
        return false;
    }
}

// ── Main scheduler loop ───────────────────────────────────────────────────────
// Every tick re-reads the DB to decide hot / warm / idle, so the pace follows
// the fixture list rather than a fixed clock window. All users are served from
// Mongo; only this loop (and the admin routes) ever call CricAPI.
let schedulerTimer = null;
const schedulerState = { mode: "idle", nextAt: 0 };

async function runScheduler() {
    clearTimeout(schedulerTimer);
    let mode = "idle";
    try {
        mode = await getSyncMode();
        const log = await SyncLog.findOne({ type: "currentMatches" }).lean();
        const fixturesStale = !log?.lastCricScore || Date.now() - new Date(log.lastCricScore).getTime() > CRICSCORE_EVERY_MS;
        await fetchFromAPIAndStore(mode === "idle" || fixturesStale ? ALL_ENDPOINTS : ["currentMatches"]);
        mode = await getSyncMode();   // the fetch may have started or ended a match
    } catch (err) {
        console.error("❌ Scheduler fetch error:", err);
    }
    const interval = await getSyncInterval(mode).catch(() => IDLE_INTERVAL_MS);
    Object.assign(schedulerState, { mode, nextAt: Date.now() + interval });
    console.log(`⏰ [${mode}] next sync in ${Math.round(interval / 60000)} min — ${await hitsLeft().catch(() => "?")} hits left today`);
    schedulerTimer = setTimeout(runScheduler, interval);
}

// Called by user-facing routes: only kicks the loop if its timer has died
function syncMatchesIfStale() {
    if (schedulerState.nextAt && Date.now() > schedulerState.nextAt + 5 * 60 * 1000) {
        console.log("🔄 [on-demand] scheduler overdue — syncing");
        runScheduler().catch(console.error);
    }
    return Promise.resolve();
}

async function startScheduler() {
    // On boot: skip the first fetch if the DB is still fresh for the current mode
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });
        const interval = await getSyncInterval(await getSyncMode());
        const waitMs = log?.lastSync ? Math.max(0, interval - (Date.now() - new Date(log.lastSync).getTime())) : 0;
        if (waitMs > 0) {
            schedulerState.nextAt = Date.now() + waitMs;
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
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{8,15}$/;
const MAX_PASSWORD_BYTES = 72;   // bcrypt ignores everything after this

// Emails in lower case; phone numbers without spaces, dots, dashes or brackets
function normalizeIdentifier(raw) {
    const id = raw.trim().toLowerCase();
    const phone = id.replace(/[\s().-]/g, "");
    return PHONE_RE.test(phone) ? phone : id;
}

// Log the real cause, but never show database errors to the user
function authFailure(res, err) {
    console.error("❌ Auth:", err.message);
    res.status(503).json({ success: false, error: "Something went wrong on our side. Please try again." });
}

app.post("/api/auth/signup", authLimiter, async (req, res) => {
    try {
        const body = req.body ?? {};
        const identifier = normalizeIdentifier(String(body.identifier || ""));
        const username = String(body.username || "").trim().toLowerCase();
        const password = String(body.password || "");
        if (!identifier || !username || !password) return res.status(400).json({ success: false, error: "Missing required fields" });
        if (!EMAIL_RE.test(identifier) && !PHONE_RE.test(identifier)) return res.status(400).json({ success: false, error: "Enter a valid email or phone number" });
        if (!USERNAME_RE.test(username)) return res.status(400).json({ success: false, error: "Username: 3–20 letters, numbers or underscores" });
        if (password.length < 6 || !password.trim()) return res.status(400).json({ success: false, error: "Password must be at least 6 characters" });
        if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) return res.status(400).json({ success: false, error: `Password can be at most ${MAX_PASSWORD_BYTES} characters` });
        if (await User.exists({ identifier })) return res.status(400).json({ success: false, error: "Identifier already registered" });
        if (await User.exists({ username })) return res.status(400).json({ success: false, error: "That username is taken" });
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await new User({ identifier, username, password: hashedPassword }).save();
        res.json({ success: true, token: signToken(user), user: { id: user._id, username: user.username } });
    } catch (err) {
        // Two signups at the same moment both pass the checks above; the unique index stops the second
        if (err.code === 11000) return res.status(400).json({ success: false, error: err.keyPattern?.username ? "That username is taken" : "Identifier already registered" });
        authFailure(res, err);
    }
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
    try {
        const body = req.body ?? {};
        const identifier = String(body.identifier || "").trim();
        const password = String(body.password || "");
        if (!identifier || !password) return res.status(400).json({ success: false, error: "Missing required fields" });
        // Accounts made before identifiers were normalised are still found
        const user = await User.findOne({ identifier: { $in: [identifier, identifier.toLowerCase(), normalizeIdentifier(identifier)] } });
        if (!user || !(await bcrypt.compare(password, user.password))) return res.status(400).json({ success: false, error: "Invalid credentials" });
        res.json({ success: true, token: signToken(user), user: { id: user._id, username: user.username } });
    } catch (err) {
        authFailure(res, err);
    }
});

// Lets the app check a stored token is still valid
app.get("/api/auth/me", requireUser, (req, res) => res.json({ success: true, user: req.user }));

// ============================================================
// ROUTES — MATCHES
// ============================================================

function toMatchCard(m) {
    return {
        id: m.matchId, name: m.name, team1: m.team1, team2: m.team2,
        team1_full: m.team1_full, team2_full: m.team2_full,
        venue: m.venue, date: m.date, is_live: isReallyLive(m, Date.now()),
        team1_score: m.team1_score, team2_score: m.team2_score,
        status: m.status, series: m.series, matchType: m.matchType,
    };
}

// A fixture whose day has passed without a score or result ever reaching us (the sync was
// asleep, or CricAPI dropped it). Listing it as "upcoming" would be wrong.
function isLostFixture(m, now) {
    if (isReallyLive(m, now) || FINISHED.test(m.status || "") || /\d/.test(m.team1_score || "")) return false;
    const start = (parseGMT(m.rawDate) ?? new Date(m.date)).getTime();
    return start < now - 24 * 60 * 60 * 1000;
}

app.get("/api/match-centre/international", async (req, res) => {
    try {
        syncMatchesIfStale().catch(console.error);
        const now = Date.now();
        const matches = (await Match.find({ category: "international" }).lean()).filter(m => !isLostFixture(m, now));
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

// Home page = what's on now: matches live, from the last week or in the next two.
// IPL / World Cup come first; in their off-season the current international
// matches fill in, so the page never shows months-old games.
const HOME_PAST_MS = 7 * 24 * 60 * 60 * 1000;
const HOME_FUTURE_MS = 14 * 24 * 60 * 60 * 1000;

// A match nobody has updated for a while is not really live any more
function isReallyLive(m, now) {
    const staleAfter = (m.category === "international" ? 6 : 1.5) * 60 * 60 * 1000;
    return m.is_live === true && now - new Date(m.lastUpdated).getTime() < staleAfter;
}

function isCurrentMatch(m, now) {
    if (isReallyLive(m, now)) return true;
    const t = (parseGMT(m.rawDate) ?? new Date(m.date)).getTime();
    return !isNaN(t) && t > now - HOME_PAST_MS && t < now + HOME_FUTURE_MS;
}

app.get("/api/world-cup-matches", async (req, res) => {
    try {
        syncMatchesIfStale().catch(console.error);
        const now = Date.now();
        const current = (await Match.find({ archiveOnly: { $ne: true } }, { _id: 0, __v: 0 }).lean()).filter(m => isCurrentMatch(m, now));
        const featured = current.filter(m => m.category !== "international");
        res.json((featured.length ? featured : current).map(m => ({
            id: m.matchId, team1: m.team1, team2: m.team2,
            team1_full: m.team1_full, team2_full: m.team2_full,
            venue: m.venue, date: m.date, is_live: isReallyLive(m, now),
            team1_score: m.team1_score, team2_score: m.team2_score,
            status: m.status, series: m.series
        })));
    } catch (err) {
        console.error("❌", err.message);
        res.status(500).json({ error: "Could not load matches" });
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

        res.status(404).json({ success: false, error: "Match not found" });
    } catch {
        res.status(500).json({ success: false, error: "Could not load match" });
    }
});

// ── Fan Meter ─────────────────────────────────────────────────
async function fanMeterTally(matchId, voterId) {
    const [groups, mine] = await Promise.all([
        FanVote.aggregate([{ $match: { matchId } }, { $group: { _id: "$side", n: { $sum: 1 } } }]),
        voterId ? FanVote.findOne({ matchId, voterId }, { side: 1 }).lean() : null,
    ]);
    const counts = { team1: 0, tourist: 0, team2: 0 };
    groups.forEach(g => { if (g._id in counts) counts[g._id] = g.n; });
    return { success: true, counts, total: counts.team1 + counts.tourist + counts.team2, mine: mine?.side ?? null };
}

app.get("/api/fan-meter/:matchId", async (req, res) => {
    try {
        res.json(await fanMeterTally(req.params.matchId, req.query.voter));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post("/api/fan-meter/:matchId", writeLimiter, async (req, res) => {
    try {
        const { side } = req.body;
        // Logged-in fans vote as themselves; guests with the anonymous id their browser keeps
        const user = readUser(req);
        const voterId = user ? user.id : String(req.body.voterId || "").slice(0, 64);
        if (!voterId || !["team1", "tourist", "team2"].includes(side)) return res.status(400).json({ success: false, error: "voterId and a valid side are required" });
        await FanVote.findOneAndUpdate(
            { matchId: req.params.matchId, voterId },
            { side, updatedAt: new Date() },
            { upsert: true }
        );
        res.json(await fanMeterTally(req.params.matchId, voterId));
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Match reminders (web push) ────────────────────────────────
// Enabled when VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are set (npx web-push generate-vapid-keys).
const PUSH_ENABLED = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (PUSH_ENABLED) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@sledgd.example", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
} else {
    console.warn("⚠️ VAPID keys not set — match reminders are off");
}
const REMIND_BEFORE_MS = 15 * 60 * 1000;

app.get("/api/push/public-key", (req, res) => {
    if (!PUSH_ENABLED) return res.status(404).json({ success: false, error: "reminders are not configured" });
    res.json({ success: true, key: process.env.VAPID_PUBLIC_KEY });
});

app.post("/api/push/subscribe", writeLimiter, async (req, res) => {
    try {
        if (!PUSH_ENABLED) return res.status(404).json({ success: false, error: "reminders are not configured" });
        const { matchId, subscription } = req.body;
        if (!matchId || !subscription?.endpoint || !subscription?.keys) return res.status(400).json({ success: false, error: "matchId and subscription required" });
        await PushSub.findOneAndUpdate(
            { matchId, endpoint: subscription.endpoint },
            { matchId, endpoint: subscription.endpoint, subscription, userId: readUser(req)?.id, notified: false },
            { upsert: true }
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Runs every few minutes: notifies everyone waiting on a match that starts within 15 min (or has just gone live)
async function sendDueReminders() {
    if (!PUSH_ENABLED || mongoose.connection.readyState !== 1) return;
    const matchIds = await PushSub.distinct("matchId", { notified: false });
    if (!matchIds.length) return;
    const now = Date.now();
    const matches = await Match.find({ matchId: { $in: matchIds } }).lean();
    for (const m of matches) {
        const start = parseGMT(m.rawDate)?.getTime();
        const due = m.is_live || (start && start - now <= REMIND_BEFORE_MS && now - start < 3 * 60 * 60 * 1000);
        if (!due) continue;
        const payload = JSON.stringify({
            title: `${m.team1_full || m.team1} vs ${m.team2_full || m.team2}`,
            body: m.is_live ? "It's live now. Rate it as it happens." : "Starts in a few minutes. Get ready to rate it.",
            url: `/rate/${m.matchId}`,
            tag: `match-${m.matchId}`,
        });
        const subs = await PushSub.find({ matchId: m.matchId, notified: false }).lean();
        await Promise.all(subs.map(async s => {
            try {
                await webpush.sendNotification(s.subscription, payload);
                await PushSub.updateOne({ _id: s._id }, { $set: { notified: true } });
            } catch (err) {
                // 404 / 410: the browser dropped the subscription
                if (err.statusCode === 404 || err.statusCode === 410) await PushSub.deleteOne({ _id: s._id });
                else console.error("❌ Push failed:", err.statusCode || err.message);
            }
        }));
        console.log(`🔔 Sent ${subs.length} reminder(s) for ${m.name}`);
    }
}
setInterval(() => sendDueReminders().catch(err => console.error("❌ Reminders:", err.message)), 5 * 60 * 1000);

app.post("/api/save-ratings", writeLimiter, requireUser, async (req, res) => {
    try {
        const { matchId, team } = req.body;
        const ratings = Object.fromEntries(
            Object.entries(req.body.ratings || {})
                .filter(([name, v]) => typeof name === "string" && name.length <= 60 && typeof v === "number" && v > 0 && v <= 10)
                .slice(0, 30)
                .map(([name, v]) => [name, Math.round(v * 10) / 10])
        );
        if (!matchId || !Object.keys(ratings).length) return res.status(400).json({ success: false, error: "matchId and at least one rating required" });
        await Rating.findOneAndUpdate(
            { matchId, userId: req.user.id, team: team || "" },
            { matchId, userId: req.user.id, username: req.user.username, team: team || "", ratings, createdAt: new Date() },
            { upsert: true }
        );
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
            { $match: { matchId, hidden: { $ne: true } } },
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

// POST a new review (or update the user's existing one for this match)
app.post("/api/reviews/:matchId", writeLimiter, requireUser, async (req, res) => {
    try {
        const { matchId } = req.params;
        const { username, id: userId } = req.user;
        const { rating, comment, team } = req.body;
        if (!rating) return res.status(400).json({ success: false, error: "rating required" });
        if (rating < 1 || rating > 10) return res.status(400).json({ success: false, error: "rating must be 1-10" });

        const text = String(comment || "").trim().slice(0, 500);
        const [sentiment] = text ? (await scoreTexts([text])) || [] : [];
        const flagReason = moderationFlag(text);
        const fields = { rating, comment: text, team: team || "", sentiment, userId, createdAt: new Date(), hidden: !!flagReason, flagReason: flagReason || undefined };

        const existing = await Review.findOne({ matchId, username });
        const review = existing
            ? Object.assign(existing, fields, { reports: [] })
            : new Review({ matchId, username, ...fields });
        await review.save();
        res.json({
            success: true, review, updated: !!existing,
            held: !!flagReason,
            ...(flagReason ? { message: "Your review is being checked by a moderator before it appears." } : {}),
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Like / dislike toggle; liking removes a dislike and vice versa
async function reactToReview(req, res, list, other) {
    try {
        const { username } = req.user;
        const review = await Review.findById(req.params.reviewId);
        if (!review || review.hidden) return res.status(404).json({ success: false, error: "review not found" });

        const had = review[list].indexOf(username);
        if (had > -1) {
            review[list].splice(had, 1);
        } else {
            review[list].push(username);
            const otherIdx = review[other].indexOf(username);
            if (otherIdx > -1) review[other].splice(otherIdx, 1);
        }
        await review.save();
        res.json({ success: true, likes: review.likes.length, dislikes: review.dislikes.length, [list === "likes" ? "liked" : "disliked"]: had === -1 });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
}

app.post("/api/reviews/:matchId/:reviewId/like", writeLimiter, requireUser, (req, res) => reactToReview(req, res, "likes", "dislikes"));
app.post("/api/reviews/:matchId/:reviewId/dislike", writeLimiter, requireUser, (req, res) => reactToReview(req, res, "dislikes", "likes"));

// Report a review; enough reports from different users hide it until an admin decides
app.post("/api/reviews/:matchId/:reviewId/report", writeLimiter, requireUser, async (req, res) => {
    try {
        const { username } = req.user;
        const review = await Review.findById(req.params.reviewId);
        if (!review) return res.status(404).json({ success: false, error: "review not found" });
        if (review.username === username) return res.status(400).json({ success: false, error: "You can't report your own review" });
        if (!review.reports.includes(username)) review.reports.push(username);
        if (review.reports.length >= REPORTS_TO_HIDE && !review.hidden) {
            review.hidden = true;
            review.flagReason = `reported by ${review.reports.length} users`;
        }
        await review.save();
        res.json({ success: true, hidden: review.hidden });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// DELETE a review (only by the author)
app.delete("/api/reviews/:matchId/:reviewId", writeLimiter, requireUser, async (req, res) => {
    try {
        const review = await Review.findById(req.params.reviewId);
        if (!review) return res.status(404).json({ success: false, error: "not found" });
        if (review.username !== req.user.username) return res.status(403).json({ success: false, error: "not your review" });
        await review.deleteOne();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Moderation queue (admin) ──────────────────────────────────
app.get("/api/admin/reviews/flagged", requireAdmin, async (req, res) => {
    const reviews = await Review.find({ hidden: true }).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ success: true, reviews });
});

app.post("/api/admin/reviews/:reviewId/:action", requireAdmin, async (req, res) => {
    const { reviewId, action } = req.params;
    if (!["hide", "restore"].includes(action)) return res.status(400).json({ success: false, error: "action must be hide or restore" });
    const update = action === "hide"
        ? { $set: { hidden: true, flagReason: "hidden by admin" } }
        : { $set: { hidden: false, reports: [] }, $unset: { flagReason: 1 } };
    const review = await Review.findByIdAndUpdate(reviewId, update, { new: true });
    res.json({ success: !!review, review });
});

// ============================================================
// FAN PULSE
// Public dashboard data (aggregated, anonymous) and the partner API.
// Partner keys: PARTNER_API_KEYS=key1,key2 — sent as the x-api-key header.
// ============================================================
const insights = makeInsights({ User, Review, Rating, FanVote, Match });
const clampDays = (v, def, max) => Math.min(max, Math.max(1, parseInt(v) || def));

app.get("/api/insights/overview", async (req, res) => {
    try {
        res.json({ success: true, ...(await insights.overview(clampDays(req.query.days, 14, 90))) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/insights/match/:matchId", async (req, res) => {
    try {
        res.json({ success: true, ...(await insights.match(req.params.matchId)) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

const PARTNER_KEYS = (process.env.PARTNER_API_KEYS || "").split(",").map(k => k.trim()).filter(Boolean);
function requirePartner(req, res, next) {
    if (PARTNER_KEYS.includes(req.get("x-api-key"))) return next();
    res.status(401).json({ success: false, error: "A valid x-api-key header is required" });
}

app.get("/api/partner/v1/overview", requirePartner, async (req, res) => {
    try {
        res.json({ success: true, ...(await insights.overview(clampDays(req.query.days, 30, 365))) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get("/api/partner/v1/matches/:matchId", requirePartner, async (req, res) => {
    try {
        res.json({ success: true, ...(await insights.match(req.params.matchId)) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Weekly report: ?days=7&format=csv downloads a spreadsheet, otherwise JSON
app.get("/api/partner/v1/report", requirePartner, async (req, res) => {
    try {
        const days = clampDays(req.query.days, 7, 90);
        const report = await insights.report(days);
        if (req.query.format === "csv") {
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="sledgd-fan-pulse-${days}d-${new Date().toISOString().slice(0, 10)}.csv"`);
            return res.send(toCsv(report.matches));
        }
        res.json({ success: true, ...report });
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
            quota: {
                day: quotaDay(),
                keys: await Promise.all(API_KEYS.map(async (_, i) => `Key ${i + 1}: ${await hitsToday(i)}/${DAILY_LIMIT}`)),
                hitsLeftToday: await hitsLeft(),
            },
            scheduler: { mode: schedulerState.mode, nextSyncInMin: schedulerState.nextAt ? Math.max(0, Math.round((schedulerState.nextAt - Date.now()) / 60000)) : null },
            time: new Date().toISOString()
        });
    } catch (err) {
        res.json({ ok: false, error: err.message });
    }
});

app.post("/api/clean-db", requireAdmin, async (req, res) => {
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

app.get("/api/debug-matches", requireAdmin, async (req, res) => {
    try {
        const matches = await Match.find({}, { matchId: 1, name: 1, team1_full: 1, team2_full: 1, date: 1, is_live: 1, status: 1, series: 1, venue: 1, lastUpdated: 1 }).sort({ lastUpdated: -1 });
        res.json({ count: matches.length, matches });
    } catch (err) {
        res.json({ error: err.message });
    }
});

app.post("/api/force-sync", requireAdmin, async (req, res) => {
    const success = await fetchFromAPIAndStore();
    const log = await SyncLog.findOne({ type: "currentMatches" });
    res.json({ success, totalAPICalls: log?.totalAPICalls, key1: log?.key1Calls, key2: log?.key2Calls, hitsLeftToday: await hitsLeft() });
});

// Shows raw cricScore API response — all matches with filter status
app.get("/api/debug-raw", requireAdmin, async (req, res) => {
    const keyIndex = await pickKey(1);
    if (keyIndex === null) return res.json({ error: "CricAPI quota used up for today" });
    try {
        const r = await fetch(`${CRICAPI_BASE}/cricScore?apikey=${API_KEYS[keyIndex]}`);
        const json = await r.json();
        await recordHits(keyIndex, 1, json.info?.hitsToday);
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
            { $match: { hidden: { $ne: true } } },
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
            { $match: { hidden: { $ne: true } } },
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
            { $match: { username, hidden: { $ne: true } } },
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

// ── LONG SHOT ────────────────────────────────────────────────
// One over a day, six prompts; the rarer a right answer, the more it scores (services/longshot.js).
// Marked here so the answers never reach the browser. Without the database it still
// plays, scored on our estimates; results just aren't kept.
const longShotLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false, message: { success: false, error: "You're going too fast. Slow down a little." } });
const LONG_SHOT_MIN_ANSWERS = 20;   // below this, "x% of people said that" would mislead

/** The day asked for, today by default; null for a day that hasn't come or was before game 1 */
function longShotDay(value) {
    const today = longshot.dayNumber(), day = value === undefined || value === "" ? today : Number(value);
    return Number.isInteger(day) && day <= today && longshot.gameNumber(day) >= 1 ? day : null;
}
/** A logged-in user plays as themselves; a guest needs the random id kept in their browser */
function longShotVoter(req, guestId) {
    const user = readUser(req);
    if (user) return user.id;
    return typeof guestId === "string" && /^anon_[\w-]{6,60}$/.test(guestId) ? guestId : null;
}
const longShotStored = () => mongoose.connection.readyState === 1;
/** Today's over counts, with ten minutes' grace for one begun just before midnight */
const longShotLive = day => day === longshot.dayNumber() || day === longshot.dayNumber(Date.now() - 600_000);
/** The challenge behind a link, or null */
async function longShotChallenge(code) {
    if (typeof code !== "string" || !/^[\w-]{10}$/.test(code) || !longShotStored()) return null;
    return LongShotChallenge.findOne({ code }).lean();
}

app.get("/api/longshot", async (req, res) => {
    const day = longShotDay(req.query.day);
    if (day === null) return res.status(404).json({ success: false, error: "There is no game for that day" });
    const voterId = longShotVoter(req, req.query.voter), prompts = longshot.promptsFor(day);
    let answered = [], challenge = null;
    if (voterId && longShotStored()) {
        try {
            const counts = longShotLive(day) || (await longShotChallenge(req.query.c))?.day === day;
            challenge = (await LongShotChallenge.findOne({ voterId, day }).lean())?.code ?? null;
            if (counts)
            answered = (await LongShotAnswer.find({ voterId, day }).lean())
                .map(({ prompt, name, metres }) => ({ q: prompts.findIndex(p => p.text === prompt), name, metres })).filter(a => a.q !== -1);
        } catch (err) { console.error("Long Shot results not loaded:", err.message); }
    }
    res.json({
        success: true, day, number: longshot.gameNumber(day), today: longshot.gameNumber(longshot.dayNumber()), seconds: longshot.SECONDS,
        prompts: prompts.map(p => ({ text: p.text, type: p.type, answers: p.ids.length })), names: longshot.NAMES, answered, challenge,
    });
});

app.post("/api/longshot/answer", longShotLimiter, async (req, res) => {
    const { q, guess, voterId: guestId } = req.body || {};
    const day = longShotDay(req.body?.day);
    if (day === null) return res.status(404).json({ success: false, error: "There is no game for that day" });
    const prompt = Number.isInteger(q) ? longshot.promptsFor(day)[q] : null;
    if (!prompt || (guess !== null && typeof guess !== "string")) return res.status(400).json({ success: false, error: "A question and a guess are required" });

    // A null guess means time ran out
    const id = guess === null ? null : longshot.findAnswer(prompt, guess);
    if (guess !== null && !prompt.ids.includes(id)) {
        const reason = id === null ? "unknown" : longshot.cannotCheck(prompt, id) ?? "wrong";
        return res.json({ success: true, correct: false, reason, name: id === null ? null : longshot.ANSWERS[id].name });
    }

    // A challenge from an earlier day is kept too, but only the day's own answers move the distances
    const key = `${day}:${prompt.text}`, live = longShotLive(day) && longShotStored();
    let counts = {}, saved = null, kept = live;
    try {
        if (!live && req.body.challenge) kept = (await longShotChallenge(req.body.challenge))?.day === day;
        if (kept) counts = (await LongShotTally.findById(key).lean())?.counts ?? {};
    } catch (err) { console.error("Long Shot tally not loaded:", err.message); }
    let result = { name: id === null ? null : longshot.ANSWERS[id].name, metres: id === null ? 0 : longshot.metresFor(prompt, id, counts) };
    const voterId = longShotVoter(req, guestId);
    if (kept && voterId) {
        try {
            await LongShotAnswer.create({ voterId, day, prompt: prompt.text, ...result });
            if (live && id !== null) await LongShotTally.updateOne({ _id: key }, { $inc: { [`counts.${id}`]: 1 } }, { upsert: true });
        } catch (err) {
            // Already answered: the first result stands
            if (err.code === 11000) saved = await LongShotAnswer.findOne({ voterId, day, prompt: prompt.text }).lean().catch(() => null);
            else console.error("Long Shot result not saved:", err.message);
        }
    }
    if (saved) result = { name: saved.name, metres: saved.metres };
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const percent = id !== null && !saved && total >= LONG_SHOT_MIN_ANSWERS ? Math.round((100 * (counts[id] || 0)) / total) : null;
    res.json({ success: true, correct: result.metres > 0, ...result, percent });
});

// Beat Your Friend. Friends' names and distances show to anyone with the link; their answers only
// once you've finished the over yourself. Voter ids are never sent.
const LONG_SHOT_MAX_PLAYERS = 50;
const longShotName = name => (typeof name === "string" ? name.replace(/[\p{C}\s]+/gu, " ").trim() : "");
function longShotNameError(name) {
    if (!name || name.length > 20) return "Enter a name of up to 20 letters";
    return moderationFlag(name) ? "Please choose another name" : null;
}
async function longShotFinished(voterId, day, prompts) {
    const done = await LongShotAnswer.find({ voterId, day }).lean();
    return prompts.every(p => done.some(d => d.prompt === p));
}
async function longShotBoard(challenge, voterId) {
    const { code, day, prompts } = challenge;
    const players = await LongShotPlayer.find({ code }).lean();
    const results = await LongShotAnswer.find({ day, voterId: { $in: [...players.map(p => p.voterId), ...(voterId ? [voterId] : [])] } }).lean();
    const shotsOf = id => prompts.map(text => results.find(r => r.voterId === id && r.prompt === text) ?? null);
    const finished = !!voterId && shotsOf(voterId).every(Boolean);
    return {
        success: true, code, day, number: longshot.gameNumber(day), finished, joined: players.some(p => p.voterId === voterId),
        // The prompts were changed after this link was made, so the same over can't be played any more
        playable: longshot.promptsFor(day).every((p, i) => p.text === prompts[i]),
        players: players.map(p => {
            const shots = shotsOf(p.voterId);
            return {
                name: p.name, host: p.voterId === challenge.voterId, you: p.voterId === voterId, total: shots.reduce((n, s) => n + (s?.metres ?? 0), 0),
                ...(finished ? { shots: shots.map(s => ({ name: s?.name ?? null, metres: s?.metres ?? 0 })) } : {}),
            };
        }).sort((a, b) => b.total - a.total),
    };
}
const longShotUnavailable = (res, err) => {
    console.error("Long Shot challenge failed:", err.message);
    res.status(503).json({ success: false, error: "Challenges aren't working right now. Try again in a minute." });
};

app.post("/api/longshot/challenge", writeLimiter, async (req, res) => {
    const day = longShotDay(req.body?.day), voterId = longShotVoter(req, req.body?.voterId), name = longShotName(req.body?.name);
    if (day === null || !voterId) return res.status(400).json({ success: false, error: "Finish an over first" });
    const nameError = longShotNameError(name);
    if (nameError) return res.status(400).json({ success: false, error: nameError });
    if (!longShotStored()) return longShotUnavailable(res, new Error("no database"));
    try {
        const prompts = longshot.promptsFor(day).map(p => p.text);
        if (!(await longShotFinished(voterId, day, prompts))) return res.status(409).json({ success: false, error: "We don't have your finished over, so there's nothing to beat yet" });
        let challenge = await LongShotChallenge.findOne({ voterId, day }).lean();
        if (!challenge) {
            try {
                challenge = (await LongShotChallenge.create({ code: crypto.randomBytes(8).toString("base64url").slice(0, 10), day, voterId, prompts })).toObject();
            } catch (err) {
                if (err.code !== 11000) throw err;
                challenge = await LongShotChallenge.findOne({ voterId, day }).lean();   // tapped twice
            }
        }
        await LongShotPlayer.create({ code: challenge.code, voterId, name }).catch(err => { if (err.code !== 11000) throw err; });
        res.json(await longShotBoard(challenge, voterId));
    } catch (err) { longShotUnavailable(res, err); }
});

app.get("/api/longshot/challenge/:code", async (req, res) => {
    if (!longShotStored()) return longShotUnavailable(res, new Error("no database"));
    try {
        const challenge = await longShotChallenge(req.params.code);
        if (!challenge) return res.status(404).json({ success: false, error: "That challenge link doesn't work. Ask your friend to send it again." });
        res.json(await longShotBoard(challenge, longShotVoter(req, req.query.voter)));
    } catch (err) { longShotUnavailable(res, err); }
});

app.post("/api/longshot/challenge/:code/join", writeLimiter, async (req, res) => {
    const voterId = longShotVoter(req, req.body?.voterId), name = longShotName(req.body?.name), nameError = longShotNameError(name);
    if (!voterId || nameError) return res.status(400).json({ success: false, error: nameError ?? "Finish the over first" });
    if (!longShotStored()) return longShotUnavailable(res, new Error("no database"));
    try {
        const challenge = await longShotChallenge(req.params.code);
        if (!challenge) return res.status(404).json({ success: false, error: "That challenge link doesn't work. Ask your friend to send it again." });
        if (!(await longShotFinished(voterId, challenge.day, challenge.prompts))) return res.status(409).json({ success: false, error: "Finish the over first" });
        const players = await LongShotPlayer.find({ code: challenge.code }).lean();
        if (!players.some(p => p.voterId === voterId)) {
            if (players.length >= LONG_SHOT_MAX_PLAYERS) return res.status(409).json({ success: false, error: "This challenge is full" });
            await LongShotPlayer.create({ code: challenge.code, voterId, name }).catch(err => { if (err.code !== 11000) throw err; });
        }
        res.json(await longShotBoard(challenge, voterId));
    } catch (err) { longShotUnavailable(res, err); }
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
