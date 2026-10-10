"""
"14-0 Unbeaten" game mode: score a drafted playing 12 with the trained model.

The user drafts 12 players (XI + impact player) from random franchise seasons
and places each one in a batting-order slot. The XI then plays the hypothetical
IPL 2027 against the ten current franchises.

How a drafted 12 becomes model input:
  1. Its four squad-strength features (batting average, batting strike rate,
     bowling economy, bowling strike rate) come from squad_strength(), the same
     function that scores real franchises for training. Batting uses slots 1-7
     of the user's order; a batter moved away from their usual position is
     penalised (see team_strength.position_factor). The impact player counts
     toward bowling only.
  2. A drafted side has no history, so every history feature (all-time / last
     3 seasons / form / season form / h2h / venue record / titles) is neutral
     for BOTH sides. Each matchup is decided by squad strength, home advantage
     and the venue.
  3. The squad model (src/models/squad_model.py) scores each fixture: a
     logistic regression trained on the same matches using only the squad
     strength gaps, home advantage, venue and toss. Fantasy sides are often
     stronger than any real team, where the tree ensemble goes flat; the squad
     model keeps rising, so every squad and batting-order change counts.
  4. P(win) is averaged over all four toss outcomes and both team orientations,
     like the 2027 matchup matrix.

Used live by unbeaten_worker.py (the backend sends it each drafted 12).
"""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import ACTIVE_TEAMS_2027, LAST_KNOWN_SEASON, TEAMS
from src.models.squad_model import SQUAD_FEATURES
from src.features.engineer import is_home_ground
from src.features.team_strength import get_team_strength_features, squad_strength
from src.features.venue_features import (
    get_venue_avg_score, get_venue_toss_impact, get_venue_size,
)

STRENGTH_KEYS = ("batting_strength", "batting_sr_strength", "bowling_strength", "bowling_sr_strength")
NEUTRAL_VENUE = ""          # IPL-wide venue averages for the drafted side's home games

NEUTRAL_HISTORY = {
    "t1_alltime_wr": 0.5, "t2_alltime_wr": 0.5, "wr_diff": 0.0,
    "t1_last3yr_wr": 0.5, "t2_last3yr_wr": 0.5, "last3yr_wr_diff": 0.0,
    "t1_recent_form": 0.5, "t2_recent_form": 0.5, "form_diff": 0.0,
    "t1_season_form": 0.5, "t2_season_form": 0.5,
    "h2h_t1_wr": 0.5,
    "t1_venue_wr": 0.5, "t2_venue_wr": 0.5, "venue_wr_diff": 0.0,
    "t1_recent_titles": 0, "t2_recent_titles": 0, "recent_title_diff": 0,
}


def league_2027() -> list:
    """The ten franchises at their latest (2026) squad strength and 2027 home ground."""
    from src.prediction.predict_2027 import HOME_VENUE_2027
    return [{
        "team": team, "teamName": TEAMS[team], "homeVenue": HOME_VENUE_2027[team],
        **get_team_strength_features(team, LAST_KNOWN_SEASON),
    } for team in ACTIVE_TEAMS_2027]


def xi_strength(picks: list) -> dict:
    """
    picks: the drafted 12, each with name, runs, battingAvg, strikeRate, wickets,
           bowlingAvg, economy, battingPosition (usual) and slot (1-11, 12 = impact)
    """
    as_row = lambda p: {
        "name": p["name"], "runs": p["runs"], "batting_avg": p["battingAvg"],
        "batting_sr": p["strikeRate"], "wickets": p["wickets"], "bowling_avg": p["bowlingAvg"],
        "economy": p["economy"], "natural_pos": p.get("battingPosition"), "slot": p.get("slot"),
    }
    lineup = [as_row(p) for p in sorted(picks, key=lambda p: p["slot"]) if p["slot"] <= 11]
    return squad_strength(lineup, [as_row(p) for p in picks])


def _row(xi: dict, opp: dict, venue: str, xi_home: int, opp_home: int, xi_first: bool) -> dict:
    t1, t2 = (xi, opp) if xi_first else (opp, xi)
    h1, h2 = (xi_home, opp_home) if xi_first else (opp_home, xi_home)
    return {
        **NEUTRAL_HISTORY,
        "t1_is_home": h1, "t2_is_home": h2,
        "venue_avg_score": get_venue_avg_score(venue),
        "venue_toss_impact": get_venue_toss_impact(venue),
        "venue_size": get_venue_size(venue),
        "t1_batting_str": t1["batting_strength"], "t2_batting_str": t2["batting_strength"],
        "batting_str_diff": t1["batting_strength"] - t2["batting_strength"],
        "t1_bowling_str": t1["bowling_strength"], "t2_bowling_str": t2["bowling_strength"],
        "bowling_str_diff": t1["bowling_strength"] - t2["bowling_strength"],
        "t1_batting_sr": t1["batting_sr_strength"], "t2_batting_sr": t2["batting_sr_strength"],
        "batting_sr_diff": t1["batting_sr_strength"] - t2["batting_sr_strength"],
        "t1_bowling_sr": t1["bowling_sr_strength"], "t2_bowling_sr": t2["bowling_sr_strength"],
        "bowling_sr_diff": t1["bowling_sr_strength"] - t2["bowling_sr_strength"],
    }


def fixture_probs(model, xi_variants: list, opponents: list) -> list:
    """
    For each XI feature set in `xi_variants`, P(XI wins) against every opponent
    at the XI's home and at the opponent's home, in one batched model call.
    Returns [[{"home": p, "away": p}, ...per opponent], ...per variant].
    """
    rows = []
    for xi in xi_variants:
        for opp in opponents:
            opp_home = is_home_ground(opp["team"], opp["homeVenue"])
            for venue, xh, oh in ((NEUTRAL_VENUE, 1, 0), (opp["homeVenue"], 0, opp_home)):
                for xi_first in (True, False):
                    base = _row(xi, opp, venue, xh, oh, xi_first)
                    for toss_t1 in (1, 0):
                        for toss_bat in (1, 0):
                            rows.append({**base, "toss_won_by_team1": toss_t1, "toss_decision_bat": toss_bat})
    p = model.predict_proba(pd.DataFrame(rows)[SQUAD_FEATURES])[:, 1]
    p = p.reshape(len(xi_variants), len(opponents), 2, 2, 4).mean(axis=4)  # average the toss
    p_xi = (p[..., 0] + (1 - p[..., 1])) / 2                                # both orientations
    return [[{"home": float(o[0]), "away": float(o[1])} for o in v] for v in p_xi]


def bumped(xi: dict, key: str, step: float = 0.05) -> dict:
    return {**xi, key: float(np.clip(xi[key] + step, 0, 1))}
