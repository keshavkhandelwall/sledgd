import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });

app.use(cors());
app.use(express.json());

// ============================================================
// API KEY ROTATION — 2 keys = 200 requests/day
// ============================================================
const API_KEYS = [
    process.env.CRICAPI_KEY_1 || "29a9da64-859a-456c-a4e4-3f162657583c",
    process.env.CRICAPI_KEY_2 || "897ca91d-2e9f-4e47-acf0-c0441f07de41",
];
const CRICAPI_BASE = "https://api.cricapi.com/v1";

// Tracks which key to use + how many calls each has made today
const keyState = {
    current: 0,          // index into API_KEYS
    calls: [0, 0],       // calls made today per key
    exhausted: [false, false],  // true if key hit 100/day limit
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

    // Try current key
    if (!keyState.exhausted[keyState.current]) {
        return API_KEYS[keyState.current];
    }

    // Current key exhausted — try the other one
    const other = keyState.current === 0 ? 1 : 0;
    if (!keyState.exhausted[other]) {
        console.log(`🔄 Key ${keyState.current + 1} exhausted — switching to Key ${other + 1}`);
        keyState.current = other;
        return API_KEYS[other];
    }

    // Both exhausted
    console.log("⚠️ Both API keys exhausted for today — serving from DB only");
    return null;
}

function recordAPICall(success) {
    keyState.calls[keyState.current]++;
    const used = keyState.calls[keyState.current];
    console.log(`📊 Key ${keyState.current + 1} used ${used}/100 today`);

    // Mark exhausted at 95 to leave a 5-call safety buffer
    if (used >= 95) {
        keyState.exhausted[keyState.current] = true;
        console.log(`⚠️ Key ${keyState.current + 1} marked exhausted (safety buffer)`);
    }

    if (!success) {
        // If API returned an error (could be quota), mark as exhausted to be safe
        keyState.exhausted[keyState.current] = true;
        console.log(`❌ Key ${keyState.current + 1} returned error — marking exhausted`);
    }
}

// ============================================================
// STALE THRESHOLDS
// ============================================================
const LIVE_STALE_MS   = 30 * 60 * 1000;    // 30 min when live matches exist
const RESULT_STALE_MS = 6 * 60 * 60 * 1000; // 6 hours otherwise

// ============================================================
// MONGODB
// ============================================================
const mongoURI = process.env.MONGO_URI || "mongodb+srv://baldaati:Rj14zc1665@cluster0.o8dnnxm.mongodb.net/sledgd?retryWrites=true&w=majority";
mongoose.connect(mongoURI)
    .then(() => {
        console.log("✅ MongoDB Connected!");
        syncMatchesIfStale();
    })
    .catch(err => console.error("❌ MongoDB:", err.message));

const MatchSchema = new mongoose.Schema({
    matchId:     { type: String, unique: true, required: true },
    name:        String,
    team1:       String, team2: String,
    team1_full:  String, team2_full: String,
    venue:       String, date: String,
    is_live:     Boolean,
    team1_score: String, team2_score: String,
    status:      String, series: String,
    matchType:   String,
    lastUpdated: { type: Date, default: Date.now }
});
const Match = mongoose.model("Match", MatchSchema);

const SyncLogSchema = new mongoose.Schema({
    type:          { type: String, unique: true },
    lastSync:      { type: Date, default: null },
    totalAPICalls: { type: Number, default: 0 },
    key1Calls:     { type: Number, default: 0 },
    key2Calls:     { type: Number, default: 0 },
});
const SyncLog = mongoose.model("SyncLog", SyncLogSchema);

const Rating = mongoose.model("Rating", new mongoose.Schema({
    matchId: String, ratings: Object, createdAt: { type: Date, default: Date.now }
}));

// ============================================================
// HELPERS
// ============================================================
function shortCode(name = "") {
    const map = {
        "india": "IND", "australia": "AUS", "england": "ENG", "pakistan": "PAK",
        "new zealand": "NZ", "south africa": "SA", "sri lanka": "SL",
        "west indies": "WI", "bangladesh": "BAN", "afghanistan": "AFG",
        "ireland": "IRE", "zimbabwe": "ZIM", "scotland": "SCO",
        "netherlands": "NED", "namibia": "NAM", "nepal": "NEP",
        "usa": "USA", "oman": "OMA", "canada": "CAN", "uganda": "UGA"
    };
    const lower = name.toLowerCase().trim();
    for (const [k, v] of Object.entries(map)) if (lower.includes(k)) return v;
    return name.substring(0, 3).toUpperCase();
}

// Only show ICC Men's T20 World Cup 2026 matches
// CricAPI includes series name in match name like "India vs Pakistan, ICC Men's T20 World Cup 2026"
const T20_WC_KEYWORDS = [
    "t20 world cup",
    "t20i world cup", 
    "icc men's t20",
    "icc t20 world cup",
    "world t20",
    "twenty20 world cup",
    "t20 wc"
];

// Fallback: if series name not in match name, at least ensure it's a T20 between major nations
const ICC_TEAMS = [
    "india","australia","england","south africa","pakistan","new zealand",
    "sri lanka","west indies","bangladesh","afghanistan","ireland","zimbabwe",
    "scotland","netherlands","namibia","nepal","oman","usa","canada","uganda"
];

function isICCMensMatch(name = "", type = "", seriesName = "") {
    const lower = name.toLowerCase();
    const lowerSeries = (seriesName || "").toLowerCase();
    const combined = lower + " " + lowerSeries;

    // Must be T20 format
    if (type?.toLowerCase() !== "t20") return false;

    // Must NOT be women's or youth
    if (combined.includes("women") || combined.includes("u19") || 
        combined.includes("under-19") || combined.includes("t10") ||
        combined.includes("domestic") || combined.includes("provincial") ||
        combined.includes("super smash") || combined.includes("big bash") ||
        combined.includes("cpl") || combined.includes("ipl") ||
        combined.includes("bbl") || combined.includes("psl") ||
        combined.includes("sa20") || combined.includes("hundred") ||
        combined.includes("blast") || combined.includes("vitality") ||
        combined.includes("sheffield") || combined.includes("plunket") ||
        combined.includes("marsh") || combined.includes("ford trophy")) {
        return false;
    }

    // Prefer matches explicitly from T20 World Cup 2026
    const isWorldCup = T20_WC_KEYWORDS.some(k => combined.includes(k));
    if (isWorldCup) return true;

    // Fallback: international T20 between two ICC nations (no franchise/domestic)
    const teams = lower.split(" vs ");
    if (teams.length < 2) return false;
    const t1HasICCTeam = ICC_TEAMS.some(t => teams[0].includes(t));
    const t2HasICCTeam = ICC_TEAMS.some(t => teams[1].includes(t));
    return t1HasICCTeam && t2HasICCTeam;
}

// ============================================================
// FETCH FROM CRICAPI + STORE IN DB
// ============================================================
async function fetchFromAPIAndStore() {
    const key = getActiveKey();
    if (!key) return false; // Both keys exhausted

    console.log(`🌐 Fetching from CricAPI (Key: ...${key.slice(-8)})`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
        const res = await fetch(
            `${CRICAPI_BASE}/currentMatches?apikey=${key}&offset=0`,
            { signal: controller.signal }
        );
        clearTimeout(timer);
        const json = await res.json();

        // Detect quota exceeded
        if (json.status === "failure" || json.error?.includes("limit")) {
            console.log(`⚠️ Key ...${key.slice(-8)} quota exceeded`);
            recordAPICall(false);
            // Try with other key immediately
            const otherKey = getActiveKey();
            if (!otherKey || otherKey === key) return false;
            return fetchFromAPIAndStore();
        }

        if (json.status !== "success" || !json.data?.length) {
            console.log("⚠️ CricAPI returned no data");
            recordAPICall(false);
            return false;
        }

        recordAPICall(true);

        const iccMatches = json.data.filter(m => isICCMensMatch(m.name, m.matchType, m.series));
        console.log(`📊 ${json.data.length} total → ${iccMatches.length} ICC men's matches`);

        for (const m of iccMatches) {
            const teams = (m.name || "").split(" vs ");
            const t1 = teams[0]?.trim() || "TBD";
            const t2 = teams[1]?.trim().split(",")[0]?.trim() || "TBD";
            const scores = m.score || [];
            const t1s = scores[0];
            const t2s = scores[1];
            const isLive = m.matchStarted === true && m.matchEnded === false;

            await Match.findOneAndUpdate(
                { matchId: m.id },
                {
                    matchId:     m.id,
                    name:        m.name,
                    team1:       shortCode(t1),
                    team2:       shortCode(t2),
                    team1_full:  t1,
                    team2_full:  t2,
                    venue:       m.venue || "TBA",
                    date:        m.date ? new Date(m.date).toDateString() : "TBD",
                    rawDate:     m.date || null,
                    is_live:     isLive,
                    team1_score: t1s ? `${t1s.r}/${t1s.w} (${t1s.o} ov)` : (isLive ? "Yet to bat" : "---"),
                    team2_score: t2s ? `${t2s.r}/${t2s.w} (${t2s.o} ov)` : (isLive ? "Yet to bat" : "---"),
                    status:      m.status || (isLive ? "In Progress" : "Upcoming"),
                    series:      m.name || "ICC Tournament",
                    matchType:   m.matchType || "T20",
                    lastUpdated: new Date()
                },
                { upsert: true, new: true }
            );
        }

        // Update sync log
        const keyIndex = API_KEYS.indexOf(key);
        await SyncLog.findOneAndUpdate(
            { type: "currentMatches" },
            {
                $set:  { lastSync: new Date() },
                $inc:  {
                    totalAPICalls: 1,
                    ...(keyIndex === 0 ? { key1Calls: 1 } : { key2Calls: 1 })
                }
            },
            { upsert: true }
        );

        const log = await SyncLog.findOne({ type: "currentMatches" });
        console.log(`✅ DB synced | Total API calls: ${log?.totalAPICalls} (Key1: ${log?.key1Calls}, Key2: ${log?.key2Calls})`);
        return true;

    } catch (err) {
        clearTimeout(timer);
        console.error("❌ API fetch error:", err.message);
        recordAPICall(false);
        return false;
    }
}

// ============================================================
// SMART SYNC — only calls API when data is stale
// ============================================================
async function syncMatchesIfStale() {
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });

        if (!log?.lastSync) {
            console.log("🔄 First ever sync...");
            return fetchFromAPIAndStore();
        }

        const msSinceSync = Date.now() - new Date(log.lastSync).getTime();
        const hasLive = await Match.exists({ is_live: true });
        const threshold = hasLive ? LIVE_STALE_MS : RESULT_STALE_MS;

        if (msSinceSync > threshold) {
            console.log(`🔄 Stale by ${Math.round(msSinceSync / 60000)}min — syncing...`);
            return fetchFromAPIAndStore();
        }

        console.log(`✅ DB is fresh (${Math.round(msSinceSync / 60000)}min old) — no API call needed`);
        return true;
    } catch (err) {
        console.error("❌ Sync check error:", err.message);
        return false;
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
// ROUTES
// ============================================================

app.get("/api/world-cup-matches", async (req, res) => {
    try {
        // Trigger background sync check (non-blocking)
        syncMatchesIfStale().catch(console.error);

        const matches = await Match.find({}, { _id: 0, __v: 0 }).sort({ is_live: -1, rawDate: -1, lastUpdated: -1 });

        if (matches.length > 0) {
            return res.json(matches.map(m => ({
                id: m.matchId, team1: m.team1, team2: m.team2,
                team1_full: m.team1_full, team2_full: m.team2_full,
                venue: m.venue, date: m.date, is_live: m.is_live,
                team1_score: m.team1_score, team2_score: m.team2_score,
                status: m.status, series: m.series
            })));
        }

        // DB empty — emergency fetch
        await fetchFromAPIAndStore();
        const retry = await Match.find({}, { _id: 0, __v: 0 });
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

// Health — shows full API usage stats
app.get("/api/health", async (req, res) => {
    try {
        const log = await SyncLog.findOne({ type: "currentMatches" });
        const matchCount = await Match.countDocuments();
        const liveCount  = await Match.countDocuments({ is_live: true });
        const msSince = log?.lastSync ? Date.now() - new Date(log.lastSync).getTime() : null;

        res.json({
            ok: true,
            db: { totalMatches: matchCount, liveMatches: liveCount },
            sync: {
                lastSync: log?.lastSync || "never",
                minutesSinceSync: msSince ? Math.round(msSince / 60000) : null,
                totalAPICalls: log?.totalAPICalls || 0,
                key1Calls: log?.key1Calls || 0,
                key2Calls: log?.key2Calls || 0,
            },
            keyStatus: {
                key1: `used ${keyState.calls[0]}/100 today — ${keyState.exhausted[0] ? "❌ exhausted" : "✅ active"}`,
                key2: `used ${keyState.calls[1]}/100 today — ${keyState.exhausted[1] ? "❌ exhausted" : "✅ active"}`,
                currentKey: `Key ${keyState.current + 1}`,
            },
            time: new Date().toISOString()
        });
    } catch (err) {
        res.json({ ok: false, error: err.message });
    }
});

// Nuclear clean — wipes ALL matches from DB then re-fetches fresh from API
app.post("/api/clean-db", async (req, res) => {
    try {
        const before = await Match.countDocuments();
        // Wipe everything
        await Match.deleteMany({});
        await SyncLog.deleteMany({});
        console.log(`🗑️ Wiped ${before} matches from DB`);
        // Re-fetch fresh with strict filter
        const success = await fetchFromAPIAndStore();
        const after = await Match.countDocuments();
        const log = await SyncLog.findOne({ type: "currentMatches" });
        res.json({ success, wiped: before, freshMatches: after, totalAPICalls: log?.totalAPICalls });
    } catch (err) {
        res.json({ success: false, error: err.message });
    }
});

// Debug — see exactly what's in DB right now
app.get("/api/debug-matches", async (req, res) => {
    try {
        const matches = await Match.find({}, { matchId: 1, name: 1, team1_full: 1, team2_full: 1, date: 1, is_live: 1, status: 1, series: 1, venue: 1, lastUpdated: 1 }).sort({ lastUpdated: -1 });
        res.json({ count: matches.length, matches });
    } catch (err) {
        res.json({ error: err.message });
    }
});

// Force sync — manually trigger fresh fetch
app.post("/api/force-sync", async (req, res) => {
    const success = await fetchFromAPIAndStore();
    const log = await SyncLog.findOne({ type: "currentMatches" });
    res.json({ success, totalAPICalls: log?.totalAPICalls, key1: log?.key1Calls, key2: log?.key2Calls });
});


// ============================================================
// START
// ============================================================
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Server on http://localhost:${PORT}`));
