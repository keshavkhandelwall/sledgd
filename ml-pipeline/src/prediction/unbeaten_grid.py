"""
"14-0 Unbeaten" game mode: win-probability grids for a drafted fantasy XI.

The user drafts 11 players from one real IPL season (2008-2026) and the app
simulates a 14-match league season for that XI against the real franchises of
that season. A drafted XI is not a franchise, so the trained model has nothing
stored for it. This module bridges that gap:

  1. A drafted XI is mapped onto the model's own squad features with the SAME
     formula used in training (src/features/team_strength.py):
        batting_str = mean batting avg of the XI's top-3 averages / 60
        bowling_str = (12 - mean economy of the XI's top-3 wicket-takers) / 6
  2. The XI has no history, so every history feature (all-time / last-3yr /
     form / season form / h2h / venue win rate / titles) is set to its neutral
     value for BOTH sides. The matchup is decided by squad strength, home
     advantage and the venue, which is what drafting controls.
  3. For every opponent in every season, the stacking ensemble is evaluated
     on a grid of XI (batting_str, bowling_str) values, at the XI's home and
     at the opponent's home. The app interpolates on that grid at request
     time, so it needs no Python at runtime.

Grids are made monotone (a stronger XI never gets a lower probability) by
taking the midpoint of the grid's upper and lower monotone envelopes, which
removes tree-model steps without biasing probabilities up or down.

Run:  python main.py --mode unbeaten
Out:  outputs/results/unbeaten_grids.json  (loaded into MongoDB by
      stumpd-backend/load_ml_predictions.js)
"""
import json
import os
import sqlite3
import sys
from datetime import datetime, timezone

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import (
    ACTIVE_TEAMS_2027, COMBINED_BALL_BY_BALL_CSV, DATA_DIR, FIRST_SEASON, IPL_2026_DIR,
    LAST_KNOWN_SEASON, PREDICT_SEASON, PROCESSED_MATCHES_CSV, RESULTS_DIR, SQLITE_DB_PATH,
)
from src.models.base_model import FEATURE_COLS
from src.features.engineer import is_home_ground
from src.features.team_strength import get_team_strength_features
from src.features.venue_features import (
    get_venue_avg_score, get_venue_toss_impact, get_venue_size,
)

GRID_STEPS = 21                                   # 0.00, 0.05, ..., 1.00
GRID = np.linspace(0.0, 1.0, GRID_STEPS)
NEUTRAL_VENUE = ""                                # falls back to IPL-wide venue averages
OUTPUT_JSON = os.path.join(RESULTS_DIR, "unbeaten_grids.json")
OVERSEAS_TXT = os.path.join(DATA_DIR, "overseas_players.txt")
SQUADS_2026_CSV = os.path.join(IPL_2026_DIR, "squads.csv")

NEUTRAL_HISTORY = {
    "t1_alltime_wr": 0.5, "t2_alltime_wr": 0.5, "wr_diff": 0.0,
    "t1_last3yr_wr": 0.5, "t2_last3yr_wr": 0.5, "last3yr_wr_diff": 0.0,
    "t1_recent_form": 0.5, "t2_recent_form": 0.5, "form_diff": 0.0,
    "t1_season_form": 0.5, "t2_season_form": 0.5,
    "h2h_t1_wr": 0.5,
    "t1_venue_wr": 0.5, "t2_venue_wr": 0.5, "venue_wr_diff": 0.0,
    "t1_recent_titles": 0, "t2_recent_titles": 0, "recent_title_diff": 0,
}


def _season_home_venues(matches: pd.DataFrame) -> dict:
    """{(season, team): venue} — the ground each team played at most that season."""
    long = pd.concat([
        matches[["season", "team1", "venue"]].rename(columns={"team1": "team"}),
        matches[["season", "team2", "venue"]].rename(columns={"team2": "team"}),
    ])
    counts = long.groupby(["season", "team", "venue"]).size().reset_index(name="n")
    top = counts.sort_values("n", ascending=False).drop_duplicates(["season", "team"])
    return {(int(r.season), r.team): r.venue for r in top.itertuples()}


def _rows(xi_bat, xi_bowl, opp_bat, opp_bowl, venue, xi_home, opp_home, xi_first):
    """Feature rows for one fixture over the whole XI grid (4 toss variants each)."""
    bat, bowl = np.meshgrid(xi_bat, xi_bowl, indexing="ij")
    bat, bowl = bat.ravel(), bowl.ravel()
    n = len(bat)
    a = {"bat": bat, "bowl": bowl, "home": np.full(n, xi_home)}
    b = {"bat": np.full(n, opp_bat), "bowl": np.full(n, opp_bowl), "home": np.full(n, opp_home)}
    t1, t2 = (a, b) if xi_first else (b, a)
    base = pd.DataFrame({
        **{k: np.full(n, v, dtype=float) for k, v in NEUTRAL_HISTORY.items()},
        "t1_is_home": t1["home"], "t2_is_home": t2["home"],
        "venue_avg_score": get_venue_avg_score(venue),
        "venue_toss_impact": get_venue_toss_impact(venue),
        "venue_size": get_venue_size(venue),
        "t1_batting_str": t1["bat"], "t2_batting_str": t2["bat"],
        "batting_str_diff": t1["bat"] - t2["bat"],
        "t1_bowling_str": t1["bowl"], "t2_bowling_str": t2["bowl"],
        "bowling_str_diff": t1["bowl"] - t2["bowl"],
    })
    frames = []
    for toss_t1 in (1, 0):
        for toss_bat in (1, 0):
            frames.append(base.assign(toss_won_by_team1=toss_t1, toss_decision_bat=toss_bat))
    return pd.concat(frames, ignore_index=True)[FEATURE_COLS], n


def _p_xi_wins(model, opp_bat, opp_bowl, venue, xi_home, opp_home) -> np.ndarray:
    """P(XI beats opponent) on the grid, averaged over toss and both orientations."""
    X_fwd, n = _rows(GRID, GRID, opp_bat, opp_bowl, venue, xi_home, opp_home, xi_first=True)
    X_rev, _ = _rows(GRID, GRID, opp_bat, opp_bowl, venue, xi_home, opp_home, xi_first=False)
    p_fwd = model.predict_proba(X_fwd)[:, 1].reshape(4, n).mean(axis=0)
    p_rev = model.predict_proba(X_rev)[:, 1].reshape(4, n).mean(axis=0)
    p = ((p_fwd + (1 - p_rev)) / 2).reshape(GRID_STEPS, GRID_STEPS)
    return _monotone(p)


def _monotone(p: np.ndarray) -> np.ndarray:
    """Midpoint of the upper and lower monotone envelopes of the grid.

    Better batting or bowling then never lowers the probability, without the
    upward bias a plain running maximum would add.
    """
    upper = np.maximum.accumulate(np.maximum.accumulate(p, axis=0), axis=1)
    flipped = p[::-1, ::-1]
    lower = np.minimum.accumulate(np.minimum.accumulate(flipped, axis=0), axis=1)[::-1, ::-1]
    return (upper + lower) / 2


def _position_group(pos):
    if pos is None:
        return None
    return "opener" if pos <= 2 else "top" if pos == 3 else "middle" if pos <= 7 else "lower"


def _player_tags() -> dict:
    """Draft-rule tags from the ball-by-ball data and the 2026 squad list.

    Returns {"position": {(season, name): modal batting position},
             "keepers": set of names, "overseas": set of names}
      - batting position = order of first appearance (striker or non-striker)
        in each innings, then the player's most common position that season
      - keepers = anyone who has effected a stumping, plus 2026 squad keepers
      - overseas = data/overseas_players.txt (2008-2025, curated) plus 2026
        squads.csv nationality
    """
    df = pd.read_csv(COMBINED_BALL_BY_BALL_CSV, low_memory=False,
                     usecols=["match_id", "innings", "year", "batter", "non_striker",
                              "wicket_kind", "fielders"])
    order = []
    for (_, _, year), inns in df.groupby(["match_id", "innings", "year"], sort=False):
        seen = []
        for b, ns in zip(inns["batter"], inns["non_striker"]):
            for name in (b, ns):
                if isinstance(name, str) and name not in seen:
                    seen.append(name)
        order.extend((int(year), name, pos + 1) for pos, name in enumerate(seen))
    pos_df = pd.DataFrame(order, columns=["season", "name", "pos"])
    modal = pos_df.groupby(["season", "name"])["pos"].agg(lambda s: int(s.mode().min()))
    position = {k: int(v) for k, v in modal.items()}

    keepers = set(df.loc[df["wicket_kind"] == "stumped", "fielders"].dropna().astype(str).str.strip())
    with open(OVERSEAS_TXT, encoding="utf-8") as f:
        overseas = {ln.strip() for ln in f if ln.strip() and not ln.startswith("#")}
    if os.path.exists(SQUADS_2026_CSV):
        squads = pd.read_csv(SQUADS_2026_CSV)
        squads["player"] = squads["player"].str.strip()
        overseas |= set(squads.loc[squads["nationality"] == "Overseas", "player"])
        keepers |= set(squads.loc[squads["role"].str.contains("Keeper", case=False, na=False), "player"])
    return {"position": position, "keepers": keepers, "overseas": overseas}


def _season_pool(conn, season: int, tags: dict) -> list:
    df = pd.read_sql_query(
        "SELECT player_name, team, role, batting_avg, batting_sr, runs_scored, "
        "       wickets, bowling_avg, economy FROM player_stats WHERE season = ? "
        "ORDER BY runs_scored DESC", conn, params=(season,))
    def pos(name):
        return tags["position"].get((season, name))

    return [{
        "name": r.player_name, "team": r.team, "role": r.role,
        "battingPosition": pos(r.player_name),
        "position": _position_group(pos(r.player_name)),
        "isKeeper": r.player_name in tags["keepers"],
        "isOverseas": r.player_name in tags["overseas"],
        "battingAvg": round(float(r.batting_avg), 2), "strikeRate": round(float(r.batting_sr), 2),
        "runs": int(r.runs_scored), "wickets": int(r.wickets),
        "bowlingAvg": round(float(r.bowling_avg), 2), "economy": round(float(r.economy), 2),
    } for r in df.itertuples()]


def _opponent(model, team: str, team_name: str, strength_season: int, venue: str) -> dict:
    """One opponent's XI win-probability grids, at the XI's ground and at theirs."""
    s = get_team_strength_features(team, strength_season)
    opp_home = is_home_ground(team, venue) if venue else 0
    at_xi_home = _p_xi_wins(model, s["batting_strength"], s["bowling_strength"],
                            NEUTRAL_VENUE, xi_home=1, opp_home=0)
    at_opp_home = _p_xi_wins(model, s["batting_strength"], s["bowling_strength"],
                             venue, xi_home=0, opp_home=opp_home)
    return {
        "team": team, "teamName": team_name,
        "battingStr": round(s["batting_strength"], 4),
        "bowlingStr": round(s["bowling_strength"], 4),
        "homeVenue": venue,
        "gridHome": np.round(at_xi_home, 4).tolist(),
        "gridAway": np.round(at_opp_home, 4).tolist(),
    }


def build_unbeaten_grids(model, model_name: str) -> dict:
    matches = pd.read_csv(PROCESSED_MATCHES_CSV)
    home_venues = _season_home_venues(matches)
    conn = sqlite3.connect(SQLITE_DB_PATH)
    team_rows = conn.execute("SELECT team_id, name, home_venue FROM teams").fetchall()
    team_names = {t: name for t, name, _ in team_rows}
    team_home = {t: venue for t, _, venue in team_rows}

    tags = _player_tags()
    seasons = []
    for season in range(FIRST_SEASON, LAST_KNOWN_SEASON + 1):
        teams = [t for (t,) in conn.execute(
            "SELECT DISTINCT team FROM player_stats WHERE season = ? ORDER BY team", (season,))]
        # Retired franchises are folded into their successors in the match data
        opponents = [
            _opponent(model, team, team_names.get(team, team), season,
                      home_venues.get((season, team)) or team_home.get(team) or NEUTRAL_VENUE)
            for team in teams
        ]
        seasons.append({"season": season, "opponents": opponents, "players": _season_pool(conn, season, tags)})
        print(f"  {season}: {len(opponents)} opponents, {len(seasons[-1]['players'])} players")
    conn.close()

    # The league every Unbeaten draft plays in: the hypothetical IPL 2027, with
    # each franchise at its latest (2026) squad strength and its 2027 home ground.
    # It has no draftable players.
    from src.prediction.predict_2027 import HOME_VENUE_2027
    league = [_opponent(model, team, team_names.get(team, team), LAST_KNOWN_SEASON, HOME_VENUE_2027[team])
              for team in ACTIVE_TEAMS_2027]
    seasons.append({"season": PREDICT_SEASON, "opponents": league, "players": []})
    print(f"  {PREDICT_SEASON} (league only): {len(league)} opponents")

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "model": model_name,
        "grid": {"min": 0.0, "max": 1.0, "steps": GRID_STEPS,
                 "axes": "gridX[i][j] = P(XI wins) at battingStr=i/(steps-1), bowlingStr=j/(steps-1)"},
        "strength_formula": {
            "batting": "mean batting average of the XI's top-3 averages / 60, clipped to [0, 1]",
            "bowling": "(12 - mean economy of the XI's top-3 wicket-takers) / 6, clipped to [0, 1]",
        },
        "league_season": PREDICT_SEASON,
        "seasons": seasons,
    }


def run_unbeaten_grids() -> dict:
    from src.prediction.predict_2027 import _load_model
    model, model_name = _load_model()
    result = build_unbeaten_grids(model, model_name)
    os.makedirs(RESULTS_DIR, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    print(f"Saved -> {OUTPUT_JSON} ({os.path.getsize(OUTPUT_JSON) / 1e6:.1f} MB)")
    return result


if __name__ == "__main__":
    run_unbeaten_grids()
