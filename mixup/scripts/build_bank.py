"""
Builds the Mix-Up question bank from Cricsheet: every prompt with the full list of players who answer it,
each answer graded from a single (everyone thinks of them) to a six (hardly anyone does).

    python -I -X utf8 mixup/scripts/build_bank.py

Needs, in ml-pipeline/data/raw/cricsheet/ (not in git; from cricsheet.org, ODC-By licence, credited in the game):
tests_json.zip, odis_json.zip, t20s_json.zip, people.csv, names.csv, and leagues/*.zip.
Writes mixup/public/_bank/: players.json, prompts-N.json shards and index.json; and mixup/public/names.json.

Records start around 2002 for internationals and miss some matches; Afghanistan's men's matches are withheld.
Prompts therefore ask about things that happened ("hit a six for India against Pakistan"), never career totals.
"""
import csv
import hashlib
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "ml-pipeline/data/raw/cricsheet"
OUT = ROOT / "mixup/public/_bank"      # served only through the Worker, which refuses outside requests
PUBLIC = ROOT / "mixup/public"
sys.path.insert(0, str(ROOT / "stumpd-backend/scripts"))
from build_longshot import FAN_NAMES, fan_name  # noqa: E402  names fans use
sys.modules.setdefault("pandas", type(sys)("pandas"))   # only its name list is needed, not pandas
from build_longshot_ipl import FULL  # noqa: E402
sys.path.insert(0, str(Path(__file__).resolve().parent))
from team_prompts import team_prompts  # noqa: E402

SHARD = 250                         # prompts per bank file

# Brothers who all played top-level cricket, by the names players.json shows. Wikidata misses some of these
# families, or links only one way. "Ben Curran" still finds BJ Curran: guesses match initials too.
SIBLINGS = [
    ["Sam Curran", "Tom Curran", "BJ Curran"], ["Hardik Pandya", "Krunal Pandya"], ["Irfan Pathan", "Yusuf Pathan"],
    ["Mitchell Marsh", "Shaun Marsh"], ["Kamran Akmal", "Umar Akmal", "Adnan Akmal"], ["Morne Morkel", "Albie Morkel"],
    ["Michael Hussey", "David Hussey"], ["Andy Flower", "Grant Flower"], ["Brendon McCullum", "Nathan McCullum"],
    ["J Overton", "C Overton"], ["Joe Root", "WT Root"], ["Naseem Shah", "Hunain Shah", "Ubaid Shah"],
    ["Dwayne Bravo", "Darren Bravo"], ["Kevin O'Brien", "Niall O'Brien"], ["Hamish Marshall", "James Marshall"],
    ["Tamim Iqbal", "Nafees Iqbal"],
]

LEAGUES = {  # file: (code, name in prompts, franchise prompts?)
    "ipl": ("IPL", "the IPL", True), "wpl": ("WPL", "the WPL", True), "bbl": ("BBL", "the Big Bash", True), "wbb": ("WBBL", "the WBBL", True),
    "psl": ("PSL", "the PSL", True), "cpl": ("CPL", "the CPL", True), "hnd": ("HND", "The Hundred", True), "sat": ("SA20", "the SA20", True),
    "ilt": ("ILT20", "the ILT20", True), "mlc": ("MLC", "Major League Cricket", True), "sma": ("SMAT", "the Syed Mushtaq Ali Trophy", True),
    "bpl": ("BPL", "the BPL", False), "lpl": ("LPL", "the LPL", False), "ntb": ("BLAST", "England's T20 Blast", False),
}
LEAGUE_NAME = {code: name for code, name, _ in LEAGUES.values()}
FRANCHISES = {code for code, _, f in LEAGUES.values() if f}
RENAMED = {
    "Delhi Daredevils": "Delhi Capitals", "Kings XI Punjab": "Punjab Kings", "Royal Challengers Bangalore": "Royal Challengers Bengaluru",
    "Rising Pune Supergiants": "Rising Pune Supergiant", "Southern Brave": "Southern Brave", "Durban's Super Giants": "Durban Super Giants",
}
IPL_SHORT = {
    "Chennai Super Kings": "CSK", "Mumbai Indians": "MI", "Royal Challengers Bengaluru": "RCB", "Kolkata Knight Riders": "KKR", "Rajasthan Royals": "RR",
    "Sunrisers Hyderabad": "SRH", "Delhi Capitals": "Delhi (Daredevils or Capitals)", "Punjab Kings": "Punjab (Kings XI or Kings)", "Gujarat Titans": "GT",
    "Lucknow Super Giants": "LSG",
}
MEN = ["India", "Australia", "England", "Pakistan", "South Africa", "New Zealand", "Sri Lanka", "West Indies", "Bangladesh", "Zimbabwe", "Ireland"]
WOMEN = ["India", "Australia", "England", "New Zealand", "South Africa", "West Indies", "Sri Lanka", "Pakistan", "Bangladesh", "Ireland"]
SIDES = set(MEN) | {"Afghanistan", "Netherlands", "Scotland", "Nepal", "United Arab Emirates", "United States of America", "Namibia", "Oman", "Kenya", "Canada"}
PEOPLE = {"India": "Indian", "Australia": "Australian", "England": "English", "Pakistan": "Pakistani", "South Africa": "South African",
          "New Zealand": "New Zealander", "Sri Lanka": "Sri Lankan", "West Indies": "West Indian", "Bangladesh": "Bangladeshi", "Zimbabwe": "Zimbabwean",
          "Ireland": "Irish player", "Afghanistan": "Afghan", "Netherlands": "Dutch player", "Scotland": "Scot"}
EVENTS = {  # Cricsheet event name -> how fans say it
    "ICC World Cup": "World Cup", "World Cup": "World Cup", "ICC Cricket World Cup": "World Cup",
    "ICC World Twenty20": "T20 World Cup", "World T20": "T20 World Cup", "ICC Men's T20 World Cup": "T20 World Cup", "ICC World T20": "T20 World Cup",
    "ICC Champions Trophy": "Champions Trophy", "Asia Cup": "Asia Cup",
    "ICC Women's World Cup": "Women's World Cup", "Women's World Cup": "Women's World Cup",
    "ICC Women's T20 World Cup": "Women's T20 World Cup", "Women's World T20": "Women's T20 World Cup", "ICC Women's World Twenty20": "Women's T20 World Cup",
    "ICC World Test Championship Final": "World Test Championship final", "The Ashes": "Ashes", "Women's Asia Cup": "Women's Asia Cup", "ICC World Test Championship": "World Test Championship final",
}
VENUE_ALIASES = {  # Cricsheet spellings of the same ground
    "feroz shah kotla": "Arun Jaitley Stadium", "arun jaitley stadium": "Arun Jaitley Stadium",
    "sardar patel stadium motera": "Narendra Modi Stadium", "narendra modi stadium": "Narendra Modi Stadium", "sardar patel stadium": "Narendra Modi Stadium",
    "punjab cricket association stadium mohali": "Mohali (PCA Stadium)", "punjab cricket association is bindra stadium": "Mohali (PCA Stadium)",
    "punjab cricket association is bindra stadium mohali": "Mohali (PCA Stadium)", "punjab cricket association stadium": "Mohali (PCA Stadium)",
    "m chinnaswamy stadium": "M Chinnaswamy Stadium", "mchinnaswamy stadium": "M Chinnaswamy Stadium",
    "ma chidambaram stadium chepauk": "Chepauk (MA Chidambaram Stadium)", "ma chidambaram stadium": "Chepauk (MA Chidambaram Stadium)",
    "rajiv gandhi international stadium uppal": "Rajiv Gandhi Stadium, Hyderabad", "rajiv gandhi international stadium": "Rajiv Gandhi Stadium, Hyderabad",
    "wankhede stadium": "Wankhede Stadium", "eden gardens": "Eden Gardens", "brabourne stadium": "Brabourne Stadium",
    "dr dy patil sports academy": "DY Patil Stadium", "sawai mansingh stadium": "Sawai Mansingh Stadium",
    "maharashtra cricket association stadium": "Pune (MCA Stadium)", "subrata roy sahara stadium": "Pune (MCA Stadium)",
    "dubai international cricket stadium": "Dubai International Stadium", "sheikh zayed stadium": "Abu Dhabi (Zayed Stadium)", "zayed cricket stadium": "Abu Dhabi (Zayed Stadium)",
    "sharjah cricket stadium": "Sharjah Cricket Stadium", "sharjah cricket association stadium": "Sharjah Cricket Stadium",
    "lords": "Lord's", "lord s": "Lord's", "kennington oval": "The Oval", "the oval": "The Oval", "old trafford": "Old Trafford", "emirates old trafford": "Old Trafford",
    "edgbaston": "Edgbaston", "headingley": "Headingley", "trent bridge": "Trent Bridge", "the rose bowl": "Hampshire Bowl", "rose bowl": "Hampshire Bowl",
    "melbourne cricket ground": "MCG", "sydney cricket ground": "SCG", "adelaide oval": "Adelaide Oval", "the gabba": "The Gabba", "brisbane cricket ground woolloongabba": "The Gabba",
    "brisbane cricket ground": "The Gabba", "w a c a ground": "WACA", "waca ground": "WACA", "perth stadium": "Perth Stadium", "optus stadium": "Perth Stadium",
    "newlands": "Newlands", "wanderers stadium": "The Wanderers", "new wanderers stadium": "The Wanderers", "the wanderers stadium": "The Wanderers",
    "kingsmead": "Kingsmead", "supersport park": "Centurion", "eden park": "Eden Park", "basin reserve": "Basin Reserve", "hagley oval": "Hagley Oval",
    "gaddafi stadium": "Gaddafi Stadium", "national stadium": "National Stadium, Karachi", "national stadium karachi": "National Stadium, Karachi",
    "rawalpindi cricket stadium": "Rawalpindi", "r premadasa stadium": "R Premadasa Stadium", "r premadasa stadium khettarama": "R Premadasa Stadium",
    "galle international stadium": "Galle", "sinhalese sports club": "SSC, Colombo", "sinhalese sports club ground": "SSC, Colombo",
    "pallekele international cricket stadium": "Pallekele", "shere bangla national stadium": "Mirpur (Shere Bangla)", "shere bangla national stadium mirpur": "Mirpur (Shere Bangla)",
    "kensington oval": "Kensington Oval", "kensington oval bridgetown": "Kensington Oval", "queens park oval": "Queen's Park Oval", "queen s park oval": "Queen's Park Oval",
    "sabina park": "Sabina Park", "sabina park kingston": "Sabina Park", "providence stadium": "Providence Stadium", "harare sports club": "Harare Sports Club",
    "vidarbha cricket association stadium jamtha": "Nagpur (Jamtha)", "holkar cricket stadium": "Holkar Stadium, Indore", "green park": "Green Park, Kanpur",
    "jsca international stadium complex": "Ranchi (JSCA)", "himachal pradesh cricket association stadium": "Dharamsala", "barabati stadium": "Barabati Stadium, Cuttack",
    "dr y s rajasekhara reddy aca vdca cricket stadium": "Visakhapatnam", "aca vdca stadium": "Visakhapatnam", "saurashtra cricket association stadium": "Rajkot",
    "greenfield international stadium": "Thiruvananthapuram", "ekana cricket stadium": "Lucknow (Ekana)", "bharat ratna shri atal bihari vajpayee ekana cricket stadium": "Lucknow (Ekana)",
    "maharaja yadavindra singh international cricket stadium": "Mullanpur", "barsapara cricket stadium": "Guwahati", "nehru stadium": "Nehru Stadium",
}
BOWLER_WICKETS = {"bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket"}


def venue_of(info):
    raw = info.get("venue", "")
    for name in (raw, raw.split(",")[0]):
        key = re.sub(r"[^a-z ]", "", name.lower().replace(".", " ").replace("'", " ")).strip()
        key = re.sub(r"\s+", " ", key)
        if key in VENUE_ALIASES:
            return VENUE_ALIASES[key]
    return raw.split(",")[0].strip()


def read_matches(job):
    """One slice of one zip: (facts, appearances, names, xis, venues)"""
    path, league, part, parts = job
    facts, caps, names, xis, venues, events = set(), Counter(), {}, [], Counter(), Counter()
    add = facts.add
    with zipfile.ZipFile(path) as archive:
        files = sorted(n for n in archive.namelist() if n.endswith(".json"))[part::parts]
        for file in files:
            match = json.loads(archive.read(file))
            info = match["info"]
            teams = [RENAMED.get(t, t) for t in info["teams"]]
            sex, year = info["gender"], int(info["dates"][0][:4])
            fmt = info["match_type"]
            if league:
                grp = "WBBL" if league == "BBL" and sex == "female" else league
                if league == "HND":
                    grp = "HND-W" if sex == "female" else "HND"
                season = str(info.get("season", year)).replace("/", "-") if grp in ("BBL", "WBBL") else str(year)
            else:
                if fmt not in ("Test", "ODI", "T20") or not SIDES.intersection(teams):
                    continue
                grp, season = "intl", str(year)
            fmt = {"MDM": "Test", "ODM": "ODI", "IT20": "T20"}.get(fmt, fmt)
            who = info["registry"]["people"]
            event = EVENTS.get(info.get("event", {}).get("name")) if not league else None
            if not league:
                events[info.get("event", {}).get("name")] += 1
            venue = venue_of(info)
            venues[venue, grp] += 1
            winner = RENAMED.get(info.get("outcome", {}).get("winner"), info.get("outcome", {}).get("winner"))
            potm = {who[n] for n in info.get("player_of_match", []) if n in who}
            side_of, xi_ids = {}, []
            for raw_team, xi in info["players"].items():
                team = RENAMED.get(raw_team, raw_team)
                ids = [who[n] for n in xi if n in who]
                xi_ids.append(ids)
                for name in xi:
                    if name in who:
                        names[who[name]] = name
                        side_of[name] = team
                for pid in ids:
                    caps[pid, grp, fmt, sex, team if not league else ""] += 1
                    caps[pid, "last", year, "", ""] = max(caps[pid, "last", year, "", ""], 1)
            xis.append((grp, sex, xi_ids))
            rival_of = {t: (teams[1] if t == teams[0] else teams[0]) for t in teams}

            per = defaultdict(lambda: defaultdict(int))     # pid -> stat -> value, this match
            normal = [i for i in match.get("innings", []) if not i.get("super_over")]
            rel = grp in ("intl", "IPL", "WPL")
            # The odd and the memorable, for the fun prompts
            odd = (lambda kind, name: add((("quirk", grp, sex, kind), who[name])) if name in who else None) if rel else (lambda kind, name: None)
            short = fmt == "T20" or league
            ducks = Counter()
            first_ball = True
            for n_inn, innings in enumerate(normal):
                runs, out, wickets, pair = defaultdict(int), set(), defaultdict(int), defaultdict(int)
                faced, streak, conceded = Counter(), defaultdict(int), Counter()
                for over in innings.get("overs", []):
                    over_bowlers, over_given, over_legal, over_sixes = set(), 0, 0, Counter()
                    for ball in over["deliveries"]:
                        bat, bowl, r = ball["batter"], ball["bowler"], ball["runs"]["batter"]
                        extras = ball.get("extras", {})
                        legal = "wides" not in extras and "noballs" not in extras
                        given = r + extras.get("wides", 0) + extras.get("noballs", 0)
                        over_bowlers.add(bowl)
                        over_given += given
                        over_legal += legal
                        conceded[bowl] += given
                        if r == 6 and not ball["runs"].get("non_boundary"):
                            over_sixes[bat] += 1
                            if faced[bat] == 0:
                                odd("firstSix", bat)
                        if "wides" not in extras:
                            faced[bat] += 1
                        took = any(w["kind"] in BOWLER_WICKETS for w in ball.get("wickets", []))
                        if legal or took:
                            streak[bowl] = streak[bowl] + 1 if took else 0
                            if streak[bowl] == 3:
                                odd("hattrick", bowl)
                        for w in ball.get("wickets", []):
                            gone, kind = w["player_out"], w["kind"]
                            if first_ball and kind in BOWLER_WICKETS:
                                odd("firstBallOut", gone)
                                odd("firstBallWicket", bowl)
                            if kind == "stumped":
                                odd("stumped", gone)
                            elif kind == "hit wicket":
                                odd("hitWicket", gone)
                            elif kind == "caught and bowled":
                                odd("candb", bowl)
                            elif kind == "retired hurt":
                                odd("retiredHurt", gone)
                            elif kind in ("obstructing the field", "handled the ball"):
                                odd("obstructing", gone)
                            if kind not in ("retired hurt", "retired not out"):
                                if gone == bat and faced[bat] == 1 and runs[bat] + r == 0:
                                    odd("goldenDuck", gone)
                                if faced[gone] == 0 and kind == "run out":
                                    odd("diamondDuck", gone)
                        first_ball = False
                        if bat not in who or bowl not in who:
                            continue
                        runs[bat] += r
                        pair[frozenset((bat, ball["non_striker"]))] += ball["runs"]["total"]
                        if r == 6 and not ball["runs"].get("non_boundary"):
                            per[who[bat]]["six"] += 1
                            if rel:
                                add((("sixOff", grp, who[bowl]), who[bat]))
                        for w in ball.get("wickets", []):
                            gone = w["player_out"]
                            out.add(gone)
                            if gone not in who:
                                continue
                            if w["kind"] in BOWLER_WICKETS:
                                wickets[bowl] += 1
                                if rel:
                                    add((("gotOut", grp, who[gone]), who[bowl]))
                                    add((("fellTo", grp, who[bowl]), who[gone]))
                            if rel and w["kind"] in ("caught", "caught and bowled"):
                                catcher = bowl if w["kind"] == "caught and bowled" else (w.get("fielders") or [{}])[0].get("name")
                                if catcher in who and not (w.get("fielders") or [{}])[0].get("substitute"):
                                    add((("caughtBy", grp, who[catcher]), who[gone]))
                    if short and len(over_bowlers) == 1 and over_legal >= 6 and over_given == 0:
                        odd("t20maiden", next(iter(over_bowlers)))
                    for name, n in over_sixes.items():
                        if n >= 4:
                            odd("fourSixes", name)
                if short:
                    for name, n in conceded.items():
                        if n >= 50:
                            odd("leaky", name)
                for name in out:
                    if 90 <= runs.get(name, 0) <= 99:
                        odd("nineties", name)
                    if runs.get(name, 0) == 99:
                        odd("out99", name)
                    if runs.get(name, 0) == 0 and name in who:
                        ducks[name] += 1
                if rel:
                    for p, n in pair.items():
                        if n >= 50 and len(p) == 2 and all(x in who for x in p):
                            a, b = list(p)
                            add((("partner50", grp, who[a]), who[b]))
                            add((("partner50", grp, who[b]), who[a]))
                for name, n in runs.items():
                    s = per[who[name]]
                    s["runs"] = max(s["runs"], n)
                    if n == 0 and name in out:
                        s["duck"] = 1
                for name, n in wickets.items():
                    per[who[name]]["wkts"] = max(per[who[name]]["wkts"], n)
                    per[who[name]]["wicket"] = 1
            for pid in potm:
                per[pid]["potm"] = 1
            if fmt == "Test":
                for name, n in ducks.items():
                    if n >= 2:
                        odd("pair", name)
            if normal and winner:
                last = normal[-1]
                balls = [b for o in last.get("overs", []) for b in o["deliveries"]]
                if balls and RENAMED.get(last.get("team"), last.get("team")) == winner and balls[-1]["runs"]["batter"] == 6:
                    odd("lastBallSix", balls[-1]["batter"])

            for name, team in side_of.items():
                pid = who[name]
                s = per[pid]
                rival = rival_of.get(team)
                if winner and team != winner and winner in teams:
                    if s["runs"] >= 100:
                        odd("tonInDefeat", name)
                    if s["wkts"] >= 5:
                        odd("fiveInDefeat", name)
                done = {k for k, ok in (("played", 1), ("six", s["six"]), ("fifty", s["runs"] >= 50), ("hundred", s["runs"] >= 100),
                                        ("wicket", s["wicket"]), ("three", s["wkts"] >= 3), ("five", s["wkts"] >= 5),
                                        ("duck", s["duck"]), ("potm", s["potm"])) if ok}
                if not league:
                    for k in done:
                        add(((k, fmt, sex, team, rival), pid))
                        add(((k, fmt, sex, team), pid))
                        if event:
                            add(((k, "event", event, year), pid))
                        if k in ("hundred", "five", "six", "duck", "potm") or (k == "played" and fmt == "Test"):
                            add(((k, "venue", venue, "intl", fmt if k == "played" else ""), pid))
                    add((("year", fmt, sex, team, year), pid))
                    if event:
                        add((("eventTeam", event, year, team), pid))
                else:
                    add((("league", grp), pid))
                    for k in done:
                        add(((k, grp, team), pid))
                        add(((k, grp, "season", season), pid))
                        if grp in ("IPL", "WPL", "PSL"):
                            add(((k, grp, team, rival), pid))
                        if grp == "IPL":
                            add(((k, "venue", venue, "IPL", ""), pid))
                    add((("season", grp, team, season), pid))
                    if winner == team and info.get("event", {}).get("stage") == "Final":
                        add((("champion", grp), pid))
    return facts, caps, names, xis, venues, events


def short_league(counts):
    grp = max((g for g in counts if g != "intl"), key=counts.get, default="intl")
    return {"SMAT": "Mushtaq Ali", "BLAST": "T20 Blast", "HND": "Hundred", "HND-W": "Hundred"}.get(grp, grp)


def stable_id(text):
    return int(hashlib.sha1(text.encode()).hexdigest()[:8], 16)


def main():
    jobs = [(RAW / z, None, i, 4) for z in ("tests_json.zip", "odis_json.zip", "t20s_json.zip") for i in range(4)]
    for f, (code, _, _) in LEAGUES.items():
        jobs += [(RAW / "leagues" / f"{f}_json.zip", code, i, 2) for i in range(2)]
    facts, caps, names, xis, venues, events = defaultdict(set), Counter(), {}, [], Counter(), Counter()
    with ProcessPoolExecutor(max_workers=6) as pool:
        for f, c, n, x, v, e in pool.map(read_matches, jobs):
            for key, pid in f:
                facts[key].add(pid)
            for key, value in c.items():
                if key[1] == "last":
                    continue
                caps[key] += value
            for key in c:
                if key[1] == "last":
                    caps[key[0], "last"] = max(caps[key[0], "last"], key[2])
            names.update(n)
            xis += x
            venues.update(v)
            events.update(e)
    print("unmatched events:", [e for e, n in events.most_common(40) if e not in EVENTS][:12])

    # ── Who's who ──
    variants = defaultdict(set)
    for row in csv.DictReader((RAW / "names.csv").open(encoding="utf-8")):
        variants[row["identifier"]].add(row["name"])
    sex_of, side, matches, by_grp = {}, defaultdict(Counter), Counter(), defaultdict(Counter)
    for key, n in caps.items():
        if key[1] == "last":
            continue
        pid, grp, fmt, sex, team = key
        sex_of[pid] = sex
        matches[pid] += n
        by_grp[pid][grp] += n
        if grp == "intl" and team in SIDES:
            side[pid][team] += n
    nation = {pid: c.most_common(1)[0][0] for pid, c in side.items()}
    for pid, c in by_grp.items():
        if pid not in nation and c["SMAT"]:
            nation[pid] = "India"
    pull = {"India": 2.6, "Australia": 1.5, "England": 1.5, "Pakistan": 1.5, "South Africa": 1.3, "New Zealand": 1.3, "Sri Lanka": 1.1, "West Indies": 1.2, "Bangladesh": 1.0}
    weight = {"intl": 1.0, "IPL": 1.7, "WPL": 1.2, "BBL": 0.35, "WBBL": 0.5, "PSL": 0.35, "CPL": 0.3, "HND": 0.3, "HND-W": 0.4, "SA20": 0.3, "ILT20": 0.2,
              "MLC": 0.2, "SMAT": 0.15, "BPL": 0.15, "LPL": 0.15, "BLAST": 0.12}
    potm_n = Counter()
    for key, ids in facts.items():
        if key[0] == "potm" and len(key) == 4 and key[1] in ("Test", "ODI", "T20"):
            for pid in ids:
                potm_n[pid] += 1
    overrides = {}
    for sex, fans in FAN_NAMES.items():
        for card, fan in fans.items():
            best = max((i for i, c in names.items() if c == card and sex_of.get(i) == sex), key=lambda i: matches[i], default=None)
            if best:
                overrides[best] = fan
    for card, fan in FULL.items():
        best = max((i for i, c in names.items() if c == card and sex_of.get(i) == "male"), key=lambda i: by_grp[i]["IPL"], default=None)
        if best and fan != card:
            overrides.setdefault(best, fan)

    fame = {}
    for pid in names:
        intl = by_grp[pid]["intl"] * pull.get(nation.get(pid), 0.4)
        leagues = sum(weight.get(g, 0.1) * n for g, n in by_grp[pid].items() if g != "intl")
        f = (intl + leagues) ** 1.5 + potm_n[pid] * 30
        f *= 0.35 if sex_of.get(pid) == "female" else 1
        f *= 0.4 + 0.6 * max(0.0, 1 - (2026 - caps[pid, "last"]) / 18)
        fame[pid] = f + 1
    everyone = sorted(names, key=lambda p: -fame[p])
    index = {p: i for i, p in enumerate(everyone)}
    display = {p: fan_name(names[p], variants[p], overrides.get(p)) for p in everyone}
    # One name, two players: the better known keeps it, the other says where they played
    taken = set()
    for p in everyone:
        if display[p] in taken:
            where = nation.get(p) or short_league(by_grp[p])
            display[p] = f"{display[p]} ({where})"
        taken.add(display[p])
    rank_m = {p: r for r, p in enumerate(p for p in everyone if sex_of.get(p) == "male")}
    rank_w = {p: r for r, p in enumerate(p for p in everyone if sex_of.get(p) == "female")}

    # ── Prompts ──
    prompts, seen = [], set()

    def ask(pack, kind, text, ids, least=10, women=False, pop=None):
        ids = [i for i in ids if i in index]
        if text in seen or not least <= len(ids) <= 2500:
            return
        known = sum(1 for i in ids if (rank_w.get(i, 9999) < 500 if sex_of.get(i) == "female" else rank_m.get(i, 99999) < 2500))
        if known < 4:
            return
        seen.add(text)
        ids = sorted(ids, key=lambda i: -fame[i])
        # How easy it is to get going: the fame of the five best-known answers
        prompts.append({"id": stable_id(text), "t": text, "p": pack, "k": kind, "w": int(women), "ids": ids, "pop": pop if pop is not None else sum(fame[i] for i in ids[:5])})

    a_fmt = {"Test": "a Test", "ODI": "an ODI", "T20": "a T20 international"}
    w_fmt = {"Test": "a women's Test", "ODI": "a women's ODI", "T20": "a women's T20 international"}

    def fmt_words(fmt, sex):
        return (w_fmt if sex == "female" else a_fmt)[fmt]

    # Stars: who got them out, who they got out, sixes, catches, partnerships, team-mates
    stars_m = [p for p in everyone if sex_of.get(p) == "male" and by_grp[p]["intl"] >= 25][:420]
    stars_w = [p for p in everyone if sex_of.get(p) == "female" and by_grp[p]["intl"] >= 25][:90]
    ipl_stars = [p for p in everyone if by_grp[p]["IPL"] >= 35][:220]
    wpl_stars = [p for p in everyone if by_grp[p]["WPL"] >= 12][:30]
    mates = defaultdict(set)
    focus = set(stars_m) | set(stars_w) | set(ipl_stars) | set(wpl_stars)
    for grp, sex, sides in xis:
        if grp not in ("intl", "IPL", "WPL"):
            continue
        for ids in sides:
            for p in ids:
                if p in focus:
                    mates[grp, p].update(i for i in ids if i != p)
    for grp, group, where in (("intl", stars_m + stars_w, "in an international"), ("IPL", ipl_stars, "in the IPL"), ("WPL", wpl_stars, "in the WPL")):
        for p in group:
            x, w = display[p], sex_of.get(p) == "female"
            ask("stars", "gotOut", f"Got {x} out {where}", facts["gotOut", grp, p], women=w, pop=fame[p])
            ask("stars", "fellTo", f"Lost their wicket to {x} {where}", facts["fellTo", grp, p], women=w, pop=fame[p])
            ask("stars", "sixOff", f"Hit {x} for six {where}", facts["sixOff", grp, p], women=w, pop=fame[p])
            ask("stars", "caughtBy", f"Was caught by {x} {where}", facts["caughtBy", grp, p], women=w, pop=fame[p])
            ask("stars", "partner", f"Put on a fifty partnership with {x} {where}", facts["partner50", grp, p], women=w, pop=fame[p])
            mate = "in the same international side as" if grp == "intl" else f"in the same {grp} team as"
            ask("stars", "mate", f"Played {mate} {x}", mates[grp, p], least=12, women=w, pop=fame[p])

    # Nations: against each other, by format; by year
    verbs = {"played": "Played {f} for {t} against {r}", "six": "Hit a six for {t} against {r} in {f}", "fifty": "Scored a fifty for {t} against {r} in {f}",
             "hundred": "Scored a hundred for {t} against {r} in {f}", "wicket": "Took a wicket for {t} against {r} in {f}",
             "five": "Took five wickets in an innings for {t} against {r} in {f}", "duck": "Was out for a duck for {t} against {r} in {f}",
             "potm": "Was player of the match for {t} against {r} in {f}"}
    alone = {"played": "Played {f} for {t}", "hundred": "Scored a hundred for {t} in {f}", "five": "Took five wickets in an innings for {t} in {f}",
             "duck": "Was out for a duck for {t} in {f}", "potm": "Was player of the match for {t} in {f}", "six": "Hit a six for {t} in {f}"}
    for sex, sides in (("male", MEN), ("female", WOMEN)):
        for fmt in ("Test", "ODI", "T20"):
            f = fmt_words(fmt, sex)
            for t in sides:
                for k, v in alone.items():
                    ask("nations", k, v.format(f=f, t=t), facts[k, fmt, sex, t], women=sex == "female")
                for r in sides:
                    if r != t:
                        for k, v in verbs.items():
                            ask("nations", k, v.format(f=f, t=t, r=r), facts[k, fmt, sex, t, r], women=sex == "female")
                for year in range(2002, 2027):
                    ask("nations", "year", f"Played {f} for {t} in {year}", facts["year", fmt, sex, t, year], women=sex == "female")

    # World Cups and other tournaments
    ev_words = {"played": "Played at the {e}", "six": "Hit a six at the {e}", "fifty": "Scored a fifty at the {e}", "hundred": "Scored a hundred at the {e}",
                "wicket": "Took a wicket at the {e}", "three": "Took three or more wickets in a match at the {e}", "duck": "Was out for a duck at the {e}",
                "potm": "Was player of the match at the {e}"}
    for key in [k for k in facts if k[0] in ev_words and len(k) == 4 and k[1] == "event"]:
        k, _, event, year = key
        ask("cups", k, ev_words[k].format(e=f"{year} {event}"), facts[key], least=8 if k != "played" else 10, women="Women" in event)
    for key in [k for k in facts if k[0] == "eventTeam"]:
        _, event, year, team = key
        if team in SIDES:
            ask("cups", "team", f"Played for {team} at the {year} {event}", facts[key], least=10, women="Women" in event)

    # Grounds
    g_words = {("played", "intl", "Test"): "Played a Test at {v}", ("hundred", "intl", ""): "Scored an international hundred at {v}",
               ("five", "intl", ""): "Took five wickets in an innings in an international at {v}", ("six", "intl", ""): "Hit a six in an international at {v}",
               ("duck", "intl", ""): "Was out for a duck in an international at {v}", ("potm", "intl", ""): "Was player of the match in an international at {v}",
               ("six", "IPL", ""): "Hit a six in an IPL match at {v}", ("fifty", "IPL", ""): "Scored an IPL fifty at {v}",
               ("wicket", "IPL", ""): "Took an IPL wicket at {v}", ("potm", "IPL", ""): "Was player of the match in an IPL game at {v}",
               ("duck", "IPL", ""): "Was out for a duck in an IPL match at {v}"}
    big_venues = {v for (v, grp), n in venues.items() if (grp == "intl" and n >= 12) or (grp == "IPL" and n >= 15)}
    for key in [k for k in facts if len(k) == 5 and k[1] == "venue"]:
        k, _, v, grp, fmt = key
        if v in big_venues and (k, grp, fmt) in g_words:
            ask("grounds", k, g_words[k, grp, fmt].format(v=v), facts[key])

    fun_prompts(ask, facts, index, display, nation, sex_of, everyone)

    # Leagues: sides, seasons, rivals, crossovers
    def side_name(grp, team):
        if grp == "IPL":
            return IPL_SHORT.get(team, team)
        if grp in ("WBBL", "HND-W"):
            return f"{team} (women)"
        return team
    l_words = {"played": "Played for {s}", "six": "Hit a six for {s}", "fifty": "Scored a fifty for {s}", "hundred": "Scored a hundred for {s}",
               "wicket": "Took a wicket for {s}", "three": "Took three or more wickets in a match for {s}", "duck": "Was out for a duck for {s}",
               "potm": "Was player of the match for {s}"}
    s_words = {"six": "Hit a six in {l} {y}", "fifty": "Scored a fifty in {l} {y}", "hundred": "Scored a hundred in {l} {y}",
               "three": "Took three or more wickets in a match in {l} {y}", "duck": "Was out for a duck in {l} {y}", "potm": "Was player of the match in {l} {y}"}
    vs_words = {"six": "Hit a six for {s} against {r}", "fifty": "Scored a fifty for {s} against {r}", "wicket": "Took a wicket for {s} against {r}",
                "potm": "Was player of the match for {s} against {r}", "duck": "Was out for a duck for {s} against {r}"}
    short = {"IPL": "IPL", "WPL": "WPL", "BBL": "BBL", "WBBL": "WBBL", "PSL": "PSL", "CPL": "CPL", "HND": "The Hundred", "HND-W": "The Hundred (women)",
             "SA20": "SA20", "ILT20": "ILT20", "MLC": "MLC", "SMAT": "the Syed Mushtaq Ali Trophy", "BPL": "BPL", "LPL": "LPL", "BLAST": "the T20 Blast"}
    league_text = {**LEAGUE_NAME, "WBBL": "the WBBL", "HND-W": "The Hundred (women)"}
    franchise = FRANCHISES | {"WBBL", "HND-W"}
    teams_of = defaultdict(set)
    for key in facts:
        if len(key) == 3 and key[0] in l_words and key[1] in franchise and key[2] != "season":
            teams_of[key[1]].add(key[2])
    for grp, teams in teams_of.items():
        pack = "ipl" if grp in ("IPL", "WPL") else "leagues"
        where = "" if grp in ("IPL", "SMAT") else f" in {league_text[grp]}"
        if grp == "SMAT":
            where = " in the Syed Mushtaq Ali Trophy"
        for team in teams:
            s = side_name(grp, team)
            for k, v in l_words.items():
                ask(pack, k, v.format(s=s) + where, facts[k, grp, team], women=grp in ("WPL", "WBBL", "HND-W"))
            for season in {k[3] for k in facts if k[0] == "season" and k[1] == grp and k[2] == team}:
                label = f"{short[grp]} {season}" if grp != "SMAT" else f"the {season} Syed Mushtaq Ali Trophy"
                ask(pack, "season", f"Played for {s} in {label}", facts["season", grp, team, season], least=10, women=grp in ("WPL", "WBBL", "HND-W"))
            if grp in ("IPL", "WPL", "PSL"):
                for r in teams:
                    if r != team:
                        for k, v in vs_words.items():
                            ask(pack, "vs", v.format(s=s, r=side_name(grp, r)) + ("" if grp == "IPL" else where), facts[k, grp, team, r], women=grp == "WPL")
        for season in {k[3] for k in facts if len(k) == 4 and k[1] == grp and k[2] == "season"}:
            for k, v in s_words.items():
                ask(pack, "seasonFeat", v.format(l=short[grp], y=season), facts[k, grp, "season", season], least=10, women=grp in ("WPL", "WBBL", "HND-W"))
        # Played for both
        tl = sorted(teams)
        for i, a in enumerate(tl):
            for b in tl[i + 1:]:
                both = facts["played", grp, a] & facts["played", grp, b]
                ask(pack, "both", f"Played for both {side_name(grp, a)} and {side_name(grp, b)}" + where, both, least=8, women=grp in ("WPL", "WBBL", "HND-W"))
        # Overseas players by country
        for country, demonym in PEOPLE.items():
            for team in teams:
                ids = {p for p in facts["played", grp, team] if nation.get(p) == country}
                art = "An" if demonym[0] in "AEIOU" else "A"
                ask(pack, "nation", f"{art} {demonym} who has played for {side_name(grp, team)}" + where, ids, least=8, women=grp in ("WPL", "WBBL", "HND-W"))
    for grp in short:
        for country, demonym in PEOPLE.items():
            ids = {p for p in facts["league", grp] if nation.get(p) == country}
            art = "An" if demonym[0] in "AEIOU" else "A"
            ask("leagues", "nation", f"{art} {demonym} who has played in {league_text[grp]}", ids, women=grp in ("WPL", "WBBL", "HND-W"))
        ask("leagues", "champion", f"Has won {league_text[grp]}", facts["champion", grp], women=grp in ("WPL", "WBBL", "HND-W"))
    gl = sorted(short)
    for i, a in enumerate(gl):
        for b in gl[i + 1:]:
            ask("leagues", "both", f"Has played in both {league_text[a]} and {league_text[b]}", facts["league", a] & facts["league", b], women=("W" in a and "W" in b))

    # ── Grades: by how well known each answer is, within the prompt ──
    tiers_at = (0.45, 0.70, 0.85, 0.95)
    for p in prompts:
        total = sum(fame[i] for i in p["ids"])
        acc, grades = 0.0, []
        for n, i in enumerate(p["ids"]):
            share = acc / total
            grades.append(0 if n == 0 else next((g for g, cut in enumerate(tiers_at) if share < cut), 4))
            acc += fame[i]
        p["a"] = [[index[i], g] for i, g in zip(p["ids"], grades)]

    # ── Write ──
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    players = [[display[p], names[p], nation.get(p, ""), "w" if sex_of.get(p) == "female" else "m"] for p in everyone]
    (OUT / "players.json").write_text(json.dumps(players, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # The names to suggest while typing: only people a fan could know
    (PUBLIC / "names.json").write_text(json.dumps([display[p] for p in everyone[:9000]], ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    prompts.sort(key=lambda p: p["id"])
    assert len({p["id"] for p in prompts}) == len(prompts), "two prompts share an id"
    for old in OUT.glob("prompts-*.json"):
        old.unlink()
    known = well_known(prompts)
    index_rows = []
    for s in range(0, len(prompts), SHARD):
        chunk = prompts[s:s + SHARD]
        (OUT / f"prompts-{s // SHARD}.json").write_text(json.dumps({str(p["id"]): {"t": p["t"], "a": p["a"]} for p in chunk}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        index_rows += [[p["id"], s // SHARD, p["p"], p["k"], p["w"], len(p["a"]), int(p["id"] in known)] for p in chunk]
    (OUT / "index.json").write_text(json.dumps(index_rows, separators=(",", ":")), encoding="utf-8")
    # Prompts answered with countries: who won what, knockouts, collapses, close finishes
    teams = team_prompts(RAW)
    (OUT / "teams.json").write_text(json.dumps(teams, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(teams), "country prompts")
    # Tic-tac-toe: the row and column headings, each with every man who fits it
    grid = grid_categories(facts, by_grp, sex_of, index)
    (OUT / "grid.json").write_text(json.dumps(grid, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(grid), "grid headings")
    for p in prompts:
        del p["ids"]
    by_pack = Counter(p["p"] for p in prompts)
    print(len(players), "players,", len(prompts), "data prompts:", dict(by_pack))
    print("women's prompts:", sum(p["w"] for p in prompts), " median answers:", sorted(len(p["a"]) for p in prompts)[len(prompts) // 2])


QUIRKS = {  # what happened: how to say it
    "nineties": "Was out in the nineties", "out99": "Was out for 99", "goldenDuck": "Was out first ball for a golden duck",
    "diamondDuck": "Was run out without facing a ball", "pair": "Bagged a pair: out for 0 in both innings of",
    "stumped": "Was stumped", "hitWicket": "Was out hit wicket", "candb": "Took a caught-and-bowled", "retiredHurt": "Retired hurt",
    "obstructing": "Was given out for obstructing the field or handling the ball", "hattrick": "Took a hat-trick",
    "firstSix": "Hit the first ball they faced in an innings for six", "fourSixes": "Hit four or more sixes in one over",
    "t20maiden": "Bowled a maiden over", "leaky": "Went for 50 or more runs in their four overs",
    "firstBallWicket": "Took a wicket with the very first ball of a match", "firstBallOut": "Was out to the very first ball of a match",
    "lastBallSix": "Hit the winning runs with a six", "tonInDefeat": "Scored a hundred and still ended up on the losing side",
    "fiveInDefeat": "Took five wickets in an innings and still lost",
}
QUIRK_WHERE = {("intl", "male"): "in an international", ("intl", "female"): "in a women's international", ("IPL", "male"): "in the IPL", ("WPL", "female"): "in the WPL"}
SHORT_WHERE = {("intl", "male"): "in a T20 international", ("intl", "female"): "in a women's T20 international", ("IPL", "male"): "in the IPL", ("WPL", "female"): "in the WPL"}
WEST_INDIES = {"Jamaica", "Trinidad and Tobago", "Barbados", "Guyana", "Antigua and Barbuda", "Saint Lucia", "Grenada", "Dominica",
               "Saint Vincent and the Grenadines", "Saint Kitts and Nevis", "Montserrat", "Anguilla", "British Virgin Islands", "United States Virgin Islands",
               "Sint Maarten", "Bermuda", "Federation of the West Indies"}
HOME = {"England": {"United Kingdom", "England"}, "Ireland": {"Ireland", "Republic of Ireland", "United Kingdom"}, "West Indies": WEST_INDIES, "Scotland": {"United Kingdom", "Scotland"},
        "India": {"India"}, "Pakistan": {"Pakistan"}, "Bangladesh": {"Bangladesh"}, "Sri Lanka": {"Sri Lanka"}, "Australia": {"Australia"},
        "New Zealand": {"New Zealand"}, "South Africa": {"South Africa"}, "Zimbabwe": {"Zimbabwe"}, "Afghanistan": {"Afghanistan"},
        "Netherlands": {"Kingdom of the Netherlands", "Netherlands"}}
OLD_COUNTRIES = {"British Raj", "Dominion of India", "Dominion of Pakistan", "East Pakistan", "Dominion of Ceylon", "Ceylon", "Rhodesia", "Southern Rhodesia",
                 "Union of South Africa", "Federation of Rhodesia and Nyasaland", "Colony of Jamaica", "Trinidad and Tobago (colony)", "British Guiana",
                 "British Empire", "Dutch Republic", "Kingdom of Great Britain", "United Kingdom of Great Britain and Ireland", "Kingdom of Ireland"}
WI_PLACES = {"Saint Croix", "Saint Thomas", "Saint John", "Sint Maarten", "Saint Martin", "Nevis", "Anguilla", "Montserrat"}
THE = {"United Kingdom", "Netherlands", "United States", "United Arab Emirates", "Kingdom of the Netherlands", "Bahamas", "Philippines"}
COUNTRY_SAYS = {"Republic of Ireland": "Ireland", "Kingdom of the Netherlands": "the Netherlands", "United States": "the USA"}
DAYS = {"12-25": "Was born on Christmas Day", "01-01": "Was born on New Year's Day", "02-14": "Was born on Valentine's Day", "02-29": "Was born on 29 February, a leap day",
        "08-15": "Was born on 15 August", "01-26": "Was born on 26 January", "10-31": "Was born on Halloween", "04-01": "Was born on April Fool's Day"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def fun_prompts(ask, facts, index, display, nation, sex_of, everyone):
    """Fun facts: odd moments from the scorecards, and life off the field from Wikidata (CC0)"""
    for key in [k for k in facts if k[0] == "quirk"]:
        _, grp, sex, kind = key
        where = (SHORT_WHERE if kind in ("t20maiden", "leaky") else QUIRK_WHERE).get((grp, sex))
        if kind == "pair":
            where = "a women's Test" if sex == "female" else "a Test"
        if where:
            ask("fun", kind, f"{QUIRKS[kind]} {where}", facts[key], least=8, women=sex == "female")

    path = ROOT / "ml-pipeline/data/raw/wikidata/cricketers.json"
    if not path.exists():
        print("no Wikidata file: skipping off-the-field facts")
        return
    wd = json.loads(path.read_text(encoding="utf-8"))
    by_cricinfo = {}
    for row in csv.DictReader((RAW / "people.csv").open(encoding="utf-8")):
        for k in ("key_cricinfo", "key_cricinfo_2", "key_cricinfo_3"):
            if row[k] and row["identifier"] in index:
                by_cricinfo[row[k]] = row["identifier"]
    pid_of = {}
    for b in wd["base"]:
        if b.get("ci") in by_cricinfo:
            pid_of[b["p"]] = by_cricinfo[b["ci"]]
    pick = lambda rows, test=lambda r: True: {pid_of[r["p"]] for r in rows if r["p"] in pid_of and test(r)}

    def life(kind, text, ids, least=8):
        ask("fun", kind, text, ids, least=max(least, 8))      # every prompt needs room to manoeuvre

    # Born somewhere else
    born, born_at = defaultdict(set), defaultdict(set)
    for r in wd["born"]:
        if r["p"] in pid_of and r.get("cLabel"):
            born[pid_of[r["p"]]].add(r["cLabel"])
            born_at[pid_of[r["p"]]].add(r.get("bLabel") or "")
    elsewhere, born_in = defaultdict(set), defaultdict(set)
    for pid, places in born.items():
        team = nation.get(pid)
        if not team or team not in HOME or places & OLD_COUNTRIES or (team == "West Indies" and born_at[pid] & WI_PLACES):
            continue
        if not places & HOME[team]:
            elsewhere[team].add(pid)
            for c in places:
                born_in[c].add(pid)
    for team, ids in elsewhere.items():
        life("bornAbroad", f"Played international cricket for {team} but was born in another country", ids)
    for country, ids in born_in.items():
        if not country.startswith("Q"):
            said = COUNTRY_SAYS.get(country, f"the {country}" if country in THE else country)
            life("bornAbroad", f"Was born in {said} but played international cricket for another country", ids)

    # Home towns
    towns = defaultdict(set)
    for r in wd["born"]:
        if r["p"] in pid_of and r.get("bLabel") and not r["bLabel"].startswith("Q"):
            towns[r["bLabel"]].add(pid_of[r["p"]])
    for town, ids in towns.items():
        life("hometown", f"Was born in {town}", ids, least=10)

    # Birthdays
    dob = {pid_of[b["p"]]: b["dob"][:10] for b in wd["base"] if b["p"] in pid_of and b.get("dob") and not b["dob"].startswith("-")}
    by_day = defaultdict(set)
    for pid, d in dob.items():
        by_day[d[5:10]].add(pid)
    for day, text in DAYS.items():
        life("birthday", text, by_day[day], least=6)
    stars = [p for p in everyone[:60] if p in dob]
    for p in stars:
        m, d = int(dob[p][5:7]), int(dob[p][8:10])
        life("birthdayMate", f"Shares a birthday with {display[p]} ({d} {MONTHS[m - 1]})", by_day[dob[p][5:10]] - {p}, least=6)
    life("young", "Was born in 2000 or later", {p for p, d in dob.items() if d[:4] >= "2000"})

    # Honours
    awards = defaultdict(set)
    for r in wd["award"]:
        if r["p"] in pid_of:
            awards[r.get("aLabel", "")].add(pid_of[r["p"]])
    life("honour", "Was a Wisden Cricketer of the Year", awards["Wisden Cricketer of the Year"])
    life("honour", "Has won the Arjuna Award", awards["Arjuna Award"])
    life("honour", "Has been given the Padma Shri", awards["Padma Shri in Sports"] | awards["Padma Shri"], least=6)
    life("honour", "Has an MBE, OBE or CBE", awards["Member of the Order of the British Empire"] | awards["Officer of the Order of the British Empire"] | awards["Commander of the Order of the British Empire"])
    life("honour", "Has been knighted", awards["Knight Bachelor"], least=6)
    life("honour", "Has won Pakistan's Pride of Performance award", awards["Pride of Performance"], least=6)

    # Other lives
    jobs = defaultdict(set)
    for r in wd["occ"]:
        if r["p"] in pid_of:
            jobs[r.get("oLabel", "")].add(pid_of[r["p"]])
    life("otherLife", "Went on to stand as an umpire", jobs["cricket umpire"])
    life("otherLife", "Also played football at a professional level", jobs["association football player"], least=6)
    life("otherLife", "Also played Australian rules football", jobs["Australian rules football player"], least=6)
    life("otherLife", "Also played rugby", jobs["rugby union player"] | jobs["rugby league player"], least=6)
    life("otherLife", "Went into politics", jobs["politician"], least=6)
    life("otherLife", "Has worked as a commentator", jobs["cricket commentator"] | jobs["sports commentator"] | jobs["commentator"], least=6)
    life("otherLife", "Has acted in films or on TV", jobs["actor"] | jobs["film actor"] | jobs["television actor"], least=6)

    # Families and marriages
    rel = defaultdict(set)
    for r in wd["family"]:
        if r["p"] in pid_of:
            rel[r["rel"]].add(pid_of[r["p"]])
        # a brother or sister is one both ways, even when Wikidata only says it from one side
        if r["rel"] == "P3373" and r["p"] in pid_of and r.get("rci") in by_cricinfo:
            rel["P3373"].add(by_cricinfo[r["rci"]])
    by_display = {display[p]: p for p in everyone}
    for family in SIBLINGS:
        missing = [n for n in family if n not in by_display]
        if missing:
            print("siblings not found:", missing)
        rel["P3373"] |= {by_display[n] for n in family if n in by_display}
    life("family", "Has a brother or sister who also played top-level cricket", rel["P3373"])
    life("family", "Their father also played top-level cricket", rel["P22"])
    life("family", "Their son or daughter has also played top-level cricket", rel["P40"], least=6)
    acting = {"actor", "film actor", "television actor", "actress", "model", "fashion model", "beauty pageant contestant", "television presenter"}
    life("married", "Is married to an actor, model or TV presenter", pick(wd["spouse"], lambda r: r.get("occLabel") in acting), least=6)
    life("married", "Is married to another cricketer", pick(wd["spouse"], lambda r: r.get("sci") or r.get("occLabel") == "cricketer"), least=6)


GRID_IPL = {"Chennai Super Kings": "CSK", "Mumbai Indians": "MI", "Royal Challengers Bengaluru": "RCB", "Kolkata Knight Riders": "KKR",
            "Rajasthan Royals": "RR", "Sunrisers Hyderabad": "SRH", "Delhi Capitals": "DC", "Punjab Kings": "PBKS", "Gujarat Titans": "GT",
            "Lucknow Super Giants": "LSG", "Deccan Chargers": "Deccan Chargers"}
GRID_NATIONS = ["India", "Australia", "England", "Pakistan", "South Africa", "New Zealand", "Sri Lanka", "West Indies", "Bangladesh"]


def grid_categories(facts, by_grp, sex_of, index):
    """Headings for cricket tic-tac-toe: IPL sides, countries, and things a player has done. Men only for now.
    Each comes with the players who fit it (as positions in players.json, best known first)."""
    men = lambda ids: sorted(index[p] for p in ids if p in index and sex_of.get(p) == "male")
    union = lambda keys: set().union(*(facts[k] for k in keys)) if keys else set()
    out = []

    def cat(group, label, ids, full=None):
        ids = men(ids)
        if len(ids) >= 8:
            out.append({"id": len(out), "g": group, "label": label, "full": full or label, "ids": ids})
    for team, short in GRID_IPL.items():
        cat("ipl", short, facts["played", "IPL", team], f"Played for {team}")
    for t in GRID_NATIONS:
        cat("nation", t, union([("played", f, "male", t) for f in ("Test", "ODI", "T20")]), f"Played international cricket for {t}")
    ipl_teams = [k[2] for k in facts if len(k) == 3 and k[0] == "played" and k[1] == "IPL"]
    feats = [
        ("Won the IPL", facts["champion", "IPL"], "Was in an IPL-winning side (played the final)"),
        ("IPL hundred", union([("hundred", "IPL", t) for t in ipl_teams]), "Scored a hundred in the IPL"),
        ("IPL hat-trick", facts["quirk", "IPL", "male", "hattrick"], "Took a hat-trick in the IPL"),
        ("100+ IPL games", {p for p, c in by_grp.items() if c["IPL"] >= 100}, "Has played 100 or more IPL matches"),
        ("Test hundred", union([("hundred", "Test", "male", t) for t in GRID_NATIONS + ["Zimbabwe", "Ireland"]]), "Scored a Test hundred (since 2002)"),
        ("ODI hundred", union([("hundred", "ODI", "male", t) for t in GRID_NATIONS + ["Zimbabwe", "Ireland"]]), "Scored an ODI hundred (since 2002)"),
        ("Test five-for", union([("five", "Test", "male", t) for t in GRID_NATIONS + ["Zimbabwe", "Ireland"]]), "Took five wickets in a Test innings (since 2002)"),
        ("Played an ODI World Cup", union([k for k in facts if len(k) == 4 and k[:3] == ("played", "event", "World Cup")]), "Played at a men's ODI World Cup (2003 on)"),
        ("Played a T20 World Cup", union([k for k in facts if len(k) == 4 and k[:3] == ("played", "event", "T20 World Cup")]), "Played at a men's T20 World Cup"),
        ("International hat-trick", facts["quirk", "intl", "male", "hattrick"], "Took a hat-trick in an international"),
        ("Golden duck in the IPL", facts["quirk", "IPL", "male", "goldenDuck"], "Was out first ball in the IPL"),
        ("Played in the PSL", facts["league", "PSL"], "Has played in the Pakistan Super League"),
        ("Played in the BBL", facts["league", "BBL"], "Has played in Australia's Big Bash League"),
    ]
    for label, ids, full in feats:
        cat("feat", label, ids, full)
    return out


def well_known(prompts):
    """The prompts most games are drawn from: plenty of answers, and among the best known of their kind.
    The rest still turn up now and then, for the deep cuts."""
    good = [p for p in prompts if len(p["a"]) >= 15 and p["k"] not in ("caughtBy", "season", "seasonFeat", "nation", "both")]
    known = set()
    families = [(lambda p: p["p"] == "stars" and not p["w"], 0.3), (lambda p: p["p"] == "ipl" and not p["w"], 0.8),
                (lambda p: p["p"] == "nations" and not p["w"], 0.4), (lambda p: p["p"] == "cups" and not p["w"], 0.4),
                (lambda p: p["p"] == "grounds", 0.3), (lambda p: p["p"] == "leagues" and not p["w"], 0.3), (lambda p: p["w"] == 1, 0.12),
                (lambda p: p["p"] == "fun" and not p["w"] and p["k"] != "hometown", 0.7)]
    for test, keep in families:
        pool = sorted((p for p in good if test(p)), key=lambda p: -p["pop"])
        known |= {p["id"] for p in pool[:max(1, int(len(pool) * keep))]}
    return known


if __name__ == "__main__":
    main()
