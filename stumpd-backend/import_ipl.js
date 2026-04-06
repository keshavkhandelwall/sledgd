/**
 * IPL Data Import Script
 * ──────────────────────
 * Reads ipl_data.csv (ball-by-ball) and computes:
 *   - IplMatch     : one doc per match (scorecard summary)
 *   - IplPlayer    : one doc per player (career + impact stats)
 *
 * Run once:  node import_ipl.js
 * Safe to re-run — uses upsert so it won't duplicate.
 *
 * MongoDB space used: ~15-25MB total (vs 200MB raw)
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import csv from "csv-parser";
import mongoose from "mongoose";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://baldaati:REMOVED_KEY@cluster0.o8dnnxm.mongodb.net/sledgd?retryWrites=true&w=majority";
const CSV_PATH  = path.resolve(__dirname, "ipl_data.csv");

// ── Schemas ───────────────────────────────────────────────────

const IplMatchSchema = new mongoose.Schema({
    matchId:       { type: String, unique: true, required: true },
    date:          String,
    venue:         String,
    city:          String,
    season:        String,
    event:         String,
    team1:         String,
    team2:         String,
    team1Score:    String,   // e.g. "185/4 (20 ov)"
    team2Score:    String,
    winner:        String,
    winOutcome:    String,   // e.g. "6 wickets"
    tossWinner:    String,
    tossDecision:  String,
    playerOfMatch: String,
    // Top performers
    topBatsman:    { name: String, runs: Number, balls: Number, sr: Number },
    topBowler:     { name: String, wickets: Number, runs: Number, overs: Number, economy: Number },
});
const IplMatch = mongoose.model("IplMatch", IplMatchSchema);

const IplPlayerSchema = new mongoose.Schema({
    name: { type: String, unique: true, required: true },
    // Batting career
    bat: {
        matches:    { type: Number, default: 0 },
        innings:    { type: Number, default: 0 },
        runs:       { type: Number, default: 0 },
        balls:      { type: Number, default: 0 },
        fifties:    { type: Number, default: 0 },
        hundreds:   { type: Number, default: 0 },
        highScore:  { type: Number, default: 0 },
        // Impact
        runsInWins:   { type: Number, default: 0 },
        ballsInWins:  { type: Number, default: 0 },
        inningsInWins:{ type: Number, default: 0 },
        runsInLosses: { type: Number, default: 0 },
        ballsInLosses:{ type: Number, default: 0 },
        inningsInLosses:{ type: Number, default: 0 },
    },
    // Bowling career
    bowl: {
        matches:    { type: Number, default: 0 },
        innings:    { type: Number, default: 0 },
        balls:      { type: Number, default: 0 },
        runs:       { type: Number, default: 0 },
        wickets:    { type: Number, default: 0 },
        bestWickets:{ type: Number, default: 0 },
        bestRuns:   { type: Number, default: 999 },
        // Impact
        wicketsInWins:   { type: Number, default: 0 },
        wicketsInLosses: { type: Number, default: 0 },
        ballsInWins:     { type: Number, default: 0 },
        ballsInLosses:   { type: Number, default: 0 },
    },
    teams: [String],  // teams they've played for
});
const IplPlayer = mongoose.model("IplPlayer", IplPlayerSchema);

// ── Main ──────────────────────────────────────────────────────

async function run() {
    if (!fs.existsSync(CSV_PATH)) {
        console.error(`❌ CSV not found at: ${CSV_PATH}`);
        console.error("   Put ipl_data.csv in the same folder as this script.");
        process.exit(1);
    }

    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB connected");

    // In-memory accumulators — process entire CSV first, then batch-write to DB
    // matchMap[matchId] = { meta, innings: { team: { balls: [] } } }
    const matchMap   = {};   // raw match data
    const playerMap  = {};   // accumulated player stats

    let rowCount = 0;
    const CHUNK_LOG = 50000;

    console.log("📖 Reading CSV…");

    await new Promise((resolve, reject) => {
        fs.createReadStream(CSV_PATH)
            .pipe(csv())
            .on("data", (row) => {
                rowCount++;
                if (rowCount % CHUNK_LOG === 0) console.log(`   … ${rowCount.toLocaleString()} rows read`);

                const matchId = row.match_id?.trim();
                if (!matchId) return;

                // ── Build match record ──────────────────────────────
                if (!matchMap[matchId]) {
                    matchMap[matchId] = {
                        matchId,
                        date:          row.date,
                        venue:         row.venue,
                        city:          row.city,
                        season:        row.season,
                        event:         row.event_name,
                        tossWinner:    row.toss_winner,
                        tossDecision:  row.toss_decision,
                        playerOfMatch: row.player_of_match,
                        winner:        row.match_won_by,
                        winOutcome:    row.win_outcome,
                        innings: {},   // innings[team] = { runs, wickets, balls, players:{} }
                    };
                }

                const match   = matchMap[matchId];
                const team    = row.batting_team?.trim();
                const inning  = row.innings?.trim();
                if (!team) return;

                // Track innings
                const innKey = `${inning}_${team}`;
                if (!match.innings[innKey]) {
                    match.innings[innKey] = {
                        team, inning,
                        runs: 0, wickets: 0, balls: 0,
                        batters: {}, bowlers: {},
                    };
                }
                const inn = match.innings[innKey];

                const runsTotal  = parseInt(row.runs_total)  || 0;
                const runsBatter = parseInt(row.runs_batter) || 0;
                const ballsFaced = parseInt(row.balls_faced) || 0;
                const isValidBall = row.valid_ball === "1" || row.valid_ball === "True";
                const isWicket   = !!row.wicket_kind && row.wicket_kind.trim() !== "";
                const playerOut  = row.player_out?.trim();
                const bowler     = row.bowler?.trim();
                const batter     = row.batter?.trim();
                const bowlerRuns = parseInt(row.runs_bowler) || 0;

                // Accumulate innings totals
                inn.runs    += runsTotal;
                if (isValidBall) inn.balls++;
                if (isWicket && playerOut) inn.wickets++;

                // ── Batter stats per innings ────────────────────────
                if (batter) {
                    if (!inn.batters[batter]) inn.batters[batter] = { runs: 0, balls: 0 };
                    inn.batters[batter].runs  += runsBatter;
                    inn.batters[batter].balls += (isValidBall ? 1 : 0);
                }

                // ── Bowler stats per innings ────────────────────────
                if (bowler) {
                    if (!inn.bowlers[bowler]) inn.bowlers[bowler] = { runs: 0, balls: 0, wickets: 0 };
                    inn.bowlers[bowler].runs   += bowlerRuns;
                    if (isValidBall) inn.bowlers[bowler].balls++;
                    if (isWicket && playerOut && row.wicket_kind !== "run out") inn.bowlers[bowler].wickets++;
                }

                // ── Player map (career stats) ───────────────────────
                const winner        = match.winner?.trim();
                const playerWon     = winner === team;   // batting team won this match

                // Batter career
                if (batter && runsBatter >= 0) {
                    if (!playerMap[batter]) initPlayer(playerMap, batter);
                    playerMap[batter].bat.runs  += runsBatter;
                    playerMap[batter].bat.balls += (isValidBall ? 1 : 0);
                    if (playerWon) {
                        playerMap[batter].bat.runsInWins  += runsBatter;
                        playerMap[batter].bat.ballsInWins += (isValidBall ? 1 : 0);
                    } else {
                        playerMap[batter].bat.runsInLosses  += runsBatter;
                        playerMap[batter].bat.ballsInLosses += (isValidBall ? 1 : 0);
                    }
                    if (!playerMap[batter].teams.includes(team)) playerMap[batter].teams.push(team);
                }

                // Bowler career
                if (bowler) {
                    if (!playerMap[bowler]) initPlayer(playerMap, bowler);
                    playerMap[bowler].bowl.runs  += bowlerRuns;
                    if (isValidBall) playerMap[bowler].bowl.balls++;
                    if (isWicket && playerOut && row.wicket_kind !== "run out") {
                        playerMap[bowler].bowl.wickets++;
                        if (playerWon) playerMap[bowler].bowl.wicketsInWins++;
                        else           playerMap[bowler].bowl.wicketsInLosses++;
                    }
                    if (isValidBall) {
                        if (playerWon) playerMap[bowler].bowl.ballsInWins++;
                        else           playerMap[bowler].bowl.ballsInLosses++;
                    }
                    if (!playerMap[bowler].teams.includes(row.bowling_team?.trim())) {
                        playerMap[bowler].teams.push(row.bowling_team?.trim());
                    }
                }
            })
            .on("end", resolve)
            .on("error", reject);
    });

    console.log(`✅ CSV read complete — ${rowCount.toLocaleString()} rows`);
    console.log(`📊 Unique matches: ${Object.keys(matchMap).length}`);
    console.log(`📊 Unique players: ${Object.keys(playerMap).length}`);

    // ── Post-process matches: compute innings per-batter sessions ──
    // We need per-match per-player innings to count innings, fifties, hundreds
    // Do a second pass from matchMap
    console.log("🔢 Computing innings, 50s, 100s, highs…");
    for (const [matchId, match] of Object.entries(matchMap)) {
        for (const [innKey, inn] of Object.entries(match.innings)) {
            const winner    = match.winner?.trim();
            const teamWon   = winner === inn.team;

            for (const [batter, stats] of Object.entries(inn.batters)) {
                if (!playerMap[batter]) initPlayer(playerMap, batter);
                const p = playerMap[batter];
                p.bat.innings++;
                if (stats.runs >= 50  && stats.runs < 100) p.bat.fifties++;
                if (stats.runs >= 100) p.bat.hundreds++;
                if (stats.runs > p.bat.highScore) p.bat.highScore = stats.runs;
                if (teamWon) p.bat.inningsInWins++;
                else         p.bat.inningsInLosses++;
            }

            for (const [bowler, stats] of Object.entries(inn.bowlers)) {
                if (!playerMap[bowler]) initPlayer(playerMap, bowler);
                const p = playerMap[bowler];
                p.bowl.innings++;
                // Best bowling
                if (stats.wickets > p.bowl.bestWickets ||
                   (stats.wickets === p.bowl.bestWickets && stats.runs < p.bowl.bestRuns)) {
                    p.bowl.bestWickets = stats.wickets;
                    p.bowl.bestRuns    = stats.runs;
                }
            }
        }
    }

    // Count matches per player (unique matchIds)
    // Build matchId → players index from matchMap
    const playerMatchSet = {}; // player → Set of matchIds
    for (const [matchId, match] of Object.entries(matchMap)) {
        const allPlayers = new Set();
        for (const inn of Object.values(match.innings)) {
            Object.keys(inn.batters).forEach(b => allPlayers.add(b));
            Object.keys(inn.bowlers).forEach(b => allPlayers.add(b));
        }
        for (const p of allPlayers) {
            if (!playerMatchSet[p]) playerMatchSet[p] = new Set();
            playerMatchSet[p].add(matchId);
        }
    }
    for (const [player, matchSet] of Object.entries(playerMatchSet)) {
        if (playerMap[player]) {
            playerMap[player].bat.matches  = matchSet.size;
            playerMap[player].bowl.matches = matchSet.size;
        }
    }

    // ── Write IplMatch docs ───────────────────────────────────
    console.log("💾 Writing match summaries to MongoDB…");
    let matchesWritten = 0;
    for (const [matchId, match] of Object.entries(matchMap)) {
        // Build scorecard strings like "185/4 (20 ov)"
        const innEntries = Object.values(match.innings).sort((a, b) => a.inning - b.inning);

        // Determine team1/team2 from first two innings
        const teams = [...new Set(innEntries.map(i => i.team))];
        const team1 = teams[0] || "TBD";
        const team2 = teams[1] || "TBD";

        const scoreFor = (team) => {
            const inn = innEntries.find(i => i.team === team);
            if (!inn) return "---";
            const overs = (inn.balls / 6).toFixed(1);
            return `${inn.runs}/${inn.wickets} (${overs} ov)`;
        };

        // Top batsman = most runs across all innings
        let topBatsman = null, topRuns = -1;
        for (const inn of innEntries) {
            for (const [name, s] of Object.entries(inn.batters)) {
                if (s.runs > topRuns) {
                    topRuns = s.runs;
                    topBatsman = { name, runs: s.runs, balls: s.balls, sr: s.balls ? Math.round(s.runs / s.balls * 100) : 0 };
                }
            }
        }

        // Top bowler = most wickets, tiebreak by fewest runs
        let topBowler = null, topWkts = -1, topBowlerRuns = 999;
        for (const inn of innEntries) {
            for (const [name, s] of Object.entries(inn.bowlers)) {
                if (s.wickets > topWkts || (s.wickets === topWkts && s.runs < topBowlerRuns)) {
                    topWkts = s.wickets;
                    topBowlerRuns = s.runs;
                    const overs = s.balls / 6;
                    topBowler = { name, wickets: s.wickets, runs: s.runs, overs: parseFloat(overs.toFixed(1)), economy: overs > 0 ? parseFloat((s.runs / overs).toFixed(2)) : 0 };
                }
            }
        }

        await IplMatch.findOneAndUpdate(
            { matchId },
            {
                matchId,
                date:          match.date,
                venue:         match.venue,
                city:          match.city,
                season:        match.season,
                event:         match.event,
                team1, team2,
                team1Score:    scoreFor(team1),
                team2Score:    scoreFor(team2),
                winner:        match.winner,
                winOutcome:    match.winOutcome,
                tossWinner:    match.tossWinner,
                tossDecision:  match.tossDecision,
                playerOfMatch: match.playerOfMatch,
                topBatsman,
                topBowler,
            },
            { upsert: true, new: true }
        );
        matchesWritten++;
        if (matchesWritten % 100 === 0) console.log(`   … ${matchesWritten} matches written`);
    }
    console.log(`✅ ${matchesWritten} match docs saved`);

    // ── Write IplPlayer docs ──────────────────────────────────
    console.log("💾 Writing player stats to MongoDB…");
    let playersWritten = 0;
    const playerEntries = Object.entries(playerMap);
    const BATCH = 200;
    for (let i = 0; i < playerEntries.length; i += BATCH) {
        const batch = playerEntries.slice(i, i + BATCH);
        await Promise.all(batch.map(([name, p]) =>
            IplPlayer.findOneAndUpdate(
                { name },
                {
                    name,
                    bat:   p.bat,
                    bowl:  p.bowl,
                    teams: [...new Set(p.teams.filter(Boolean))],
                },
                { upsert: true, new: true }
            )
        ));
        playersWritten += batch.length;
        console.log(`   … ${playersWritten} players written`);
    }
    console.log(`✅ ${playersWritten} player docs saved`);

    await mongoose.disconnect();
    console.log("\n🎉 Import complete! Your MongoDB now has:");
    console.log(`   📋 ${matchesWritten} IPL match scorecards`);
    console.log(`   👤 ${playersWritten} player impact profiles`);
    console.log("\nNext: add the API routes from ipl_routes.js to your index.js");
}

function initPlayer(map, name) {
    map[name] = {
        bat: {
            matches: 0, innings: 0, runs: 0, balls: 0,
            fifties: 0, hundreds: 0, highScore: 0,
            runsInWins: 0, ballsInWins: 0, inningsInWins: 0,
            runsInLosses: 0, ballsInLosses: 0, inningsInLosses: 0,
        },
        bowl: {
            matches: 0, innings: 0, balls: 0, runs: 0, wickets: 0,
            bestWickets: 0, bestRuns: 999,
            wicketsInWins: 0, wicketsInLosses: 0,
            ballsInWins: 0, ballsInLosses: 0,
        },
        teams: [],
    };
}

run().catch(err => {
    console.error("❌ Import failed:", err.message);
    process.exit(1);
});
