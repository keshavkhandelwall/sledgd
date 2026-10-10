/**
 * ml_predictions collection
 * ─────────────────────────
 * Offline outputs of the Python ML pipeline (../ml-pipeline), trained on IPL
 * 2008-2026 and predicting the IPL 2027 season. Loaded by load_ml_predictions.js.
 *
 * One collection, one document per (kind, season, team1, team2):
 *
 *   kind = "model_metrics"      one doc   — CV / test accuracy + AUC per model
 *   kind = "tournament_winner"  one doc   — 2027 title ranking (all 10 teams)
 *   kind = "matchup"            90 docs   — P(team1 beats team2) + SHAP drivers
 *   kind = "shap_global"        one doc   — global SHAP feature importance
 *
 * "14-0 Unbeaten" mode (ml-pipeline/src/prediction/unbeaten_pools.py), keyed by
 * the real season players are drafted from (2008-2026):
 *
 *   kind = "season_pool"    one doc per season — its franchises and the
 *                           draftable player pool with draft-rule tags
 *   kind = "unbeaten_grid"  no longer written (drafts are scored live)
 *
 * team1 / team2 are franchise abbreviations (CSK, MI, RCB, ...) and are "" for
 * non-matchup kinds so the compound unique index stays well-defined.
 */
import mongoose from "mongoose";

const ShapDriverSchema = new mongoose.Schema({
    feature: String,          // model feature column, e.g. "t1_is_home"
    label: String,            // readable label, e.g. "Home advantage"
    shap: Number,             // signed contribution to P(team1 wins) (log-odds)
    value: Number,            // feature value for this fixture
}, { _id: false });

const ModelMetricSchema = new mongoose.Schema({
    name: String,             // random_forest | xgboost | lightgbm | neural_network | extra_trees | ensemble
    cvAccuracy: Number,
    cvStd: Number,
    trainAccuracy: Number,
    testAccuracy: Number,
    testRocAuc: Number,
}, { _id: false });

const RankingSchema = new mongoose.Schema({
    rank: Number,
    teamId: String,
    teamName: String,
    winProbability: Number,        // final blended title probability (%)
    modelTitleProbability: Number, // pure ensemble + Monte Carlo title probability (%)
    finalProbability: Number,      // P(reach final) from Monte Carlo (%)
    playoffProbability: Number,    // P(top 4) from Monte Carlo (%)
    expectedLeagueWins: Number,    // mean league wins out of 14
    priors: {
        squadStrength: Number,
        recentForm: Number,
        playoffRate3yr: Number,
    },
}, { _id: false });

const PoolPlayerSchema = new mongoose.Schema({
    name: String,
    team: String,             // franchise code that season (incl. retired: DC_OLD, GL, ...)
    role: String,             // Bat | Bowl | All
    battingPosition: Number,  // most common batting position that season (1 = opener)
    position: String,         // opener | top | middle | lower (null if they didn't bat)
    isKeeper: Boolean,
    isOverseas: Boolean,
    battingAvg: Number,
    strikeRate: Number,
    runs: Number,
    wickets: Number,
    bowlingAvg: Number,
    economy: Number,
}, { _id: false });

const MlPredictionSchema = new mongoose.Schema({
    kind: {
        type: String, required: true,
        enum: ["model_metrics", "tournament_winner", "matchup", "shap_global",
            "unbeaten_grid", "season_pool"],
    },
    season: { type: Number, required: true },          // predicted season (2027), or draft season for unbeaten kinds
    team1: { type: String, default: "" },
    team2: { type: String, default: "" },

    // provenance
    modelVersion: { type: String, required: true },    // pipeline run timestamp
    model: String,                                     // e.g. "stacking_ensemble"
    explainer: String,                                 // e.g. "lightgbm_tree_shap"
    trainingSeasons: String,                           // "2008-2026"
    trainingMatches: Number,

    // kind = "matchup"
    team1Name: String,
    team2Name: String,
    venue: String,                                     // team1's home ground
    team1WinProbHome: Number,                          // 0-1, at team1's home ground
    team1WinProb: Number,                              // 0-1, venue-neutral
    team2WinProb: Number,                              // 0-1, venue-neutral
    shapDrivers: { type: [ShapDriverSchema], default: undefined },

    // kind = "tournament_winner"
    rankings: { type: [RankingSchema], default: undefined },
    method: String,
    weights: Object,
    nSimulations: Number,
    leagueFormat: String,

    // kind = "model_metrics"
    models: { type: [ModelMetricSchema], default: undefined },

    // kind = "shap_global"
    features: {
        type: [{ feature: String, label: String, meanAbsShap: Number, _id: false }],
        default: undefined,
    },

    // kind = "unbeaten_grid"  (team2 = opponent code, team2Name/venue as above)
    // gridHome[i][j] / gridAway[i][j] = P(XI wins) at XI battingStr = i/(n-1),
    // bowlingStr = j/(n-1); home = at the XI's ground, away = at team2's ground
    battingStr: Number,                                // opponent's batting strength
    bowlingStr: Number,                                // opponent's bowling strength
    gridHome: { type: [[Number]], default: undefined },
    gridAway: { type: [[Number]], default: undefined },

    // kind = "season_pool"
    teams: { type: [{ team: String, teamName: String, _id: false }], default: undefined },
    players: { type: [PoolPlayerSchema], default: undefined },

    loadedAt: { type: Date, default: Date.now },
}, { collection: "ml_predictions" });

MlPredictionSchema.index({ kind: 1, season: 1, team1: 1, team2: 1 }, { unique: true });

export default mongoose.models.MlPrediction
    || mongoose.model("MlPrediction", MlPredictionSchema);
