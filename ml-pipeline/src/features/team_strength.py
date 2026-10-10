"""
Team batting and bowling strength features derived from player_stats.

Four features per team, all scaled to 0-1 (1 = strongest):

  batting_strength     batting-order-weighted batting average of the top 7
  batting_sr_strength  batting-order-weighted strike rate of the top 7
  bowling_strength     economy of the 5 leading wicket-takers
  bowling_sr_strength  bowling strike rate (balls per wicket) of those 5

Batting is weighted by order (openers face the most balls), so the same
players contribute differently depending on where they bat. Every stat is
shrunk toward the IPL average with a few "ghost" innings/balls/overs, so a
player's season counts in proportion to how much they actually played (a
60.0 average from 2 innings is not treated like Kohli's 973 runs).

squad_strength() works on any list of players, so the 14-0 Unbeaten mode
scores a drafted XI with exactly the formula the model was trained on, plus
an out-of-position penalty when a batter is moved away from their usual slot.
"""
import os
import sys
import sqlite3
import numpy as np
import pandas as pd
from functools import lru_cache

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import SQLITE_DB_PATH
from src.features.batting_positions import load_batting_positions

# IPL averages used as priors for shrinkage
IPL_AVG_BATTING_AVG = 28.0
IPL_AVG_ECONOMY     = 8.5
IPL_AVG_SR          = 135.0
IPL_AVG_BOWLING_SR  = 20.0

GHOST_OUTS    = 2      # batting average: 2 ghost dismissals at the IPL average
GHOST_BALLS   = 30     # strike rate: 30 ghost balls at the IPL strike rate
GHOST_OVERS   = 2      # economy: 2 ghost overs at the IPL economy
GHOST_WICKETS = 2      # bowling strike rate: 2 ghost wickets at the IPL rate

LINEUP_WEIGHTS = [1.0, 1.0, 0.9, 0.8, 0.7, 0.6, 0.5]   # batting slots 1-7
N_BOWLERS = 5

# Out-of-position penalty per slot moved (openers 1 and 2 are interchangeable)
POSITION_PENALTY_AVG = 0.07   # -7% batting average per slot, floor 70%
POSITION_PENALTY_SR  = 0.03   # -3% strike rate per slot, floor 85%


def _clip01(x: float) -> float:
    return float(np.clip(x, 0.0, 1.0))


def adjusted_batting(runs: float, avg: float, sr: float):
    """(average, strike rate) shrunk toward the IPL averages by sample size."""
    outs = runs / avg if avg > 0 else 0.0
    balls = runs / sr * 100 if sr > 0 else 0.0
    adj_avg = (runs + IPL_AVG_BATTING_AVG * GHOST_OUTS) / (outs + GHOST_OUTS)
    adj_sr = (runs + IPL_AVG_SR / 100 * GHOST_BALLS) / (balls + GHOST_BALLS) * 100
    return adj_avg, adj_sr


def adjusted_bowling(wickets: float, bowling_avg: float, economy: float):
    """(economy, balls per wicket) shrunk toward the IPL averages by sample size."""
    runs = bowling_avg * wickets
    balls = runs / economy * 6 if economy > 0 else 0.0
    ghost_balls = GHOST_OVERS * 6
    adj_econ = (runs + IPL_AVG_ECONOMY * GHOST_OVERS) / (balls + ghost_balls) * 6
    adj_sr = (balls + IPL_AVG_BOWLING_SR * GHOST_WICKETS) / (wickets + GHOST_WICKETS)
    return adj_econ, adj_sr


def position_factor(natural_pos, slot) -> tuple:
    """(average factor, strike-rate factor) for batting at `slot` instead of `natural_pos`."""
    if natural_pos is None or slot is None:
        return 1.0, 1.0
    a, b = max(natural_pos, 2), max(slot, 2)   # opening slots 1 and 2 are the same job
    d = abs(a - b)
    return max(0.70, 1 - POSITION_PENALTY_AVG * d), max(0.85, 1 - POSITION_PENALTY_SR * d)


def squad_strength(lineup: list, bowlers: list) -> dict:
    """
    lineup:  batters in batting order, each a dict with runs, batting_avg,
             batting_sr and optional natural_pos / slot (for the penalty)
    bowlers: everyone who can bowl, each with wickets, bowling_avg, economy
    """
    bat = [p for p in lineup if p.get("runs", 0) > 0][:len(LINEUP_WEIGHTS)]
    if bat:
        w, avgs, srs = [], [], []
        for i, p in enumerate(bat):
            a, s = adjusted_batting(p["runs"], p["batting_avg"], p["batting_sr"])
            fa, fs = position_factor(p.get("natural_pos"), p.get("slot"))
            w.append(LINEUP_WEIGHTS[i]); avgs.append(a * fa); srs.append(s * fs)
        bat_avg = float(np.average(avgs, weights=w))
        bat_sr = float(np.average(srs, weights=w))
    else:
        bat_avg, bat_sr = IPL_AVG_BATTING_AVG, IPL_AVG_SR

    bowl = sorted([p for p in bowlers if p.get("wickets", 0) > 0 and p.get("economy", 0) > 0],
                  key=lambda p: -p["wickets"])[:N_BOWLERS]
    if bowl:
        adj = [adjusted_bowling(p["wickets"], p["bowling_avg"], p["economy"]) for p in bowl]
        econ = float(np.mean([e for e, _ in adj]))
        bowl_sr = float(np.mean([s for _, s in adj]))
    else:
        econ, bowl_sr = IPL_AVG_ECONOMY, IPL_AVG_BOWLING_SR

    return {
        "batting_strength":    _clip01(bat_avg / 50.0),            # 50 avg = top tier
        "batting_sr_strength": _clip01((bat_sr - 100.0) / 70.0),   # SR 100 -> 0, 170 -> 1
        "bowling_strength":    _clip01((12.0 - econ) / 6.0),       # economy 12 -> 0, 6 -> 1
        "bowling_sr_strength": _clip01((32.0 - bowl_sr) / 20.0),   # 32 balls/wkt -> 0, 12 -> 1
        "raw": {"batting_avg": bat_avg, "batting_sr": bat_sr, "economy": econ, "bowling_sr": bowl_sr},
        "lineup": [p["name"] for p in bat if "name" in p],
        "bowlers": [p["name"] for p in bowl if "name" in p],
    }


@lru_cache(maxsize=None)
def load_player_stats_cache() -> pd.DataFrame:
    """Load player stats once and cache."""
    conn = sqlite3.connect(SQLITE_DB_PATH)
    df = pd.read_sql_query(
        "SELECT season, player_name, team, role, batting_avg, batting_sr, "
        "       runs_scored, wickets, bowling_avg, economy "
        "FROM player_stats ORDER BY season, team",
        conn,
    )
    conn.close()
    return df


def team_players(team: str, season: int) -> list:
    """A franchise's players that season, in their usual batting order."""
    df = load_player_stats_cache()
    rows = df[(df["team"] == team) & (df["season"] == season)]
    positions = load_batting_positions()
    players = [{
        "name": r.player_name, "runs": r.runs_scored, "batting_avg": r.batting_avg,
        "batting_sr": r.batting_sr, "wickets": r.wickets, "bowling_avg": r.bowling_avg,
        "economy": r.economy, "natural_pos": positions.get((season, r.player_name)),
    } for r in rows.itertuples()]
    # Real teams bat in their usual order, so no out-of-position penalty
    return sorted(players, key=lambda p: (p["natural_pos"] or 99, -p["runs"]))


@lru_cache(maxsize=None)
def get_team_strength_features(team: str, season: int) -> dict:
    """Team strength features for a franchise season (falls back to the previous season)."""
    players = team_players(team, season) or team_players(team, season - 1)
    s = squad_strength(players, players)
    return {k: s[k] for k in ("batting_strength", "batting_sr_strength",
                              "bowling_strength", "bowling_sr_strength")}
