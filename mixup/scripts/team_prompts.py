"""
Prompts whose answers are countries: who won what, who fell in the knockouts, collapses, close finishes and upsets.
Built from Cricsheet's international matches (about 2002 on), plus the title winners from before then.
Called by build_bank.py; writes nothing itself.
"""
import json
import zipfile
from collections import Counter, defaultdict

# How fans name each side: the display name first, then other spellings
ALIASES = {
    "India": ["ind", "team india", "bharat"], "Australia": ["aus", "aussies", "oz"], "England": ["eng"], "Pakistan": ["pak"],
    "South Africa": ["sa", "rsa", "proteas", "saffers"], "New Zealand": ["nz", "kiwis", "black caps", "white ferns"], "Sri Lanka": ["sl", "lanka"],
    "West Indies": ["wi", "windies", "caribbean"], "Bangladesh": ["ban", "bangla", "tigers"], "Zimbabwe": ["zim"], "Ireland": ["ire"],
    "Afghanistan": ["afg", "afghan"], "Netherlands": ["holland", "ned", "dutch", "the netherlands"], "Scotland": ["sco"],
    "United Arab Emirates": ["uae", "emirates"], "United States of America": ["usa", "us", "america", "united states"], "Nepal": [], "Namibia": [],
    "Oman": [], "Kenya": [], "Canada": [], "Papua New Guinea": ["png"], "Hong Kong": [], "Uganda": [], "Bermuda": [], "Italy": [], "Thailand": [],
}
SHOWN = {"United States of America": "USA", "United Arab Emirates": "UAE"}
# Most obvious first: decides which answers score a single and which a six
POPULAR = ["India", "Australia", "England", "Pakistan", "South Africa", "New Zealand", "Sri Lanka", "West Indies", "Bangladesh", "Afghanistan",
           "Zimbabwe", "Ireland", "Netherlands", "Scotland", "Nepal", "United States of America", "United Arab Emirates", "Namibia", "Oman", "Kenya",
           "Canada", "Papua New Guinea", "Hong Kong", "Uganda"]
TEST_NATIONS = ["England", "Australia", "South Africa", "West Indies", "New Zealand", "India", "Pakistan", "Sri Lanka", "Zimbabwe", "Bangladesh",
                "Ireland", "Afghanistan"]
TEST_SINCE = {"Zimbabwe": 1992, "Bangladesh": 2000, "Ireland": 2017, "Afghanistan": 2017}
full_member = lambda team, year: team in TEST_NATIONS and year >= TEST_SINCE.get(team, 0)
EVENT = {  # Cricsheet event name -> (key, how to say it, women's?)
    "ICC World Cup": ("wc", "men's ODI World Cup", False), "World Cup": ("wc", "men's ODI World Cup", False), "ICC Cricket World Cup": ("wc", "men's ODI World Cup", False),
    "ICC World Twenty20": ("t20wc", "men's T20 World Cup", False), "World T20": ("t20wc", "men's T20 World Cup", False),
    "ICC Men's T20 World Cup": ("t20wc", "men's T20 World Cup", False), "ICC World T20": ("t20wc", "men's T20 World Cup", False),
    "ICC Champions Trophy": ("ct", "Champions Trophy", False), "Asia Cup": ("asia", "men's Asia Cup", False),
    "ICC World Test Championship Final": ("wtc", "World Test Championship", False), "ICC World Test Championship": ("wtc", "World Test Championship", False),
    "ICC Women's World Cup": ("wwc", "Women's ODI World Cup", True), "Women's World Cup": ("wwc", "Women's ODI World Cup", True),
    "ICC Women's T20 World Cup": ("wt20", "Women's T20 World Cup", True), "Women's World T20": ("wt20", "Women's T20 World Cup", True),
    "ICC Women's World Twenty20": ("wt20", "Women's T20 World Cup", True), "Women's Asia Cup": ("wasia", "Women's Asia Cup", True),
}
NAMES = {k: (say, w) for k, say, w in EVENT.values()}
# Titles won before Cricsheet's records begin (2002 and earlier)
EARLY_WINNERS = {
    "wc": ["West Indies", "India", "Australia", "Pakistan", "Sri Lanka"],                      # 1975, 1979, 1983, 1987, 1992, 1996, 1999
    "ct": ["South Africa", "New Zealand", "India", "Sri Lanka"],                              # 1998, 2000, 2002 (shared)
    "asia": ["India", "Sri Lanka", "Pakistan"],                                               # 1984 to 2000
    "wwc": ["England", "Australia", "New Zealand"],                                           # 1973 to 2000
    "wt20": ["England"],                                                                      # 2009, before the records here
}
KNOCKOUT = {"Final", "Semi Final", "Quarter Final", "Eliminator"}      # lose and you're out: not the Super 8s or Super Sixes
STAGE = {"Semi-Final": "Semi Final", "Quarter-Final": "Quarter Final"}
FMT = {"Test": "Test", "ODI": "ODI", "T20": "T20 international"}
# Cricsheet has no Afghanistan men's matches, so their headline results are added here, only ones beyond doubt
AFGHANISTAN = [
    ("beatAtWC", "England"),      # Delhi, 2023 World Cup
    ("beatAtWC", "Pakistan"),     # Chennai, 2023 World Cup
    ("beatAtWC", "Sri Lanka"),    # Pune, 2023 World Cup
    ("beatAtWC", "Australia"),    # Kingstown, 2024 T20 World Cup
    ("beatAtWC", "New Zealand"),  # Providence, 2024 T20 World Cup
    ("lostSemi", "t20wc"),        # Tarouba, 2024, to South Africa
    ("at", "wc"), ("at", "t20wc"), ("at", "ct"), ("at", "asia"),
    ("tie", "ODI"),               # India, Asia Cup 2018
]


def team_prompts(raw):
    seen = defaultdict(lambda: defaultdict(Counter))   # fact -> sex -> team -> times
    years = defaultdict(set)                           # event key -> years in the data
    add = lambda fact, sex, team, n=1: seen[fact][sex].__setitem__(team, seen[fact][sex][team] + n) if team in ALIASES else None
    for zname in ("tests_json.zip", "odis_json.zip", "t20s_json.zip"):
        with zipfile.ZipFile(raw / zname) as archive:
            for name in archive.namelist():
                if not name.endswith(".json"):
                    continue
                m = json.loads(archive.read(name))
                info = m["info"]
                fmt = {"MDM": "Test", "ODM": "ODI", "IT20": "T20"}.get(info["match_type"], info["match_type"])
                if fmt not in FMT:
                    continue
                sex, teams = info["gender"], info["teams"]
                if len(teams) != 2:
                    continue
                year = int(info["dates"][0][:4])
                out = info.get("outcome", {})
                winner = out.get("winner") or out.get("eliminator")
                loser = (teams[1] if winner == teams[0] else teams[0]) if winner in teams else None
                ev = info.get("event", {})
                key = EVENT.get(ev.get("name"), (None,))[0]
                stage = STAGE.get(ev.get("stage"), ev.get("stage"))
                if key == "wtc":
                    stage = "Final"      # the only Test Championship match with a winner that matters
                f = FMT[fmt]
                for t in teams:
                    add(("played", f), sex, t)
                # Tournaments
                if key:
                    years[key].add(year)
                    for t in teams:
                        add(("at", key), sex, t)
                    if stage == "Final":
                        for t in teams:
                            add(("final", key), sex, t)
                        if winner in teams:
                            add(("won", key), sex, winner)
                            add(("lostFinal", key), sex, loser)
                    if stage == "Semi Final":
                        for t in teams:
                            add(("semi", key), sex, t)
                        if loser:
                            add(("lostSemi", key), sex, loser)
                    if stage in KNOCKOUT and winner in teams:
                        add(("koWin", key), sex, winner)
                    if loser and key in ("wc", "t20wc", "wwc", "wt20") and not full_member(winner, year) and full_member(loser, year):
                        add(("upsetBy", "wc"), sex, loser)
                        add(("upset", "wc"), sex, winner)
                    if loser and key in ("wc", "t20wc") and loser in POPULAR[:8]:
                        add(("beatAtWC", loser), sex, winner)
                # Results
                if out.get("result") == "tie":
                    add(("tie", f), sex, teams[0])
                    add(("tie", f), sex, teams[1])
                if winner in teams and out.get("eliminator"):
                    add(("superOver", ""), sex, winner)
                by = out.get("by", {})
                if winner in teams and by.get("runs") == 1:
                    add(("byOne", ""), sex, winner)
                    add(("lostByOne", ""), sex, loser)
                if winner in teams and by.get("innings"):
                    add(("innings", f), sex, winner)
                if winner in teams and fmt == "Test" and loser:
                    add(("beatInTest", loser), sex, winner)
                totals = {}
                for inn in m.get("innings", []):
                    if inn.get("super_over"):
                        continue
                    team = inn.get("team")
                    balls = [b for o in inn.get("overs", []) for b in o["deliveries"]]
                    runs = sum(b["runs"]["total"] for b in balls)
                    wkts = sum(len(b.get("wickets", [])) for b in balls)
                    totals.setdefault(team, []).append(runs)
                    allout = wkts >= 10
                    if allout and fmt == "ODI" and runs < 50:
                        add(("under50", "ODI"), sex, team)
                    if allout and fmt == "T20" and runs < 50:
                        add(("under50", "T20"), sex, team)
                    if allout and fmt == "Test" and runs < 60:
                        add(("under60", "Test"), sex, team)
                    if fmt == "ODI" and runs >= 400:
                        add(("big", "ODI"), sex, team)
                    if fmt == "T20" and runs >= 230:
                        add(("big", "T20"), sex, team)
                    if fmt == "Test" and runs >= 700:
                        add(("big", "Test"), sex, team)
                inns = [i for i in m.get("innings", []) if not i.get("super_over")]
                if fmt == "ODI" and len(inns) == 2 and winner == inns[1].get("team"):
                    target = sum(b["runs"]["total"] for o in inns[0].get("overs", []) for b in o["deliveries"]) + 1
                    if target >= 330:
                        add(("chase", "ODI"), sex, winner)

    for fact in AFGHANISTAN:
        add(fact, "male", "Afghanistan")
    add(("koWin", "t20wc"), "male", "South Africa")     # beat Afghanistan in that 2024 semi-final
    out = []

    def ask(kind, text, counts, least=3, women=False, extra=()):
        text = text.replace(" a ODI", " an ODI").replace(" a international", " an international")
        teams = [t for t in counts if t in ALIASES] + [t for t in extra if t in ALIASES and t not in counts]
        if not least <= len(teams) <= 40:
            return
        rank = {t: i for i, t in enumerate(POPULAR)}
        teams.sort(key=lambda t: (-counts.get(t, 1), rank.get(t, 99)))
        out.append({"t": text, "k": kind, "w": int(women), "a": [[SHOWN.get(t, t), t.lower(), *ALIASES[t]] for t in teams]})

    for key, (say, women) in NAMES.items():
        sex = "female" if women else "male"
        since = min(years[key]) if years[key] else 2002
        early = EARLY_WINNERS.get(key, [])
        wins = seen["won", key][sex]
        ask("trophy", f"Has won the {say}", wins, extra=early, women=women)
        if not early:
            ask("trophy", f"Has played in a {say} final", seen["final", key][sex], women=women)
            ask("knockout", f"Has lost a {say} final", seen["lostFinal", key][sex], women=women)
        else:
            ask("trophy", f"Has played in a {say} final since {since}", seen["final", key][sex], women=women)
            ask("knockout", f"Has lost a {say} final since {since}", seen["lostFinal", key][sex], women=women)
        if key == "wtc":
            continue                                       # one match a cycle: only the final means anything
        ask("knockout", f"Was knocked out in a {say} semi-final" + ("" if key in ("t20wc", "wt20") else f" since {since}"),
            seen["lostSemi", key][sex], women=women)
        ask("knockout", f"Has won a knockout match at the {say}" + ("" if key in ("t20wc", "wt20") else f" since {since}"),
            seen["koWin", key][sex], women=women)
        ask("teams", f"Has played at the {say}" + ("" if key in ("t20wc", "wt20") else f" since {since}"), seen["at", key][sex], least=6, women=women)
        ask("teams", f"Has played at the {say} but never reached a final" + ("" if key in ("t20wc", "wt20") else f" since {since}"),
            {t: n for t, n in seen["at", key][sex].items() if t not in seen["final", key][sex] and t not in early}, women=women)

    # Across the ICC events
    icc = Counter()
    for key in ("wc", "t20wc", "ct", "wtc"):
        icc.update(seen["won", key]["male"])
        icc.update({t: 1 for t in EARLY_WINNERS.get(key, [])})
    ask("trophy", "Has won a men's ICC trophy: the ODI World Cup, T20 World Cup, Champions Trophy or Test Championship", icc)
    both = {t: 1 for t in set(seen["won", "wc"]["male"]) | set(EARLY_WINNERS["wc"]) if t in seen["won", "t20wc"]["male"]}
    ask("trophy", "Has won both the men's ODI World Cup and the T20 World Cup", both)
    ask("teams", "Has played Test cricket", {t: 1 for t in TEST_NATIONS})
    # Cricsheet's records start around 2002: anything older could have more answers than it knows, so say so
    ask("upset", "Lost to a team without Test status at a men's World Cup (ODI or T20) since 2003", seen["upsetBy", "wc"]["male"])
    ask("upset", "Beat a Test-playing country at a men's World Cup (ODI or T20) without having Test status, since 2003", seen["upset", "wc"]["male"])
    for t in POPULAR[:8]:
        ask("upset", f"Has beaten {t} at a men's World Cup (ODI or T20) since 2003", seen["beatAtWC", t]["male"])
        ask("teams", f"Has beaten {t} in a Test since 2002", seen["beatInTest", t]["male"])

    for sex, women in (("male", False), ("female", True)):
        w = "women's " if women else ""
        for f in ("ODI", "T20 international"):
            ask("collapse", f"Was bowled out for under 50 in a {w}{f} since 2002", seen["under50", "ODI" if f == "ODI" else "T20"][sex], women=women)
            ask("results", f"Has tied a {w}{f} since 2002", seen["tie", f][sex], women=women)
        ask("collapse", f"Was bowled out for under 60 in a {w}Test since 2002", seen["under60", "Test"][sex], women=women)
        ask("results", f"Made 400 or more in a {w}ODI innings since 2002", seen["big", "ODI"][sex], women=women)
        ask("results", f"Made 230 or more in a {w}T20 international since 2002", seen["big", "T20"][sex], women=women)
        ask("results", f"Chased down a target of 330 or more to win a {w}ODI since 2002", seen["chase", "ODI"][sex], women=women)
        ask("results", f"Won a {w}international by just one run since 2002", seen["byOne", ""][sex], women=women)
        ask("results", f"Lost a {w}international by just one run since 2002", seen["lostByOne", ""][sex], women=women)
        ask("results", f"Won a {w}international in a super over since 2002", seen["superOver", ""][sex], women=women)
    ask("results", "Made 700 or more in a Test innings since 2002", seen["big", "Test"]["male"])
    ask("results", "Won a Test by an innings since 2002", seen["innings", "Test"]["male"])
    return out
