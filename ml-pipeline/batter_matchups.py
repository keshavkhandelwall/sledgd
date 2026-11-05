#!/usr/bin/env python
"""
Batter matchup analysis from the ball-by-ball data in this repo.

    python batter_matchups.py                              # Vaibhav Suryavanshi
    python batter_matchups.py --batter "Virat Kohli"       # any batter in the data
    python batter_matchups.py --batter "Rohit Sharma" --min-balls 20 --baseline all

DATA (nothing is fetched; only files already in the repo are read)
  IPL.csv                    ball-by-ball, IPL 2008-2025
  data/ipl2026/deliveries.csv  ball-by-ball, IPL 2026 (74 matches)
  data/bowler_styles.csv     OPTIONAL bowler -> style lookup (see below)

  The repo's merged file (data/raw/ipl_ball_by_ball_2008_2026.csv) is NOT used:
  its 2026 rows drop the over number, which phase splits need.

SPLITS (each shows balls faced next to the numbers, and the league figure for
the same split so you can see above/below par)
  Season, Phase (powerplay 1-6, middle 7-15, death 16-20), Pace vs spin,
  Bowling type, Innings (setting vs chasing), Balls into innings (settling in),
  Individual bowlers (best / worst / who dismissed him).

DEFINITIONS
  balls faced   deliveries not wides (no-balls count, as on Cricinfo)
  strike rate   100 * runs off the bat / balls faced
  dismissal     batter out on that delivery (retired hurt is not a dismissal)
  average       runs / dismissals ("-" when never dismissed)
  boundary %    fours + sixes as a share of balls faced
  Bowler-based splits (pace/spin, type, bowler) count only dismissals credited
  to the bowler; run-outs are left out there but kept in the other splits.
  "Balls into innings" counts only dismissals on a ball he faced (a run-out
  at the non-striker's end is excluded there; the data has no ball count for
  the non-striker in 2026).
  Super overs (innings 3+) are excluded everywhere, including the league figure.

LEAGUE FIGURE ("par")
  The same split computed over every other batter. Default baseline is the
  seasons the batter has played in (scoring has risen a lot since 2008, so
  an all-time average is an unfair yardstick); --baseline all uses 2008-2026.
  For individual bowlers the par is that bowler's overall strike rate conceded
  to everyone else in the baseline seasons.

SMALL SAMPLES
  Every row shows balls faced and a sample label. The verdict column (above /
  below / within noise) compares his strike rate with par using a 90% interval
  from an innings-clustered bootstrap, and is withheld under 25 balls. A
  "within noise" verdict means the sample cannot tell him from par.

BOWLING STYLE
  The ball-by-ball files have no bowling-style column. Pace vs spin and bowling
  type therefore read data/bowler_styles.csv, a hand-assigned lookup that is
  NOT derived from the match data. Bowlers missing from it are left out of
  those splits (for him and for the league figure) and the coverage is printed.
  Use --no-styles to skip those splits.
"""
import argparse
import difflib
import json
import os
import re
import sys
from datetime import datetime, timezone

import numpy as np
import pandas as pd

BASE = os.path.dirname(os.path.abspath(__file__))
IPL_CSV = os.path.join(BASE, "IPL.csv")
IPL26_CSV = os.path.join(BASE, "data", "ipl2026", "deliveries.csv")
STYLES_CSV = os.path.join(BASE, "data", "bowler_styles.csv")
OUT_DIR = os.path.join(BASE, "outputs", "analysis")

DEFAULT_BATTER = "Vaibhav Suryavanshi"

# Same person, different spellings across the two files (IPL.csv uses initials,
# the 2026 file uses full names, and "Suryavanshi" is spelled "Sooryavanshi" in 2026).
KNOWN_ALIASES = {
    "vaibhav suryavanshi": ["V Suryavanshi", "Vaibhav Sooryavanshi"],
}

# Same bowler under two spellings that the automatic initial + surname matching cannot join
# (the name itself changed between the two files).
EXTRA_BOWLER_ALIASES = [
    ["Varun Chakaravarthy", "CV Varun"],
    ["Natarajan", "T Natarajan"],
    ["Rasikh Salam Dar", "Rasikh Salam"],
    ["Nitish Reddy", "Nithish Kumar Reddy"],
]

NOT_A_DISMISSAL = {"retired hurt", "retired not out"}
NOT_BOWLERS_WICKET = {"run out", "runout", "retired hurt", "retired not out",
                      "retired out", "obstructing the field"}
PHASES = [("Powerplay (ov 1-6)", 0, 5), ("Middle (ov 7-15)", 6, 14), ("Death (ov 16-20)", 15, 19)]
BOOT_REPS = 2000
SEED = 7


# ═════════════════════════════ loading ═════════════════════════════

def load_deliveries() -> pd.DataFrame:
    """IPL.csv (2008-2025) + 2026 deliveries in one schema, super overs removed."""
    cols = ["match_id", "year", "innings", "over", "batter", "bowler", "balls_faced",
            "valid_ball", "runs_batter", "runs_not_boundary", "wicket_kind", "player_out",
            "bowler_wicket", "batting_team", "bowling_team", "date"]
    h = pd.read_csv(IPL_CSV, usecols=cols, low_memory=False)
    h = h[h["innings"] <= 2].copy()
    hist = pd.DataFrame({
        # IPL.csv's `season` is labelled '2007/08', '2009/10', '2020/21' for some years, so use the
        # calendar year of the match instead (each IPL season is played within one calendar year)
        "season": h["year"].astype(int),
        "match": h["match_id"].astype(str),
        "date": pd.to_datetime(h["date"]),
        "innings": h["innings"].astype(int),
        "over": h["over"].astype(int),                       # 0-19, 0 = first over
        "batter": h["batter"],
        "bowler": h["bowler"],
        "faced": h["balls_faced"].astype(int),
        "runs": h["runs_batter"].astype(int),
        "boundary": (h["runs_batter"].isin([4, 6]) & ~h["runs_not_boundary"].astype(bool)).astype(int),
        "wicket_kind": h["wicket_kind"].astype("string").str.lower(),
        "player_out": h["player_out"],
        "bowler_wicket": h["bowler_wicket"].fillna(0).astype(int),
        "batting_team": h["batting_team"],
    })

    d = pd.read_csv(IPL26_CSV)
    d = d[d["innings"] <= 2].copy()
    for c in ["runs_of_bat", "wide", "noballs"]:
        d[c] = pd.to_numeric(d[c], errors="coerce").fillna(0).astype(int)
    wk = d["wicket_type"].astype("string").str.lower().str.strip()
    new = pd.DataFrame({
        "season": 2026,
        "match": "2026-" + d["match_no"].astype(str),
        "date": pd.to_datetime(d["date"], format="%b %d, %Y"),
        "innings": d["innings"].astype(int),
        "over": np.floor(d["over"].astype(float) + 1e-9).astype(int),
        "batter": d["striker"],
        "bowler": d["bowler"],
        "faced": (d["wide"] == 0).astype(int),
        # 2026 data has no overthrow flag, so every 4 or 6 off the bat counts as a boundary
        "runs": d["runs_of_bat"],
        "boundary": d["runs_of_bat"].isin([4, 6]).astype(int),
        "wicket_kind": wk.str.replace("runout", "run out").str.replace("hitwicket", "hit wicket"),
        "player_out": d["player_dismissed"],
        "batting_team": d["batting_team"],
    })
    new["bowler_wicket"] = (new["wicket_kind"].notna() & ~new["wicket_kind"].isin(NOT_BOWLERS_WICKET)).astype(int)

    df = pd.concat([hist, new], ignore_index=True)
    df["order"] = np.arange(len(df))                          # file order = delivery order (checked)
    df["is_out"] = (df["player_out"].notna() & df["wicket_kind"].notna()
                    & ~df["wicket_kind"].isin(NOT_A_DISMISSAL)).astype(int)
    df["innings_key"] = df["match"] + "|" + df["innings"].astype(str)
    return df


# ═════════════════════════════ names ═════════════════════════════

def _tokens(name: str):
    t = re.sub(r"[.\-']", " ", str(name)).split()
    return t


def _is_initials(token: str) -> bool:
    return bool(re.fullmatch(r"[A-Z]{1,3}", token))


def _name_keys(name: str) -> set:
    """(first letter, surname) keys a spelling could match on.
    'JJ Bumrah' -> {(j, bumrah)}; 'Jasprit Bumrah' -> {(j, bumrah)};
    'M Prasidh Krishna' -> {(m, krishna), (p, krishna)}."""
    t = _tokens(name)
    if len(t) < 2:
        return {(t[0][:1].lower(), "")} if t else set()
    sur = t[-1].lower()
    # first letter of the first token; for initials-style names also the first letter of any
    # spelled-out given name ('M Prasidh Krishna' -> p). Middle initials are ignored on purpose:
    # 'RD Chahar' (Rahul) must not match 'Deepak Chahar' through its D.
    letters = {t[0][0].lower()} | ({x[0].lower() for x in t[1:-1]} if _is_initials(t[0]) else set())
    return {(l, sur) for l in letters}


def build_alias_map(names, extra_groups=()):
    """Map each spelling to one canonical spelling when two spellings are clearly
    the same person (one initials-style + one full-style name sharing first
    initial and surname). A group with more than one full-style or more than
    one initials-style name is ambiguous, is left unmerged and is reported."""
    names = sorted({n for n in names if isinstance(n, str)})
    groups = {}
    for n in names:
        for k in _name_keys(n):
            groups.setdefault(k, set()).add(n)
    parent = {n: n for n in names}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    ambiguous = []
    for key, members in groups.items():
        if len(members) < 2:
            continue
        init = [m for m in members if _is_initials(_tokens(m)[0])]
        full = [m for m in members if m not in init]
        if len(init) <= 1 and len(full) <= 1:
            root = find(sorted(members)[0])
            for m in members:
                parent[find(m)] = root
        else:
            ambiguous.append((key, sorted(members)))
    for grp in extra_groups:                                   # explicit aliases win
        grp = [g for g in grp if g in parent]
        for g in grp[1:]:
            parent[find(g)] = find(grp[0])
    # canonical = the full-style spelling when there is one
    members = {}
    for n in names:
        members.setdefault(find(n), []).append(n)
    canon = {}
    for root, ms in members.items():
        best = sorted(ms, key=lambda m: (_is_initials(_tokens(m)[0]), -len(m)))[0]
        for m in ms:
            canon[m] = best
    return canon, ambiguous


def resolve_batter(df: pd.DataFrame, query: str, also=()):
    """Data spellings for the requested batter. Returns (spellings, note, unmerged).

    IPL.csv writes 'V Kohli' while the 2026 file writes 'Virat Kohli', so one batter
    usually has two spellings. They are joined when it is unambiguous (same first
    initial + surname, one spelling of each style). When it is not, only the typed
    spelling is used and the other candidates are returned in `unmerged` so the
    caller can warn; pass them back with --also if they are the same person."""
    key = " ".join(_tokens(query)).lower()
    names = sorted(set(df["batter"].dropna()) | set(df["player_out"].dropna()))
    missing = [n for n in also if n not in names]
    if missing:
        raise SystemExit(f"--also spelling(s) not found in the data: {missing}")
    extra = list(also)
    if key in KNOWN_ALIASES:
        found = [n for n in KNOWN_ALIASES[key] if n in names]
        return sorted(set(found) | set(extra)), "built-in alias list", []

    canon, ambiguous = build_alias_map(names)
    exact = [n for n in names if " ".join(_tokens(n)).lower() == key]
    if exact:
        seed = exact[0]
        group = [n for n in names if canon[n] == canon[seed]]
        how = "exact spelling" + (" joined with its other spelling" if len(group) > 1 else "")
    else:
        t = _tokens(query)
        cand = set()
        if len(t) >= 2:
            cand = {n for n in names if _tokens(n) and _tokens(n)[-1].lower() == t[-1].lower()
                    and _name_keys(n) & _name_keys(query)}
        if not cand:
            close = difflib.get_close_matches(query, names, n=5, cutoff=0.6)
            raise SystemExit(f"No batter matching '{query}'. Closest spellings in the data: {close}")
        groups = {canon[n] for n in cand}
        if len(groups) > 1:
            raise SystemExit(f"'{query}' is ambiguous. Candidates: {sorted(cand)}. Re-run with an exact spelling.")
        group, how = sorted(cand), "matched on first initial + surname"
    unmerged = sorted({m for _, ms in ambiguous if set(ms) & set(group) for m in ms} - set(group) - set(extra))
    return sorted(set(group) | set(extra)), how + (" + --also" if extra else ""), unmerged


# ═════════════════════════════ bowler styles ═════════════════════════════

def load_styles(path):
    """{spelling: (category, type, confidence)} from the hand-assigned lookup, or {}."""
    if not path or not os.path.exists(path):
        return {}
    s = pd.read_csv(path, comment="#")
    out = {}
    for r in s.itertuples():
        for n in str(r.names).split("|"):
            out[n.strip()] = (r.category, "pace" if "pace" in r.category.lower() else "spin", r.confidence)
    return out


# ═════════════════════════════ statistics ═════════════════════════════

def stats_frame(g: pd.DataFrame, out_col: str) -> dict:
    balls, runs = int(g["faced"].sum()), int(g["runs"].sum())
    outs = int(g[out_col].sum())
    return {
        "balls": balls, "runs": runs,
        "sr": 100 * runs / balls if balls else np.nan,
        "outs": outs,
        "avg": runs / outs if outs else np.nan,
        "bnd": 100 * g.loc[g["faced"] == 1, "boundary"].sum() / balls if balls else np.nan,
    }


def sample_label(balls: int) -> str:
    if balls < 25:
        return "anecdotal"
    if balls < 60:
        return "small"
    if balls < 150:
        return "moderate"
    return "reasonable"


def boot_sr_ci(g: pd.DataFrame, rng, reps=BOOT_REPS):
    """90% interval for strike rate, resampling whole innings."""
    per = g.groupby("innings_key").agg(r=("runs", "sum"), b=("faced", "sum"))
    if len(per) < 2 or per["b"].sum() == 0:
        return (np.nan, np.nan)
    r, b = per["r"].to_numpy(float), per["b"].to_numpy(float)
    idx = rng.integers(0, len(per), size=(reps, len(per)))
    bb = b[idx].sum(axis=1)
    ok = bb > 0
    sr = 100 * r[idx].sum(axis=1)[ok] / bb[ok]
    return (float(np.percentile(sr, 5)), float(np.percentile(sr, 95)))


def verdict(mine: dict, ci, par_sr: float) -> str:
    if mine["balls"] < 25 or np.isnan(par_sr) or np.isnan(ci[0]):
        return "n/a (too few balls)"
    if ci[0] > par_sr:
        return "above par"
    if ci[1] < par_sr:
        return "below par"
    return "within noise"


def split_table(mine: pd.DataFrame, league: pd.DataFrame, col: str, order, out_col: str, rng):
    """One row per value of `col`: his numbers, league numbers, verdict."""
    rows = []
    for val in order:
        gm, gl = mine[mine[col] == val], league[league[col] == val]
        m, l = stats_frame(gm, out_col), stats_frame(gl, out_col)
        ci = boot_sr_ci(gm, rng) if m["balls"] else (np.nan, np.nan)
        rows.append({"split": val, **m, "sample": sample_label(m["balls"]),
                     "sr_ci": ci, "lg_sr": l["sr"], "lg_avg": l["avg"], "lg_bnd": l["bnd"],
                     "lg_balls": l["balls"], "verdict": verdict(m, ci, l["sr"])})
    return rows


# ═════════════════════════════ tagging ═════════════════════════════

def add_tags(df: pd.DataFrame, styles: dict, bowler_canon: dict) -> pd.DataFrame:
    df = df.copy()
    df["bowler_c"] = df["bowler"].map(bowler_canon).fillna(df["bowler"])
    df["phase"] = pd.cut(df["over"], [-1, 5, 14, 19], labels=[p[0] for p in PHASES]).astype(str)
    df["bowl_cat"] = df["bowler"].map(lambda b: styles.get(b, (None, None, None))[0])
    df["bowl_type"] = df["bowler"].map(lambda b: styles.get(b, (None, None, None))[1])
    df["bowl_conf"] = df["bowler"].map(lambda b: styles.get(b, (None, None, None))[2])
    df["inn_label"] = df["innings"].map({1: "Setting (1st innings)", 2: "Chasing (2nd innings)"})
    df["bowler_out"] = ((df["is_out"] == 1) & (df["bowler_wicket"] == 1)).astype(int)
    # balls the batter has faced in this innings, counted up to and including this ball
    key = df["innings_key"] + "|" + df["batter"].astype(str)
    df["nth_ball"] = df["faced"].groupby(key).cumsum()
    df["settle"] = pd.cut(df["nth_ball"], [0, 10, 20, 10_000],
                          labels=["Balls 1-10", "Balls 11-20", "Ball 21+"]).astype(str)
    # a dismissal counts toward "balls into innings" only if it came on a ball the dismissed batter faced
    df["out_on_faced"] = ((df["is_out"] == 1) & (df["player_out"] == df["batter"])).astype(int)
    # openers = the first two different strikers of each innings. The 2026 file has no batting
    # position or non-striker, so this one rule is used for every season. It picks the number 3
    # instead on the rare innings where an opener falls without ever taking strike.
    first = df.drop_duplicates(["innings_key", "batter"]).sort_values("order")
    first = first[first.groupby("innings_key").cumcount() < 2]
    pairs = set(zip(first["innings_key"], first["batter"]))
    df["is_opener"] = [k in pairs for k in zip(df["innings_key"], df["batter"])]
    return df


# ═════════════════════════════ analysis ═════════════════════════════

def run(batter_query, min_balls, baseline, styles_path, use_styles, also=(), seed=SEED):
    rng = np.random.default_rng(seed)
    raw = load_deliveries()
    spellings, how, unmerged_batter = resolve_batter(raw, batter_query, also)
    names_for_canon = set(raw["bowler"].dropna())
    bowler_canon, ambiguous = build_alias_map(names_for_canon, EXTRA_BOWLER_ALIASES)

    styles = load_styles(styles_path) if use_styles else {}
    df = add_tags(raw, styles, bowler_canon)

    is_me_bat = df["batter"].isin(spellings)
    is_me_out = df["player_out"].isin(spellings) & (df["is_out"] == 1)
    my_seasons = sorted(df.loc[is_me_bat, "season"].unique())
    if not my_seasons:
        raise SystemExit(f"{batter_query}: no deliveries faced in the data")
    base_seasons = list(range(2008, 2027)) if baseline == "all" else my_seasons

    # Rows that belong to him: deliveries he faced, plus run-outs at the non-striker's end
    mine = df[is_me_bat | (is_me_out & ~is_me_bat)].copy()
    mine.loc[~mine["batter"].isin(spellings), ["faced", "runs", "boundary"]] = 0   # not his delivery
    mine["is_out"] = ((mine["is_out"] == 1) & mine["player_out"].isin(spellings)).astype(int)
    mine["bowler_out"] = ((mine["is_out"] == 1) & (mine["bowler_wicket"] == 1)).astype(int)
    mine["out_on_faced"] = ((mine["is_out"] == 1) & mine["batter"].isin(spellings)).astype(int)
    league = df[df["season"].isin(base_seasons) & ~is_me_bat & ~df["player_out"].isin(spellings)].copy()

    total = stats_frame(mine, "is_out")
    result = {
        "batter_query": batter_query, "spellings": spellings, "resolved_by": how,
        "seasons": [int(s) for s in my_seasons], "baseline": baseline,
        "baseline_seasons": [int(s) for s in base_seasons],
        "innings": int(mine.loc[mine["faced"] == 1, "innings_key"].nunique()),
        "deliveries_bowled_to_him": int(is_me_bat.sum()),
        "wides_faced": int((is_me_bat & (df["faced"] == 0)).sum()),
        "overall": total,
        "league_overall": stats_frame(league, "is_out"),
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "min_balls": min_balls, "use_styles": use_styles,
        "unmerged_batter_spellings": unmerged_batter,
        # only the ambiguous spellings that matter here: bowlers he actually faced
        "ambiguous_aliases": [(f"{k[0]} {k[1]}", m) for k, m in ambiguous
                              if set(m) & set(df.loc[is_me_bat & (df["faced"] == 1), "bowler"])],
    }
    t = {}
    t["season"] = split_table(mine, league, "season", my_seasons, "is_out", rng)
    t["phase"] = split_table(mine, league, "phase", [p[0] for p in PHASES], "is_out", rng)
    t["innings"] = split_table(mine, league, "inn_label", ["Setting (1st innings)", "Chasing (2nd innings)"], "is_out", rng)
    t["settle"] = split_table(mine, league, "settle", ["Balls 1-10", "Balls 11-20", "Ball 21+"], "out_on_faced", rng)

    if use_styles:
        known_me = mine[mine["bowl_type"].notna()]
        known_lg = league[league["bowl_type"].notna()]
        result["style_coverage"] = {
            "his_balls_with_known_style": int(known_me["faced"].sum()),
            "his_balls_total": int(mine["faced"].sum()),
            "league_balls_with_known_style_pct": round(100 * known_lg["faced"].sum() / max(league["faced"].sum(), 1), 1),
            "his_balls_on_medium_confidence_labels": int(known_me.loc[known_me["bowl_conf"] == "medium", "faced"].sum()),
            "unknown_bowlers_to_him": sorted(mine.loc[mine["bowl_type"].isna() & (mine["faced"] == 1), "bowler"].unique().tolist()),
        }
        t["type"] = split_table(known_me, known_lg, "bowl_type", ["pace", "spin"], "bowler_out", rng)
        for r in t["type"]:
            r["split"] = r["split"].capitalize()
        cats = ["RH pace", "LH pace", "RH off-spin", "RH leg-spin", "LH orthodox", "LH wrist-spin"]
        t["category"] = split_table(known_me, known_lg, "bowl_cat", cats, "bowler_out", rng)
        t["type_x_phase"] = []
        for ph in [p[0] for p in PHASES]:
            sub = split_table(known_me[known_me["phase"] == ph], known_lg[known_lg["phase"] == ph],
                              "bowl_type", ["pace", "spin"], "bowler_out", rng)
            for r in sub:
                r["split"] = f"{ph} vs {r['split']}"
            t["type_x_phase"] += sub
        # like for like: par from other openers only (separate rng keeps the tables above unchanged)
        rng_op = np.random.default_rng(seed + 1)
        op_lg = known_lg[known_lg["is_opener"]]
        t["opener_type"] = split_table(known_me, op_lg, "bowl_type", ["pace", "spin"], "bowler_out", rng_op)
        for r in t["opener_type"]:
            r["split"] = r["split"].capitalize()
        t["opener_category"] = split_table(known_me, op_lg, "bowl_cat", cats, "bowler_out", rng_op)
        his = mine[(mine["faced"] == 1)]
        result["opener_check"] = {
            "innings_opened": int(his.loc[his["is_opener"], "innings_key"].nunique()),
            "innings_batted": int(his["innings_key"].nunique()),
            "other_openers_balls": int(op_lg["faced"].sum()),
        }

    # Individual bowlers (spellings merged), bowler-credited dismissals only
    bowl_par = league.groupby("bowler_c").apply(
        lambda g: pd.Series({"par_sr": 100 * g["runs"].sum() / max(g["faced"].sum(), 1),
                             "par_balls": int(g["faced"].sum())}), include_groups=False)
    per = mine[mine["faced"] == 1].groupby("bowler_c").apply(
        lambda g: pd.Series(stats_frame(g, "bowler_out")), include_groups=False)
    per = per.join(bowl_par, how="left")
    per["spellings"] = mine.groupby("bowler_c")["bowler"].agg(lambda s: sorted(set(s)))
    result["bowler_table"] = per.reset_index().rename(columns={"bowler_c": "bowler"}).to_dict("records")
    innings_score = mine.groupby("innings_key")["runs"].sum()
    innings_balls = mine.groupby("innings_key")["faced"].sum()
    dis = mine[mine["is_out"] == 1].copy()
    dis["score"] = dis["innings_key"].map(innings_score)
    dis["balls_in_innings"] = dis["innings_key"].map(innings_balls)
    result["dismissals"] = (
        dis[["season", "date", "innings", "over", "bowler_c", "wicket_kind", "score", "balls_in_innings"]]
        .assign(date=lambda x: x["date"].dt.strftime("%Y-%m-%d"))
        .rename(columns={"bowler_c": "bowler"}).to_dict("records"))
    result["runouts_excluded_from_bowler_splits"] = int(((mine["is_out"] == 1) & (mine["bowler_wicket"] == 0)).sum())
    result["tables"] = t
    result["checks"] = data_checks(result, mine, spellings)
    return result


def data_checks(res, mine, spellings):
    """Self-consistency checks, plus a cross-check against the repo's own 2026 summary table."""
    out = []
    o = res["overall"]
    for key, label in [("phase", "phase"), ("innings", "setting/chasing"), ("settle", "balls-into-innings")]:
        tb = res["tables"][key]
        balls = sum(r["balls"] for r in tb)
        out.append((f"{label} splits add up to overall balls ({balls} vs {o['balls']})", balls == o["balls"]))
    if res["use_styles"]:
        unk = int(mine.loc[mine["bowl_type"].isna(), "faced"].sum())
        tot = sum(r["balls"] for r in res["tables"]["type"]) + unk
        out.append((f"pace + spin + unlabelled bowlers add up to overall balls ({tot} vs {o['balls']})", tot == o["balls"]))
    # IPL 2026: batting_stats.csv is a snapshot of the first 39 matches; recompute the same window
    bs = os.path.join(BASE, "data", "ipl2026", "batting_stats.csv")
    mt = os.path.join(BASE, "data", "ipl2026", "matches.csv")
    if os.path.exists(bs) and os.path.exists(mt):
        snap = pd.read_csv(bs)
        row = snap[snap["batsman"].isin(spellings)]
        if len(row):
            row = row.iloc[0]
            cutoff = int(pd.read_csv(mt)["match_id"].max())
            m26 = mine[mine["season"] == 2026]
            win = m26[m26["match"].str.split("-").str[1].astype(int) <= cutoff]
            runs, balls = int(win["runs"].sum()), int(win["faced"].sum())
            fours = int(((win["runs"] == 4) & (win["faced"] == 1)).sum())
            sixes = int(((win["runs"] == 6) & (win["faced"] == 1)).sum())
            mine_v = (runs, balls, fours, sixes)
            snap_v = (int(row["runs"]), int(row["balls_faced"]), int(row["fours"]), int(row["sixes"]))
            gap = max(abs(a - b) for a, b in zip(mine_v, snap_v))
            verdict_ = "exact" if gap == 0 else ("near (the repo's two files differ slightly)" if gap <= 2 else "MISMATCH")
            out.append((f"2026 first {cutoff} matches vs data/ipl2026/batting_stats.csv, {verdict_}: "
                        f"runs {runs}/{snap_v[0]}, balls {balls}/{snap_v[1]}, fours {fours}/{snap_v[2]}, sixes {sixes}/{snap_v[3]}",
                        gap <= 2))
    return out


# ═════════════════════════════ report ═════════════════════════════

def clean(o):
    """Make results JSON-safe: numpy -> python, NaN -> None."""
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, (float, np.floating)):
        return None if np.isnan(o) else float(o)
    if isinstance(o, (pd.Timestamp, datetime)):
        return str(o)
    return o


def f(x, nd=1, dash="-"):
    return dash if x is None or (isinstance(x, float) and np.isnan(x)) else f"{x:.{nd}f}"


def md_split(title, rows, note=""):
    out = [f"### {title}", ""]
    if note:
        out += [note, ""]
    out += ["| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |",
            "|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|"]
    for r in rows:
        shown = not np.isnan(r["sr_ci"][0]) and not r["verdict"].startswith("n/a")
        ci = f" [{r['sr_ci'][0]:.0f}-{r['sr_ci'][1]:.0f}]" if shown else ""
        out.append(f"| {r['split']} | {r['balls']} | {r['runs']} | {f(r['sr'])} | {r['outs']} | "
                   f"{f(r['avg'])} | {f(r['bnd'])} | {f(r['lg_sr'])} | {f(r['lg_avg'])} | {f(r['lg_bnd'])} | "
                   f"{r['sample']} | {r['verdict']}{ci} |")
    out.append("")
    return out


def render(res) -> str:
    o, lo = res["overall"], res["league_overall"]
    name = res["spellings"][-1] if res["spellings"] else res["batter_query"]
    L = [f"# Batter matchup analysis: {res['batter_query']}", "",
         f"_Generated {res['generated']} from IPL.csv + data/ipl2026/deliveries.csv. No external data._", ""]
    L += ["## Read this first", "",
          f"- **Sample:** {o['balls']} balls faced in {res['innings']} innings "
          f"({', '.join(map(str, res['seasons']))}). Splits cut this into pieces of a few dozen balls or fewer; "
          "treat anything labelled *anecdotal* or *small* as a story, not a finding.",
          "- **Verdicts** use a 90% interval from resampling whole innings. *Within noise* means the sample cannot "
          "separate him from par. The interval is still optimistic with this few innings.",
          f"- **Par** = every other batter, {'all IPL seasons 2008-2026' if res['baseline']=='all' else 'seasons ' + ', '.join(map(str, res['baseline_seasons'])) + ' only'}. "
          f"League overall: SR {f(lo['sr'])}, avg {f(lo['avg'])}, boundary% {f(lo['bnd'])}.",
          "- **Par includes every batter**, not only openers. Phase and balls-into-innings splits compare like with like. "
          "The bowler table does not adjust for batting position; pace vs spin is shown again against other openers below.",
          f"- **Spellings merged:** {', '.join(res['spellings'])} ({res['resolved_by']}).", ""]
    if res.get("unmerged_batter_spellings"):
        L += ["- **Possible other spellings NOT included** (ambiguous, so left out): "
              + ", ".join(res["unmerged_batter_spellings"]) + ". If one is the same batter, re-run with `--also \"<spelling>\"`.", ""]
    if res["use_styles"]:
        c = res["style_coverage"]
        L += ["- **Bowling style is not in the match data.** Pace/spin and bowling-type splits use `data/bowler_styles.csv`, "
              "a hand-assigned lookup that has not been verified against any source. "
              f"It covers {c['his_balls_with_known_style']} of his {c['his_balls_total']} balls and "
              f"{c['league_balls_with_known_style_pct']}% of league balls; the rest are left out of those splits. "
              f"{c['his_balls_on_medium_confidence_labels']} of his covered balls come from bowlers labelled "
              "medium confidence.", ""]
    else:
        L += ["- **Bowling style splits skipped** (`--no-styles`): the data has no bowling-style column.", ""]
    L += ["## Overall", "",
          f"{o['runs']} runs off {o['balls']} balls, SR {f(o['sr'])}, {o['outs']} dismissals, avg {f(o['avg'])}, "
          f"boundary% {f(o['bnd'])}. League: SR {f(lo['sr'])}, avg {f(lo['avg'])}, boundary% {f(lo['bnd'])}.", ""]
    t = res["tables"]
    L += md_split("By season", t["season"])
    L += md_split("By phase", t["phase"])
    if res["use_styles"]:
        L += md_split("Pace vs spin", t["type"],
                      "Bowler-credited dismissals only. Style labels are hand-assigned (see above).")
        L += md_split("Bowling type", t["category"], "Same caveats as pace vs spin; most rows are small.")
        L += md_split("Phase x pace/spin", t["type_x_phase"], "Smallest cuts in the report. Read as anecdotes.")
        oc = res["opener_check"]
        note = (f"Same numbers as above, but League columns are other openers only ({oc['other_openers_balls']:,} balls), "
                "because openers face a different mix of bowlers and fields. An opener here is one of the first two "
                f"different strikers of an innings; on that rule this batter opened {oc['innings_opened']} of "
                f"{oc['innings_batted']} innings.")
        L += md_split("Pace vs spin against other openers", t["opener_type"], note)
        L += md_split("Bowling type against other openers", t["opener_category"], "Same caveats; most rows are small.")
    L += md_split("Setting vs chasing", t["innings"])
    L += md_split("Settling in (balls into his innings)", t["settle"],
                  "Dismissals counted only when he was out on a ball he faced.")

    mb = res["min_balls"]
    bt = pd.DataFrame(res["bowler_table"])
    q = bt[bt["balls"] >= mb].copy() if len(bt) else bt
    L += [f"## Individual bowlers (minimum {mb} balls faced)", "",
          f"{len(q)} of {len(bt)} bowlers qualify; the rest faced fewer than {mb} balls and are excluded from best/worst. "
          "Par = that bowler's overall SR conceded to every other batter in the baseline seasons. "
          "Bowler-credited dismissals only; spellings of the same bowler are merged.", ""]
    hdr = ["| Bowler | Balls | Runs | SR | Outs | Bnd% | Bowler's usual SR conceded | SR vs usual |", "|---|--:|--:|--:|--:|--:|--:|--:|"]
    def rows(d):
        return [f"| {r.bowler} | {int(r.balls)} | {int(r.runs)} | {f(r.sr)} | {int(r.outs)} | {f(r.bnd)} | "
                f"{f(r.par_sr)} | {r.diff:+.0f} |" for r in d.itertuples()]
    if len(q):
        q = q.assign(diff=q["sr"] - q["par_sr"]).dropna(subset=["diff"])
        L += ["Ranked by strike rate against the bowler's usual SR conceded (so a spinner who normally concedes 128 "
              "is not judged against a death bowler who concedes 166). The Outs column matters: a high SR with "
              "dismissals is a mixed result, not a clean win.", ""]
        L += ["**Best matchups (furthest above the bowler's usual):**", ""] + hdr + rows(q.sort_values("diff", ascending=False).head(5)) + [""]
        L += ["**Worst matchups (furthest below the bowler's usual):**", ""] + hdr + rows(q.sort_values("diff").head(5)) + [""]
        L += ["_A positive 'SR vs usual' in the worst list means he still beat that bowler's norm; only the ranking is relative._", ""]
        L += [f"**All {len(q)} qualifying bowlers, by balls faced:**", ""] + hdr + rows(q.sort_values("balls", ascending=False)) + [""]
    else:
        L += [f"No bowler reached {mb} balls.", ""]
    dis = pd.DataFrame(res["dismissals"])
    if len(dis):
        L += ["**Every dismissal:**", "", "| Season | Date | Inns | Over | Bowler | How | Innings score (balls) |", "|---|---|--:|--:|---|---|---|"]
        L += [f"| {r.season} | {r.date} | {r.innings} | {r.over + 1} | {r.bowler} | {r.wicket_kind} | {r.score} ({r.balls_in_innings}) |"
              for r in dis.itertuples()]
        L += [""]
    L += [f"_{res['runouts_excluded_from_bowler_splits']} run-out(s) are excluded from bowler-based splits._", ""]
    L += ["## Data checks", ""]
    L += [f"- {'PASS' if ok else 'FAIL'}: {text}" for text, ok in res["checks"]]
    L += [""]
    if res["ambiguous_aliases"]:
        L += ["## Data notes", "",
              "Bowler spellings that might be the same person but were NOT merged because more than one candidate "
              "shares the initial and surname (each stays separate, which can split a bowler's balls across two rows): "
              + "; ".join(", ".join(m) for _, m in res["ambiguous_aliases"]) + ".", ""]
    return "\n".join(L)


def main():
    ap = argparse.ArgumentParser(description="Batter matchup analysis from the repo's ball-by-ball data.")
    ap.add_argument("--batter", default=DEFAULT_BATTER, help=f"batter name (default: {DEFAULT_BATTER})")
    ap.add_argument("--min-balls", type=int, default=12, help="minimum balls for best/worst bowler lists (default 12)")
    ap.add_argument("--baseline", choices=["same-seasons", "all"], default="same-seasons",
                    help="league yardstick: seasons the batter played in (default) or all of 2008-2026")
    ap.add_argument("--also", action="append", default=[], metavar="SPELLING",
                    help="extra data spelling of the same batter (repeatable)")
    ap.add_argument("--styles", default=STYLES_CSV, help="bowler style lookup CSV")
    ap.add_argument("--no-styles", action="store_true", help="skip pace/spin and bowling-type splits")
    ap.add_argument("--out-dir", default=OUT_DIR, help="where to write the .md and .json")
    ap.add_argument("--print", dest="show", action="store_true", help="also print the report")
    a = ap.parse_args()

    res = run(a.batter, a.min_balls, a.baseline, a.styles, not a.no_styles, a.also)
    text = render(res)
    os.makedirs(a.out_dir, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "_", a.batter.lower()).strip("_")
    md = os.path.join(a.out_dir, f"{slug}_matchups.md")
    js = os.path.join(a.out_dir, f"{slug}_matchups.json")
    with open(md, "w", encoding="utf-8") as fh:
        fh.write(text)
    with open(js, "w", encoding="utf-8") as fh:
        json.dump(clean(res), fh, indent=2)
    if a.show:
        print(text)
    print(f"Wrote {md}\n      {js}")


if __name__ == "__main__":
    main()
