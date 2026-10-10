/**
 * ML win-probability lookup for /api/predict.
 *
 * Reads the offline ML pipeline outputs from the `ml_predictions` collection
 * (trained on IPL 2008-2026, see ../ml-pipeline) and turns a match into a
 * model-backed prediction with SHAP explanations and model accuracy / AUC.
 *
 * Returns null when the match isn't between two current IPL franchises (or the
 * collection hasn't been loaded), so the caller can fall back to the heuristic.
 */
import MlPrediction from "../models/MlPrediction.js";

const CODES = ["CSK", "MI", "RCB", "KKR", "DC", "PBKS", "RR", "SRH", "LSG", "GT"];

// Lower-cased name fragments -> franchise code (checked in order)
const NAME_TO_CODE = [
    ["chennai", "CSK"], ["mumbai", "MI"], ["royal challengers", "RCB"], ["bengaluru", "RCB"],
    ["bangalore", "RCB"], ["kolkata", "KKR"], ["delhi", "DC"], ["punjab", "PBKS"],
    ["kings xi", "PBKS"], ["rajasthan", "RR"], ["sunrisers", "SRH"], ["lucknow", "LSG"],
    ["gujarat titans", "GT"],
];

// Venue keywords identifying each franchise's home ground(s)
const HOME_KEYWORDS = {
    CSK: ["chidambaram", "chepauk", "chennai"],
    MI: ["wankhede"],
    RCB: ["chinnaswamy", "bengaluru", "bangalore"],
    KKR: ["eden gardens", "kolkata"],
    DC: ["arun jaitley", "feroz shah kotla"],
    PBKS: ["mullanpur", "mohali", "bindra", "yadavindra", "new pca"],
    RR: ["sawai mansingh", "jaipur", "barsapara", "guwahati"],
    SRH: ["rajiv gandhi", "uppal", "hyderabad"],
    LSG: ["ekana", "lucknow"],
    GT: ["narendra modi", "ahmedabad"],
};

// SHAP feature -> readable phrase. t1_/t2_ features name the team they describe.
const TEAM_FEATURES = {
    alltime_wr: "all-time win rate", last3yr_wr: "last 3 seasons' win rate",
    recent_form: "recent form", season_form: "current-season form",
    venue_wr: "record at this venue", is_home: "home advantage",
    recent_titles: "recent titles", batting_str: "batting strength",
    bowling_str: "bowling strength", batting_sr: "batting strike rate",
    bowling_sr: "bowling strike rate",
};
const MATCH_FEATURES = {
    wr_diff: "All-time win-rate gap", last3yr_wr_diff: "Last 3 seasons' form gap",
    form_diff: "Recent form gap", venue_wr_diff: "Venue record gap",
    recent_title_diff: "Recent titles gap", batting_str_diff: "Batting strength gap",
    batting_sr_diff: "Batting strike-rate gap", bowling_sr_diff: "Bowling strike-rate gap",
    bowling_str_diff: "Bowling strength gap", h2h_t1_wr: "Head-to-head record",
    toss_won_by_team1: "Toss", toss_decision_bat: "Toss decision",
    venue_avg_score: "Venue scoring conditions", venue_toss_impact: "Venue toss impact",
    venue_size: "Ground size",
};

export function toTeamCode(name) {
    if (!name) return null;
    const raw = String(name).trim();
    if (CODES.includes(raw.toUpperCase())) return raw.toUpperCase();
    const lower = raw.toLowerCase();
    const hit = NAME_TO_CODE.find(([frag]) => lower.includes(frag));
    return hit ? hit[1] : null;
}

function homeTeamAt(venue, codes) {
    const v = String(venue || "").toLowerCase();
    return codes.find(c => HOME_KEYWORDS[c].some(k => v.includes(k))) || null;
}

function describeDriver(feature, docT1, docT2) {
    const m = feature.match(/^t([12])_(.+)$/);
    if (m && TEAM_FEATURES[m[2]]) {
        return { label: `${m[1] === "1" ? docT1 : docT2}'s ${TEAM_FEATURES[m[2]]}`, about: m[1] === "1" ? docT1 : docT2 };
    }
    return { label: MATCH_FEATURES[feature] || feature, about: null };
}

function insightText(d) {
    if (!d.about) return `${d.label} favours ${d.favours}.`;
    return d.about === d.favours
        ? `${d.label} gives ${d.favours} the edge.`
        : `${d.label} works in ${d.favours}'s favour.`;
}

let metricsCache = { at: 0, doc: null };
async function getModelMetrics() {
    if (Date.now() - metricsCache.at < 10 * 60 * 1000 && metricsCache.doc) return metricsCache.doc;
    const doc = await MlPrediction.findOne({ kind: "model_metrics" }).sort({ season: -1 }).lean();
    metricsCache = { at: Date.now(), doc };
    return doc;
}

/**
 * mData: a Match doc/object with team1/team2 (codes or names), *_full and venue.
 * Labels in the response use mData.team1 / mData.team2 so they match the page.
 */
export async function getMlPrediction(mData) {
    const c1 = toTeamCode(mData.team1_full || mData.team1) || toTeamCode(mData.team1);
    const c2 = toTeamCode(mData.team2_full || mData.team2) || toTeamCode(mData.team2);
    if (!c1 || !c2 || c1 === c2) return null;

    const [fwd, rev, metrics] = await Promise.all([
        MlPrediction.findOne({ kind: "matchup", team1: c1, team2: c2 }).sort({ season: -1 }).lean(),
        MlPrediction.findOne({ kind: "matchup", team1: c2, team2: c1 }).sort({ season: -1 }).lean(),
        getModelMetrics(),
    ]);
    if (!fwd || !rev) return null;

    // Use the home-ground probability when the venue is one team's home, else neutral.
    // Each matchup doc's SHAP drivers are computed at its team1's home ground.
    const home = homeTeamAt(mData.venue, [c1, c2]);
    let p1, explained, venueContext;
    if (home === c1) {
        p1 = fwd.team1WinProbHome; explained = fwd; venueContext = `${mData.team1} at home`;
    } else if (home === c2) {
        p1 = 1 - rev.team1WinProbHome; explained = rev; venueContext = `${mData.team2} at home`;
    } else {
        p1 = fwd.team1WinProb; explained = fwd; venueContext = "Neutral venue";
    }

    const label = { [c1]: mData.team1, [c2]: mData.team2 };
    const docT1 = label[explained.team1], docT2 = label[explained.team2];
    const drivers = (explained.shapDrivers || []).map(d => ({
        ...describeDriver(d.feature, docT1, docT2),
        favours: d.shap >= 0 ? docT1 : docT2,
        impact: Math.abs(d.shap),
    }));
    const maxImpact = Math.max(...drivers.map(d => d.impact), 1e-9);

    const t1Prob = Math.round(p1 * 100);
    const ensemble = metrics?.models?.find(m => m.name === "ensemble");

    return {
        team1: mData.team1, team2: mData.team2,
        t1Prob, t2Prob: 100 - t1Prob,
        insights: drivers.slice(0, 3).map(insightText),
        source: "ml_model",
        venueContext,
        drivers: drivers.map(({ label, favours, impact }) => ({
            label, favours, impact, weight: +(impact / maxImpact).toFixed(3),
        })),
        model: {
            name: "Stacking ensemble (5 models)",
            explainer: "SHAP (LightGBM)",
            trainingSeasons: explained.trainingSeasons,
            trainingMatches: explained.trainingMatches,
            testAccuracy: ensemble?.testAccuracy ?? null,
            testRocAuc: ensemble?.testRocAuc ?? null,
            season: explained.season,
        },
    };
}
