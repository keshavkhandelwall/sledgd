/**
 * ML Predictions Loader
 * ─────────────────────
 * Loads the offline Python pipeline outputs (../ml-pipeline/outputs/results/*.json,
 * trained on IPL 2008-2026, predicting IPL 2027, plus the "14-0 Unbeaten" grids
 * from unbeaten_grids.json) into the `ml_predictions`
 * MongoDB collection. See models/MlPrediction.js for the document shapes.
 *
 * Run after the pipeline (python main.py --mode all):
 *     node load_ml_predictions.js            # upsert into MongoDB
 *     node load_ml_predictions.js --dry-run  # validate + print, no DB writes
 *
 * Safe to re-run — upserts on (kind, season, team1, team2). Only touches the
 * ml_predictions collection.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import MlPrediction from "./models/MlPrediction.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });

const RESULTS_DIR = process.env.ML_RESULTS_DIR
    || path.resolve(__dirname, "..", "ml-pipeline", "outputs", "results");
const DRY_RUN = process.argv.includes("--dry-run");

const UNBEATEN_KINDS = ["unbeaten_grid", "season_pool"];

function readJson(name, { optional = false } = {}) {
    const file = path.join(RESULTS_DIR, name);
    if (!fs.existsSync(file)) {
        if (optional) {
            console.warn(`⚠️  ${name} not found, skipping (python main.py --mode unbeaten)`);
            return null;
        }
        throw new Error(`Missing ${file}\nRun the pipeline first: cd ml-pipeline && python main.py --mode all`);
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function buildDocs() {
    const prediction = readJson("prediction_2027.json");
    const matchups = readJson("ipl_2027_matchup_probabilities.json");
    const shap = readJson("shap_global_importance.json");
    const metrics = readJson("model_results.json");

    const season = prediction.season;
    const provenance = {
        season,
        modelVersion: prediction.generated_at,
        model: prediction.model,
        trainingSeasons: prediction.training_seasons,
        trainingMatches: prediction.training_matches,
    };

    const docs = [];

    docs.push({
        ...provenance, kind: "model_metrics",
        models: Object.entries(metrics).map(([name, m]) => ({
            name,
            cvAccuracy: m.cv_accuracy ?? null,
            cvStd: m.cv_std ?? null,
            trainAccuracy: m.train_accuracy ?? null,
            testAccuracy: m.test_accuracy ?? null,
            testRocAuc: m.test_roc_auc ?? null,
        })),
    });

    docs.push({
        ...provenance, kind: "tournament_winner",
        method: prediction.method,
        weights: prediction.weights,
        nSimulations: prediction.n_simulations,
        leagueFormat: prediction.league_format,
        rankings: prediction.rankings.map(r => ({
            rank: r.rank,
            teamId: r.team_id,
            teamName: r.team_name,
            winProbability: r.win_probability,
            modelTitleProbability: r.model_title_probability,
            finalProbability: r.final_probability,
            playoffProbability: r.playoff_probability,
            expectedLeagueWins: r.expected_league_wins,
            priors: {
                squadStrength: r.priors.squad_strength,
                recentForm: r.priors.recent_form,
                playoffRate3yr: r.priors.playoff_rate_3yr,
            },
        })),
    });

    for (const m of matchups.matchups) {
        docs.push({
            ...provenance, kind: "matchup",
            explainer: matchups.explainer,
            team1: m.team1, team2: m.team2,
            team1Name: m.team1_name, team2Name: m.team2_name,
            venue: m.venue,
            team1WinProbHome: m.team1_win_prob_at_team1_home,
            team1WinProb: m.team1_win_prob_neutral,
            team2WinProb: m.team2_win_prob_neutral,
            shapDrivers: m.shap_top_drivers,
        });
    }

    docs.push({
        ...provenance, kind: "shap_global",
        explainer: shap.explainer,
        features: shap.features.map(f => ({
            feature: f.feature, label: f.label, meanAbsShap: f.mean_abs_shap,
        })),
    });

    docs.push(...buildUnbeatenDocs());

    return docs.map(d => ({ team1: "", team2: "", ...d }));
}

// "14-0 Unbeaten": per-season XI win-probability grids + draftable player pools
function buildUnbeatenDocs() {
    const data = readJson("unbeaten_grids.json", { optional: true });
    if (!data) return [];
    const provenance = {
        modelVersion: data.generated_at,
        model: data.model,
        trainingSeasons: "2008-2026",
    };
    const docs = [];
    for (const s of data.seasons) {
        docs.push({ ...provenance, kind: "season_pool", season: s.season, players: s.players });
        for (const o of s.opponents) {
            docs.push({
                ...provenance, kind: "unbeaten_grid", season: s.season,
                team1: "XI", team2: o.team, team2Name: o.teamName,
                venue: o.homeVenue,
                battingStr: o.battingStr, bowlingStr: o.bowlingStr,
                gridHome: o.gridHome, gridAway: o.gridAway,
            });
        }
    }
    return docs;
}

async function main() {
    const docs = buildDocs();
    const counts = docs.reduce((acc, d) => ({ ...acc, [d.kind]: (acc[d.kind] || 0) + 1 }), {});
    console.log(`📦 ${docs.length} ml_predictions docs from ${RESULTS_DIR}`);
    console.log("   ", counts);

    // Validate every doc against the schema before touching the database
    for (const d of docs) {
        const err = new MlPrediction(d).validateSync();
        if (err) throw new Error(`Invalid ${d.kind} ${d.team1}-${d.team2}: ${err.message}`);
    }

    if (DRY_RUN) {
        const winner = docs.find(d => d.kind === "tournament_winner").rankings[0];
        console.log(`✅ Dry run OK. Predicted IPL ${docs[0].season} winner: ${winner.teamName} (${winner.winProbability}%)`);
        const pools = docs.filter(d => d.kind === "season_pool");
        if (pools.length) console.log(`✅ Unbeaten: ${pools.length} draft seasons (${pools[0].season}-${pools.at(-1).season})`);
        return;
    }

    const uri = process.env.MONGO_URI;
    if (!uri) throw new Error("MONGO_URI is not set in stumpd-backend/.env");
    await mongoose.connect(uri);
    console.log("✅ MongoDB Connected");

    await MlPrediction.syncIndexes();
    const res = await MlPrediction.bulkWrite(docs.map(d => ({
        updateOne: {
            filter: { kind: d.kind, season: d.season, team1: d.team1, team2: d.team2 },
            update: { $set: { ...d, loadedAt: new Date() } },
            upsert: true,
        },
    })));
    console.log(`✅ ml_predictions: ${res.upsertedCount} inserted, ${res.modifiedCount} updated`);

    // Drop matchup docs for this season left over from an older pipeline run
    const stale = await MlPrediction.deleteMany({
        season: docs[0].season, kind: { $nin: UNBEATEN_KINDS },
        modelVersion: { $ne: docs[0].modelVersion },
    });
    if (stale.deletedCount) console.log(`🧹 Removed ${stale.deletedCount} stale docs from older runs`);

    const unbeaten = docs.find(d => UNBEATEN_KINDS.includes(d.kind));
    if (unbeaten) {
        const staleUnbeaten = await MlPrediction.deleteMany({
            kind: { $in: UNBEATEN_KINDS }, modelVersion: { $ne: unbeaten.modelVersion },
        });
        if (staleUnbeaten.deletedCount) console.log(`🧹 Removed ${staleUnbeaten.deletedCount} stale Unbeaten docs`);
    }
}

main()
    .catch(err => { console.error("❌", err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
