"""
Each player's usual batting position per season, from the ball-by-ball data.

Position = order of first appearance (striker or non-striker) in an innings;
a player's position for a season is their most common one. Used by the team
strength features (batting order weights) and the 14-0 Unbeaten draft tags.

Cached to data/processed/batting_positions.csv after the first run.
"""
import os
import sys
from functools import lru_cache

import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import COMBINED_BALL_BY_BALL_CSV, PROCESSED_DIR

POSITIONS_CSV = os.path.join(PROCESSED_DIR, "batting_positions.csv")


def _compute() -> pd.DataFrame:
    df = pd.read_csv(COMBINED_BALL_BY_BALL_CSV, low_memory=False,
                     usecols=["match_id", "innings", "year", "batter", "non_striker"])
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
    return modal.reset_index()


@lru_cache(maxsize=1)
def load_batting_positions() -> dict:
    """{(season, player_name): usual batting position (1 = opener)}"""
    if os.path.exists(POSITIONS_CSV):
        df = pd.read_csv(POSITIONS_CSV)
    else:
        df = _compute()
        os.makedirs(PROCESSED_DIR, exist_ok=True)
        df.to_csv(POSITIONS_CSV, index=False)
    return {(int(r.season), r.name): int(r.pos) for r in df.itertuples()}
