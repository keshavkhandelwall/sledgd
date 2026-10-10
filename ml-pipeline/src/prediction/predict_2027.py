"""
IPL 2027 Tournament Winner Prediction.

Trained on real IPL ball-by-ball data 2008-2026 (IPL.csv + data/ipl2026/).

Strategy:
  1. Build a pairwise win-probability matrix for every ordered pair of the 10
     franchises with the trained stacking ensemble. Each pair is evaluated at
     both teams' home grounds and averaged over toss outcome / decision.
  2. Monte Carlo: simulate N full IPL 2027 seasons (14-match league in the
     two-group format + IPL playoffs) by Bernoulli draws on those probabilities.
     Title frequency = model-driven championship probability.
  3. Blend with DATA-DERIVED current-strength priors (no hand-typed ratings):
       - Model / Monte Carlo signal          (35%)
       - Squad strength from 2026 player stats (30%)
       - Recent form: 2026 table + last-3-season win rate (30%)
       - Playoff appearances in last 3 completed seasons (5%)
  4. Explainability: LightGBM TreeExplainer SHAP values (best single-model AUC)
     for global feature importance and per-matchup top drivers.

Outputs (outputs/results/):
  prediction_2027.json                 tournament ranking + priors + method
  ipl_2027_matchup_probabilities.json  90 ordered matchups with SHAP drivers
  shap_global_importance.json          mean |SHAP| per feature
"""
import os
import sys
import json
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import (
    ACTIVE_TEAMS_2027, FEATURES_CSV, PROCESSED_MATCHES_CSV, RESULTS_DIR,
    SQLITE_DB_PATH, IPL_2026_DIR, TEAMS, RANDOM_STATE,
    LAST_KNOWN_SEASON, PREDICT_SEASON,
)
from src.models.base_model import FEATURE_COLS
from src.features.engineer import (
    get_all_time_win_rates, get_recent_form, get_last_n_seasons_wr,
    get_h2h_rate, get_venue_win_rate, is_home_ground, get_recent_titles,
    load_champions_by_season,
)
from src.features.venue_features import (
    get_venue_avg_score, get_venue_toss_impact, get_venue_size,
)
from src.features.team_strength import get_team_strength_features

N_SIMULATIONS = 20_000

WEIGHTS = {"model": 0.35, "squad": 0.30, "recent_form": 0.30, "playoff": 0.05}

# Primary home ground per franchise, using IPL.csv's (2024-2026) venue naming
HOME_VENUE_2027 = {
    "CSK":  "MA Chidambaram Stadium, Chepauk, Chennai",
    "MI":   "Wankhede Stadium, Mumbai",
    "RCB":  "M Chinnaswamy Stadium, Bengaluru",
    "KKR":  "Eden Gardens, Kolkata",
    "DC":   "Arun Jaitley Stadium, Delhi",
    "PBKS": "Maharaja Yadavindra Singh International Cricket Stadium, Mullanpur",
    "RR":   "Sawai Mansingh Stadium, Jaipur",
    "SRH":  "Rajiv Gandhi International Stadium, Uppal, Hyderabad",
    "LSG":  "Bharat Ratna Shri Atal Bihari Vajpayee Ekana Cricket Stadium, Lucknow",
    "GT":   "Narendra Modi Stadium, Ahmedabad",
}

# Readable labels for SHAP drivers (consumed by the Stumpd AI panel)
FEATURE_LABELS = {
    "toss_won_by_team1": "Won the toss", "toss_decision_bat": "Chose to bat",
    "t1_alltime_wr": "All-time win rate", "t2_alltime_wr": "Opponent all-time win rate",
    "wr_diff": "All-time win-rate gap",
    "t1_last3yr_wr": "Last 3 seasons win rate", "t2_last3yr_wr": "Opponent last 3 seasons win rate",
    "last3yr_wr_diff": "Last 3 seasons win-rate gap",
    "t1_recent_form": "Recent form", "t2_recent_form": "Opponent recent form",
    "form_diff": "Recent form gap",
    "t1_season_form": "Current-season form", "t2_season_form": "Opponent current-season form",
    "h2h_t1_wr": "Head-to-head record",
    "t1_venue_wr": "Win rate at venue", "t2_venue_wr": "Opponent win rate at venue",
    "venue_wr_diff": "Venue win-rate gap",
    "t1_is_home": "Home advantage", "t2_is_home": "Opponent home advantage",
    "t1_recent_titles": "Recent titles", "t2_recent_titles": "Opponent recent titles",
    "recent_title_diff": "Recent titles gap",
    "venue_avg_score": "Venue scoring level", "venue_toss_impact": "Venue toss impact",
    "venue_size": "Ground size",
    "t1_batting_str": "Batting strength", "t2_batting_str": "Opponent batting strength",
    "batting_str_diff": "Batting strength gap",
    "t1_bowling_str": "Bowling strength", "t2_bowling_str": "Opponent bowling strength",
    "bowling_str_diff": "Bowling strength gap",
    "t1_batting_sr": "Batting strike rate", "t2_batting_sr": "Opponent batting strike rate",
    "batting_sr_diff": "Batting strike-rate gap",
    "t1_bowling_sr": "Bowling strike rate", "t2_bowling_sr": "Opponent bowling strike rate",
    "bowling_sr_diff": "Bowling strike-rate gap",
}


# ─── Feature rows for hypothetical 2027 fixtures ─────────────────────────────

class MatchupFeatureBuilder:
    """Builds model feature rows for 2027 fixtures from the 2008-2026 history."""

    def __init__(self, matches_df: pd.DataFrame):
        self.df = matches_df
        self.n = len(matches_df)
        self.alltime = get_all_time_win_rates(matches_df)
        self.champions = load_champions_by_season()
        self._team = {t: self._team_features(t) for t in ACTIVE_TEAMS_2027}

    def _team_features(self, team: str) -> dict:
        strength = get_team_strength_features(team, LAST_KNOWN_SEASON)
        return {
            "alltime":  self.alltime.get(team, 0.5),
            "last3yr":  get_last_n_seasons_wr(self.df, team, PREDICT_SEASON, n_seasons=3),
            "form":     get_recent_form(self.df, team, self.n, 10),
            "season":   get_recent_form(self.df, team, self.n, 14),
            "titles":   get_recent_titles(team, PREDICT_SEASON, self.champions, window=5),
            "bat":      strength["batting_strength"],
            "bowl":     strength["bowling_strength"],
            "bat_sr":   strength["batting_sr_strength"],
            "bowl_sr":  strength["bowling_sr_strength"],
        }

    def rows(self, team1: str, team2: str, venue: str) -> pd.DataFrame:
        a, b = self._team[team1], self._team[team2]
        h2h = get_h2h_rate(self.df, team1, team2, self.n, 5)
        t1_venue = get_venue_win_rate(self.df, team1, venue, self.n)
        t2_venue = get_venue_win_rate(self.df, team2, venue, self.n)
        base = {
            "t1_alltime_wr": a["alltime"], "t2_alltime_wr": b["alltime"],
            "wr_diff": a["alltime"] - b["alltime"],
            "t1_last3yr_wr": a["last3yr"], "t2_last3yr_wr": b["last3yr"],
            "last3yr_wr_diff": a["last3yr"] - b["last3yr"],
            "t1_recent_form": a["form"], "t2_recent_form": b["form"],
            "form_diff": a["form"] - b["form"],
            "t1_season_form": a["season"], "t2_season_form": b["season"],
            "h2h_t1_wr": h2h,
            "t1_venue_wr": t1_venue, "t2_venue_wr": t2_venue,
            "venue_wr_diff": t1_venue - t2_venue,
            "t1_is_home": is_home_ground(team1, venue),
            "t2_is_home": is_home_ground(team2, venue),
            "t1_recent_titles": a["titles"], "t2_recent_titles": b["titles"],
            "recent_title_diff": a["titles"] - b["titles"],
            "venue_avg_score": get_venue_avg_score(venue),
            "venue_toss_impact": get_venue_toss_impact(venue),
            "venue_size": get_venue_size(venue),
            "t1_batting_str": a["bat"], "t2_batting_str": b["bat"],
            "batting_str_diff": a["bat"] - b["bat"],
            "t1_bowling_str": a["bowl"], "t2_bowling_str": b["bowl"],
            "bowling_str_diff": a["bowl"] - b["bowl"],
            "t1_batting_sr": a["bat_sr"], "t2_batting_sr": b["bat_sr"],
            "batting_sr_diff": a["bat_sr"] - b["bat_sr"],
            "t1_bowling_sr": a["bowl_sr"], "t2_bowling_sr": b["bowl_sr"],
            "bowling_sr_diff": a["bowl_sr"] - b["bowl_sr"],
        }
        out = []
        for toss_t1 in (1, 0):
            for toss_bat in (1, 0):
                out.append({**base, "toss_won_by_team1": toss_t1, "toss_decision_bat": toss_bat})
        return pd.DataFrame(out, columns=FEATURE_COLS)


def _symmetric_prob(model, builder, t1, t2, venue) -> float:
    """P(t1 beats t2) at `venue`, averaged with the mirrored (t2 as team1) view.

    Training data is mirrored, so averaging both orientations removes any
    residual position bias and guarantees P(t1>t2) + P(t2>t1) = 1.
    """
    p_fwd = model.predict_proba(builder.rows(t1, t2, venue))[:, 1].mean()
    p_rev = model.predict_proba(builder.rows(t2, t1, venue))[:, 1].mean()
    return float((p_fwd + (1 - p_rev)) / 2)


def build_win_prob_matrices(model, builder):
    """Returns (at_home, neutral): at_home[t1][t2] = P(t1 beats t2 at t1's ground)."""
    teams = ACTIVE_TEAMS_2027
    at_home = {t: {} for t in teams}
    for t1 in teams:
        for t2 in teams:
            if t1 != t2:
                at_home[t1][t2] = _symmetric_prob(model, builder, t1, t2, HOME_VENUE_2027[t1])
    neutral = {t: {} for t in teams}
    for t1 in teams:
        for t2 in teams:
            if t1 != t2:
                # average of t1's home leg and t1's away leg
                neutral[t1][t2] = (at_home[t1][t2] + (1 - at_home[t2][t1])) / 2
    return at_home, neutral


# ─── Monte Carlo season simulation ───────────────────────────────────────────

def standings_2026() -> list:
    """Team abbreviations ordered by the 2026 points table (latest available)."""
    name_to_id = {v: k for k, v in TEAMS.items()}
    table = pd.read_csv(os.path.join(IPL_2026_DIR, "points_table.csv"))
    table = table.sort_values(["points", "nrr"], ascending=False)
    return [name_to_id[n] for n in table["team"]]


def league_schedule_2027() -> list:
    """IPL 14-match league (2022+ format) as (home, away) fixtures.

    Two groups of five, seeded snake-wise from the 2026 table. Each team plays
    its own group twice (8), its counterpart in the other group twice (2) and
    the remaining four teams once (4) = 14 matches; 70 league matches total.
    """
    seeded = standings_2026()
    group_a = [seeded[i] for i in (0, 3, 4, 7, 8)]
    group_b = [seeded[i] for i in (1, 2, 5, 6, 9)]
    fixtures = []
    for group in (group_a, group_b):
        for i, t1 in enumerate(group):
            for t2 in group[i + 1:]:
                fixtures += [(t1, t2), (t2, t1)]
    for i, ta in enumerate(group_a):
        for j, tb in enumerate(group_b):
            if i == j:
                fixtures += [(ta, tb), (tb, ta)]
            else:
                fixtures.append((ta, tb) if (i + j) % 2 == 0 else (tb, ta))
    return fixtures


def run_monte_carlo(at_home: dict, neutral: dict, n_sims: int = N_SIMULATIONS,
                    seed: int = RANDOM_STATE) -> dict:
    teams = ACTIVE_TEAMS_2027
    idx = {t: i for i, t in enumerate(teams)}
    fixtures = league_schedule_2027()
    home = np.array([idx[h] for h, _ in fixtures])
    away = np.array([idx[a] for _, a in fixtures])
    p_home = np.array([at_home[h][a] for h, a in fixtures])

    rng = np.random.default_rng(seed)
    home_won = rng.random((n_sims, len(fixtures))) < p_home        # (sims, 70)
    wins = np.zeros((n_sims, len(teams)), dtype=int)
    for k in range(len(fixtures)):
        wins[:, home[k]] += home_won[:, k]
        wins[:, away[k]] += ~home_won[:, k]
    tiebreak = rng.random((n_sims, len(teams)))                     # stands in for NRR

    nm = np.array([[neutral[a][b] if a != b else 0.5 for b in teams] for a in teams])
    titles, finals, playoffs = (defaultdict(int) for _ in range(3))
    league_wins = wins.mean(axis=0)
    playoff_draws = rng.random((n_sims, 4))

    for s in range(n_sims):
        order = np.lexsort((tiebreak[s], wins[s]))[::-1][:4]
        r1, r2, r3, r4 = order
        for t in order:
            playoffs[teams[t]] += 1
        q1_w, q1_l = (r1, r2) if playoff_draws[s, 0] < nm[r1, r2] else (r2, r1)
        el_w = r3 if playoff_draws[s, 1] < nm[r3, r4] else r4
        q2_w = q1_l if playoff_draws[s, 2] < nm[q1_l, el_w] else el_w
        champ = q1_w if playoff_draws[s, 3] < nm[q1_w, q2_w] else q2_w
        finals[teams[q1_w]] += 1
        finals[teams[q2_w]] += 1
        titles[teams[champ]] += 1

    return {
        t: {
            "title_prob":    titles[t] / n_sims,
            "final_prob":    finals[t] / n_sims,
            "playoff_prob":  playoffs[t] / n_sims,
            "expected_league_wins": float(league_wins[idx[t]]),
        }
        for t in teams
    }


# ─── Data-derived current-strength priors ────────────────────────────────────

def _normalize(d: dict) -> dict:
    total = sum(d.values())
    return {k: v / total for k, v in d.items()} if total > 0 else d


def squad_strength_prior() -> dict:
    """0-1 score from each team's 2026 top-3 batting avg and top-3 bowling economy."""
    out = {}
    for t in ACTIVE_TEAMS_2027:
        s = get_team_strength_features(t, LAST_KNOWN_SEASON)
        out[t] = (s["batting_strength"] + s["batting_sr_strength"]
                  + s["bowling_strength"] + s["bowling_sr_strength"]) / 4
    return out


def recent_form_prior(matches_df: pd.DataFrame) -> dict:
    """60% 2026 points-per-match (latest table) + 40% last-3-season win rate."""
    name_to_id = {v: k for k, v in TEAMS.items()}
    table = pd.read_csv(os.path.join(IPL_2026_DIR, "points_table.csv"))
    ppm = {name_to_id[r.team]: r.points / (2 * r.matches) for r in table.itertuples()}
    return {
        t: 0.6 * ppm.get(t, 0.5) +
           0.4 * get_last_n_seasons_wr(matches_df, t, PREDICT_SEASON, n_seasons=3)
        for t in ACTIVE_TEAMS_2027
    }


def playoff_rate_prior() -> dict:
    """Share of the last 3 COMPLETED seasons (playoffs played) each team made the playoffs."""
    conn = sqlite3.connect(SQLITE_DB_PATH)
    try:
        rows = conn.execute(
            "SELECT season, team, reached_playoff FROM season_stats "
            "WHERE season IN (SELECT DISTINCT season FROM season_stats WHERE won_title = 1)"
        ).fetchall()
    finally:
        conn.close()
    seasons = sorted({r[0] for r in rows})[-3:]
    rates = {t: 0.0 for t in ACTIVE_TEAMS_2027}
    for season, team, reached in rows:
        if season in seasons and team in rates:
            rates[team] += reached / len(seasons)
    return rates, seasons


# ─── SHAP explainability ─────────────────────────────────────────────────────

def _load_explainer():
    import shap
    from src.models.lightgbm_model import LightGBMModel
    m = LightGBMModel()
    m.load()
    return shap.TreeExplainer(m.model)


def _shap_matrix(explainer, X: pd.DataFrame) -> np.ndarray:
    sv = explainer.shap_values(X)
    if isinstance(sv, list):
        sv = sv[1]
    elif getattr(sv, "ndim", 2) == 3:
        sv = sv[:, :, 1]
    return np.asarray(sv)


def global_shap_importance(explainer) -> list:
    df = pd.read_csv(FEATURES_CSV)
    sample = df.sample(min(len(df), 1500), random_state=RANDOM_STATE)[FEATURE_COLS]
    mean_abs = np.abs(_shap_matrix(explainer, sample)).mean(axis=0)
    order = np.argsort(mean_abs)[::-1]
    return [{"feature": FEATURE_COLS[i], "label": FEATURE_LABELS.get(FEATURE_COLS[i], FEATURE_COLS[i]),
             "mean_abs_shap": round(float(mean_abs[i]), 5)} for i in order]


def matchup_shap_drivers(explainer, X: pd.DataFrame, top_k: int = 5) -> list:
    """Top-k features pushing P(team1 wins) up (+) or down (-) for this fixture."""
    mean_sv = _shap_matrix(explainer, X).mean(axis=0)
    order = np.argsort(np.abs(mean_sv))[::-1][:top_k]
    return [{"feature": FEATURE_COLS[i], "label": FEATURE_LABELS.get(FEATURE_COLS[i], FEATURE_COLS[i]),
             "shap": round(float(mean_sv[i]), 5),
             "value": round(float(X[FEATURE_COLS[i]].mean()), 4)} for i in order]


# ─── Main entry points ───────────────────────────────────────────────────────

def _load_model():
    from src.models.ensemble_model import EnsembleModel
    model = EnsembleModel()
    try:
        model.load()
        return model, "stacking_ensemble"
    except FileNotFoundError:
        from src.models.xgboost_model import XGBoostModel
        print("No saved ensemble found. Using XGBoost as fallback.")
        model = XGBoostModel()
        model.load()
        return model, "xgboost"


def predict_2027_winner(n_sims: int = N_SIMULATIONS) -> dict:
    matches_df = pd.read_csv(PROCESSED_MATCHES_CSV)
    model, model_name = _load_model()
    builder = MatchupFeatureBuilder(matches_df)

    print(f"\nBuilding IPL {PREDICT_SEASON} win-probability matrix (90 home/away matchups)...")
    at_home, neutral = build_win_prob_matrices(model, builder)

    print(f"Running {n_sims:,} Monte Carlo season simulations...")
    mc = run_monte_carlo(at_home, neutral, n_sims)

    print("Deriving current-strength priors from 2026 data...")
    squad = squad_strength_prior()
    form = recent_form_prior(matches_df)
    playoff, playoff_seasons = playoff_rate_prior()

    priors = {
        "model":       _normalize({t: max(mc[t]["title_prob"], 1e-4) for t in ACTIVE_TEAMS_2027}),
        "squad":       _normalize(squad),
        "recent_form": _normalize(form),
        "playoff":     _normalize({t: max(v, 0.01) for t, v in playoff.items()}),
    }
    final = _normalize({
        t: sum(WEIGHTS[k] * priors[k][t] for k in WEIGHTS) for t in ACTIVE_TEAMS_2027
    })

    ranked = sorted(final.items(), key=lambda kv: kv[1], reverse=True)
    rankings = [{
        "rank": i,
        "team_id": t,
        "team_name": TEAMS[t],
        "win_probability": round(p * 100, 2),
        "model_title_probability": round(mc[t]["title_prob"] * 100, 2),
        "final_probability": round(mc[t]["final_prob"] * 100, 2),
        "playoff_probability": round(mc[t]["playoff_prob"] * 100, 2),
        "expected_league_wins": round(mc[t]["expected_league_wins"], 2),
        "priors": {
            "squad_strength": round(squad[t], 4),
            "recent_form": round(form[t], 4),
            "playoff_rate_3yr": round(playoff[t], 4),
        },
    } for i, (t, p) in enumerate(ranked, start=1)]

    print("Computing SHAP explanations (LightGBM TreeExplainer)...")
    explainer = _load_explainer()
    matchups = []
    for t1 in ACTIVE_TEAMS_2027:
        for t2 in ACTIVE_TEAMS_2027:
            if t1 == t2:
                continue
            X = builder.rows(t1, t2, HOME_VENUE_2027[t1])
            matchups.append({
                "team1": t1, "team1_name": TEAMS[t1],
                "team2": t2, "team2_name": TEAMS[t2],
                "venue": HOME_VENUE_2027[t1],
                "team1_win_prob_at_team1_home": round(at_home[t1][t2], 4),
                "team1_win_prob_neutral": round(neutral[t1][t2], 4),
                "team2_win_prob_neutral": round(neutral[t2][t1], 4),
                "shap_top_drivers": matchup_shap_drivers(explainer, X),
            })

    return {
        "season": PREDICT_SEASON,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model": model_name,
        "training_seasons": f"2008-{LAST_KNOWN_SEASON}",
        "training_matches": int((matches_df["match_id"] > 0).sum()),
        "season_2026_matches_included": int(((matches_df["season"] == 2026) & (matches_df["match_id"] > 0)).sum()),
        "n_simulations": n_sims,
        "weights": WEIGHTS,
        "playoff_prior_seasons": playoff_seasons,
        "league_format": "14 matches per team, two groups of five (seeded from 2026 table) + IPL playoffs",
        "rankings": rankings,
        "matchups": matchups,
        "shap_global": global_shap_importance(explainer),
    }


def print_predictions(result: dict):
    print("\n" + "=" * 78)
    print(f"              IPL {result['season']} WINNER PREDICTION")
    print(f"  Trained on {result['training_seasons']} ({result['training_matches']} matches) | "
          f"{result['n_simulations']:,} simulated seasons")
    print("=" * 78)
    print(f"{'Rank':<5} {'Team':<30} {'Final %':>8} {'Model MC %':>11} {'Playoffs %':>11} {'E[W]':>6}")
    print("-" * 78)
    for r in result["rankings"]:
        print(f"  {r['rank']:<3} {r['team_name']:<30} {r['win_probability']:>7.2f}% "
              f"{r['model_title_probability']:>10.2f}% {r['playoff_probability']:>10.2f}% "
              f"{r['expected_league_wins']:>6.2f}")
    print("=" * 78)
    w = result["rankings"][0]
    print(f"\n  PREDICTED IPL {result['season']} WINNER: {w['team_name']} ({w['win_probability']:.2f}%)")
    print("\n  Top SHAP features (global):")
    for f in result["shap_global"][:5]:
        print(f"    {f['label']:<32} {f['mean_abs_shap']:.4f}")
    print("=" * 78)


def save_predictions(result: dict):
    os.makedirs(RESULTS_DIR, exist_ok=True)
    summary = {k: v for k, v in result.items() if k not in ("matchups", "shap_global")}
    summary["method"] = ("Stacking Ensemble -> Monte Carlo season simulation -> "
                         "data-derived current-strength blend")
    files = {
        "prediction_2027.json": summary,
        "ipl_2027_matchup_probabilities.json": {
            "season": result["season"], "generated_at": result["generated_at"],
            "model": result["model"], "explainer": "lightgbm_tree_shap",
            "matchups": result["matchups"],
        },
        "shap_global_importance.json": {
            "season": result["season"], "generated_at": result["generated_at"],
            "explainer": "lightgbm_tree_shap", "features": result["shap_global"],
        },
    }
    for name, data in files.items():
        path = os.path.join(RESULTS_DIR, name)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)
        print(f"Saved: {path}")


if __name__ == "__main__":
    res = predict_2027_winner()
    print_predictions(res)
    save_predictions(res)
