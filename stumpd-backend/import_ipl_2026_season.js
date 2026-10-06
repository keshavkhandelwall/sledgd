/**
 * IPL 2026 Full-Season Import
 * ───────────────────────────
 * Back-fills all 74 IPL 2026 matches (results, venues, dates) from CricAPI
 * series_info, then fetches scorecards via match_info for any match that has
 * no final scores yet. Also fixes matches left frozen as "live" when the
 * scheduled sync stopped.
 *
 * Matches that were not already in the DB are inserted with archiveOnly: true,
 * so they appear in the Match Centre (IPL 2026 tab) but not on the home page.
 *
 * Run once:  node import_ipl_2026_season.js
 *            node import_ipl_2026_season.js --max-score-calls 40
 * Safe to re-run — upserts by matchId and only spends API calls on matches
 * that still lack scores.
 */

import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) throw new Error("MONGO_URI is not set in stumpd-backend/.env");
const API_KEYS = [process.env.CRICAPI_KEY_1, process.env.CRICAPI_KEY_2].filter(Boolean);
if (!API_KEYS.length) throw new Error("CRICAPI_KEY_1 / CRICAPI_KEY_2 are not set in stumpd-backend/.env");

const CRICAPI_BASE = "https://api.cricapi.com/v1";
const IPL_SERIES_ID = "87c62aac-bc3c-4738-ab93-19da0690488f";
const argIdx = process.argv.indexOf("--max-score-calls");
const MAX_SCORE_CALLS = argIdx > -1 ? Number(process.argv[argIdx + 1]) : 60;

// Same shape as the Match model in index.js
const Match = mongoose.model("Match", new mongoose.Schema({
    matchId: { type: String, unique: true, required: true },
    name: String,
    team1: String, team2: String,
    team1_full: String, team2_full: String,
    venue: String, date: String,
    is_live: Boolean,
    team1_score: String, team2_score: String,
    status: String, series: String,
    matchType: String,
    category: String,
    seriesId: String,
    archiveOnly: Boolean,
    lastUpdated: { type: Date, default: Date.now },
}));

let keyIdx = 0;
async function cricapi(endpoint, params) {
    while (keyIdx < API_KEYS.length) {
        const qs = new URLSearchParams({ apikey: API_KEYS[keyIdx], ...params });
        const json = await (await fetch(`${CRICAPI_BASE}/${endpoint}?${qs}`)).json();
        if (json.status === "success") return json;
        console.log(`⚠️ Key ${keyIdx + 1}: ${json.reason || json.status} — trying next key`);
        keyIdx++;
    }
    throw new Error("All CricAPI keys exhausted for today — re-run tomorrow to finish scores");
}

const CODE_FIX = { RCBW: "RCB" };

const hasScores = m => [m.team1_score, m.team2_score].every(s => s && /\d+\/\d+/.test(s));

const fmt = s => (s ? `${s.r}/${s.w} (${s.o} ov)` : "—");

// Returns [team1Score, team2Score]. CricAPI sometimes labels the chase as
// "TeamA,TeamB Inning 1", so only the first innings' label is trusted and the
// second innings goes to the other side (super overs are ignored).
function splitScores(team1, team2, score = []) {
    const [first, second] = score;
    if (!first) return ["—", "—"];
    const label = (first.inning || "").toLowerCase();
    const t1First = label.startsWith(team1.toLowerCase()) ||
        (!label.startsWith(team2.toLowerCase()) && label.includes(team1.toLowerCase()));
    return t1First ? [fmt(first), fmt(second)] : [fmt(second), fmt(first)];
}

async function main() {
    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB Connected");

    const { data } = await cricapi("series_info", { id: IPL_SERIES_ID });
    const list = data.matchList || [];
    console.log(`📋 ${data.info.name}: ${list.length} matches from CricAPI`);

    let inserted = 0, updated = 0;
    const needScores = new Set();
    for (const m of list) {
        const [n1, n2] = m.name.split(",")[0].split(" vs ").map(s => s.trim());
        // CricAPI's shortnames aren't always the usual codes (RCB comes back as "RCBW")
        const code = Object.fromEntries((m.teamInfo || []).map(t => [t.name, CODE_FIX[t.shortname] || t.shortname]));
        const existing = await Match.findOne({ matchId: m.id }).lean();

        const doc = {
            name: m.name,
            venue: m.venue,
            date: new Date(m.dateTimeGMT || m.date).toDateString(),
            is_live: m.matchStarted && !m.matchEnded,
            status: m.status,
            series: data.info.name,
            matchType: m.matchType || "t20",
            category: "ipl",
            seriesId: IPL_SERIES_ID,
        };
        if (existing) {
            // Keep the stored team order (scores belong to it); just repair codes
            // mis-parsed by the old sync, e.g. "Mumbai Indians" stored as "IND".
            if (code[existing.team1_full]) doc.team1 = code[existing.team1_full];
            if (code[existing.team2_full]) doc.team2 = code[existing.team2_full];
            if (existing.is_live || !hasScores(existing)) needScores.add(m.id);
            const res = await Match.updateOne({ matchId: m.id }, { $set: doc });
            if (res.modifiedCount) updated++;
        } else {
            await Match.create({
                ...doc, matchId: m.id,
                team1: code[n1] || n1, team2: code[n2] || n2,
                team1_full: n1, team2_full: n2,
                team1_score: "—", team2_score: "—",
                archiveOnly: true,
            });
            needScores.add(m.id);
            inserted++;
        }
    }
    console.log(`✅ Season list: ${inserted} new (Match Centre only), ${updated} existing updated`);

    // Scorecards for matches with missing scores, or left frozen mid-match by the old sync
    const missing = (await Match.find({ matchId: { $in: [...needScores] } }).lean())
        .filter(m => !/abandon|no result/i.test(m.status || ""));
    console.log(`🏏 ${missing.length} matches need scores (max ${MAX_SCORE_CALLS} API calls this run)`);

    let fetched = 0;
    for (const m of missing.slice(0, MAX_SCORE_CALLS)) {
        const { data: mi } = await cricapi("match_info", { id: m.matchId });
        const [team1_score, team2_score] = splitScores(m.team1_full, m.team2_full, mi.score);
        await Match.updateOne({ matchId: m.matchId }, {
            $set: {
                team1_score, team2_score,
                status: mi.status || m.status,
                is_live: false,
            },
        });
        fetched++;
    }
    console.log(`✅ Scores fetched for ${fetched} matches`);
    if (missing.length > fetched) {
        console.log(`ℹ️  ${missing.length - fetched} still without scores — run again to continue`);
    }
}

main()
    .catch(err => { console.error("❌", err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
