"""
Merges the IPL 2026 season dataset (data/ipl2026/) into the historical
ball-by-ball data (IPL.csv, 2008-2025) so the whole pipeline trains on
2008-2026 and predicts the 2027 season.

The 2026 deliveries are converted into the exact IPL.csv column schema used by
create_dataset.py / venue_features.py, so the rest of the pipeline consumes
both sources identically.

Output: data/raw/ipl_ball_by_ball_2008_2026.csv
"""
import os
import sys
from datetime import datetime

import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import BASE_DIR, RAW_DIR, IPL_2026_DIR, COMBINED_BALL_BY_BALL_CSV, TEAMS

IPL_CSV = os.path.join(BASE_DIR, "IPL.csv")

# 2026 dataset venue strings -> the naming convention used by IPL.csv for 2024/2025,
# so venue win-rates and pitch stats carry over across seasons.
VENUE_MAP_2026 = {
    "M. Chinnaswamy Stadium, Bangalore":      ("M Chinnaswamy Stadium, Bengaluru", "Bengaluru"),
    "Wankhede Stadium, Mumbai":               ("Wankhede Stadium, Mumbai", "Mumbai"),
    "Barsapara Stadium, Guwahati":            ("Barsapara Cricket Stadium, Guwahati", "Guwahati"),
    "New PCA Cricket Stadium, Mullanpur":     ("Maharaja Yadavindra Singh International Cricket Stadium, Mullanpur", "Chandigarh"),
    "Ekana Cricket Stadium, Lucknow":         ("Bharat Ratna Shri Atal Bihari Vajpayee Ekana Cricket Stadium, Lucknow", "Lucknow"),
    "Eden Gardens, Kolkata":                  ("Eden Gardens, Kolkata", "Kolkata"),
    "MA Chidambaram Stadium, Chennai":        ("MA Chidambaram Stadium, Chepauk, Chennai", "Chennai"),
    "Arun Jaitley Stadium, Delhi":            ("Arun Jaitley Stadium, Delhi", "Delhi"),
    "Narendra Modi Stadium, Ahmedabad":       ("Narendra Modi Stadium, Ahmedabad", "Ahmedabad"),
    "Rajiv Gandhi International Stadium, Hyderabad": ("Rajiv Gandhi International Stadium, Uppal, Hyderabad", "Hyderabad"),
    "Sawai Mansingh Stadium, Jaipur":         ("Sawai Mansingh Stadium, Jaipur", "Jaipur"),
    "HPCA Stadium, Dharamsala":               ("Himachal Pradesh Cricket Association Stadium, Dharamsala", "Dharamsala"),
}

# Dismissals not credited to the bowler (matches IPL.csv bowler_wicket semantics)
NON_BOWLER_WICKETS = {"runout", "run out", "retired hurt", "obstructing the field"}

# IPL.csv uses full franchise names; the 2026 dataset uses abbreviations
FULL_NAME = dict(TEAMS)


def _map_venue(venue: str):
    if venue in VENUE_MAP_2026:
        return VENUE_MAP_2026[venue]
    city = venue.split(",")[-1].strip() if "," in venue else ""
    return venue, city


def load_2026_matches() -> pd.DataFrame:
    df = pd.read_csv(os.path.join(IPL_2026_DIR, "matches.csv"))
    df["iso_date"] = df["date"].apply(
        lambda d: datetime.strptime(d.strip(), "%B %d, %Y").strftime("%Y-%m-%d")
    )
    return df


def load_2026_deliveries() -> pd.DataFrame:
    df = pd.read_csv(os.path.join(IPL_2026_DIR, "deliveries.csv"))
    for col in ["runs_of_bat", "extras", "wide", "legbyes", "byes", "noballs"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    df["wicket_type"] = df["wicket_type"].fillna("").astype(str).str.strip()
    df["player_dismissed"] = df["player_dismissed"].fillna("").astype(str).str.strip()
    return df


def convert_2026_to_ipl_schema() -> pd.DataFrame:
    """Return the 2026 season as ball-by-ball rows in IPL.csv's schema."""
    matches = load_2026_matches().set_index("match_id")
    deliv = load_2026_deliveries()

    # Abandoned / no-result matches carry no winner and are excluded downstream anyway
    completed = matches[matches["match_result"].str.lower() == "completed"]
    deliv = deliv[deliv["match_no"].isin(completed.index)].copy()

    m = completed.loc[deliv["match_no"]]
    m.index = deliv.index

    def win_outcome(row):
        if pd.notna(row["wb_runs"]) and str(row["wb_runs"]).strip() != "":
            return f"{int(float(row['wb_runs']))} runs"
        if pd.notna(row["wb_wickets"]) and str(row["wb_wickets"]).strip() != "":
            return f"{int(float(row['wb_wickets']))} wickets"
        return "NA"

    outcome = completed.apply(win_outcome, axis=1)
    venue_city = completed["venue"].apply(_map_venue)

    is_wide = deliv["wide"] > 0
    is_noball = deliv["noballs"] > 0
    wicket = deliv["wicket_type"] != ""

    out = pd.DataFrame({
        "match_id":       2026_000 + deliv["match_no"],
        "date":           m["iso_date"],
        "match_type":     "T20",
        "event_name":     "Indian Premier League",
        "innings":        deliv["innings"].astype(int),
        "batting_team":   deliv["batting_team"].map(FULL_NAME),
        "bowling_team":   deliv["bowling_team"].map(FULL_NAME),
        "batter":         deliv["striker"],
        "runs_batter":    deliv["runs_of_bat"],
        "balls_faced":    (~is_wide).astype(int),
        "bowler":         deliv["bowler"],
        "valid_ball":     (~is_wide & ~is_noball).astype(int),
        "runs_extras":    deliv["extras"],
        "runs_total":     deliv["runs_of_bat"] + deliv["extras"],
        "runs_bowler":    deliv["runs_of_bat"] + deliv["wide"] + deliv["noballs"],
        "wicket_kind":    deliv["wicket_type"].replace("", pd.NA),
        "player_out":     deliv["player_dismissed"].replace("", pd.NA),
        "bowler_wicket":  (wicket & ~deliv["wicket_type"].str.lower().isin(NON_BOWLER_WICKETS)).astype(int),
        "match_won_by":   m["match_winner"].map(FULL_NAME),
        "win_outcome":    deliv["match_no"].map(outcome),
        "toss_winner":    m["toss_winner"].map(FULL_NAME),
        "toss_decision":  m["toss_decision"].str.lower().map({"bat": "bat", "bowl": "field"}),
        "venue":          deliv["match_no"].map(venue_city.apply(lambda x: x[0])),
        "city":           deliv["match_no"].map(venue_city.apply(lambda x: x[1])),
        "year":           2026,
        "season":         "2026",
        "result_type":    m["super_over_match"].map(lambda s: "tie" if str(s).lower() == "yes" else pd.NA),
        "stage":          m["stage"].map(lambda s: "Unknown" if s == "League" else s),
    })

    missing = out[out["batting_team"].isna() | out["match_won_by"].isna()]
    if len(missing):
        raise ValueError(f"Unmapped team abbreviations in 2026 data: {missing['match_id'].unique()[:5]}")
    return out


def build_combined_ball_by_ball() -> str:
    """Write IPL.csv (2008-2025) + converted 2026 deliveries to one CSV."""
    if not os.path.exists(IPL_CSV):
        raise FileNotFoundError(f"Historical data not found: {IPL_CSV}")

    print(f"Loading historical ball-by-ball data from {IPL_CSV}...")
    hist = pd.read_csv(IPL_CSV, low_memory=False)
    print(f"  {len(hist)} deliveries, {hist['match_id'].nunique()} matches (2008-2025)")

    print(f"Converting IPL 2026 data from {IPL_2026_DIR}...")
    new = convert_2026_to_ipl_schema()
    print(f"  {len(new)} deliveries, {new['match_id'].nunique()} completed matches (2026)")

    combined = pd.concat([hist, new.reindex(columns=hist.columns)], ignore_index=True)
    os.makedirs(RAW_DIR, exist_ok=True)
    combined.to_csv(COMBINED_BALL_BY_BALL_CSV, index=False)
    print(f"Saved combined 2008-2026 data ({len(combined)} deliveries) -> {COMBINED_BALL_BY_BALL_CSV}")
    return COMBINED_BALL_BY_BALL_CSV


if __name__ == "__main__":
    build_combined_ball_by_ball()
