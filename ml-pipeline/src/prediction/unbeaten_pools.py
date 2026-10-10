"""
"14-0 Unbeaten" draft pools: every franchise season's players, 2008-2026.

Each player carries that season's stats plus the tags the draft rules need:
  - battingPosition / position: usual batting position that season
    (src/features/batting_positions.py) and its group: opener, top, middle, lower
  - isKeeper: anyone who has effected a stumping, plus 2026 squad keepers
  - isOverseas: data/overseas_players.txt (2008-2025, curated by hand: the source
    data has no nationality) plus data/ipl2026/squads.csv nationality

Win probabilities are not precomputed: the backend scores each drafted 12 live
with the trained model (unbeaten_worker.py, src/prediction/unbeaten_model.py).

Run:  python main.py --mode unbeaten
Out:  outputs/results/unbeaten_pools.json (loaded into MongoDB by
      stumpd-backend/load_ml_predictions.js)
"""
import json
import os
import sqlite3
import sys
from datetime import datetime, timezone

import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import (
    COMBINED_BALL_BY_BALL_CSV, DATA_DIR, FIRST_SEASON, IPL_2026_DIR, LAST_KNOWN_SEASON,
    PREDICT_SEASON, RESULTS_DIR, SQLITE_DB_PATH,
)
from src.features.batting_positions import load_batting_positions

OUTPUT_JSON = os.path.join(RESULTS_DIR, "unbeaten_pools.json")
OVERSEAS_TXT = os.path.join(DATA_DIR, "overseas_players.txt")
SQUADS_2026_CSV = os.path.join(IPL_2026_DIR, "squads.csv")


def position_group(pos):
    if pos is None:
        return None
    return "opener" if pos <= 2 else "top" if pos == 3 else "middle" if pos <= 7 else "lower"


def _keepers_and_overseas():
    df = pd.read_csv(COMBINED_BALL_BY_BALL_CSV, low_memory=False, usecols=["wicket_kind", "fielders"])
    keepers = set(df.loc[df["wicket_kind"] == "stumped", "fielders"].dropna().astype(str).str.strip())
    with open(OVERSEAS_TXT, encoding="utf-8") as f:
        overseas = {ln.strip() for ln in f if ln.strip() and not ln.startswith("#")}
    if os.path.exists(SQUADS_2026_CSV):
        squads = pd.read_csv(SQUADS_2026_CSV)
        squads["player"] = squads["player"].str.strip()
        overseas |= set(squads.loc[squads["nationality"] == "Overseas", "player"])
        keepers |= set(squads.loc[squads["role"].str.contains("Keeper", case=False, na=False), "player"])
    return keepers, overseas


def _season_pool(conn, season: int, positions: dict, keepers: set, overseas: set) -> list:
    df = pd.read_sql_query(
        "SELECT player_name, team, role, batting_avg, batting_sr, runs_scored, "
        "       wickets, bowling_avg, economy FROM player_stats WHERE season = ? "
        "ORDER BY runs_scored DESC", conn, params=(season,))
    pool = []
    for r in df.itertuples():
        pos = positions.get((season, r.player_name))
        pool.append({
            "name": r.player_name, "team": r.team, "role": r.role,
            "battingPosition": pos, "position": position_group(pos),
            "isKeeper": r.player_name in keepers, "isOverseas": r.player_name in overseas,
            "battingAvg": round(float(r.batting_avg), 2), "strikeRate": round(float(r.batting_sr), 2),
            "runs": int(r.runs_scored), "wickets": int(r.wickets),
            "bowlingAvg": round(float(r.bowling_avg), 2), "economy": round(float(r.economy), 2),
        })
    return pool


def build_unbeaten_pools() -> dict:
    positions = load_batting_positions()
    keepers, overseas = _keepers_and_overseas()
    conn = sqlite3.connect(SQLITE_DB_PATH)
    team_names = dict(conn.execute("SELECT team_id, name FROM teams").fetchall())
    seasons = []
    for season in range(FIRST_SEASON, LAST_KNOWN_SEASON + 1):
        players = _season_pool(conn, season, positions, keepers, overseas)
        teams = sorted({p["team"] for p in players})
        seasons.append({
            "season": season,
            "teams": [{"team": t, "teamName": team_names.get(t, t)} for t in teams],
            "players": players,
        })
        print(f"  {season}: {len(teams)} teams, {len(players)} players")
    conn.close()
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "league_season": PREDICT_SEASON,
        "seasons": seasons,
    }


def run_unbeaten_pools() -> dict:
    result = build_unbeaten_pools()
    os.makedirs(RESULTS_DIR, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    print(f"Saved -> {OUTPUT_JSON} ({os.path.getsize(OUTPUT_JSON) / 1e6:.1f} MB)")
    return result


if __name__ == "__main__":
    run_unbeaten_pools()
