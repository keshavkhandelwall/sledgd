"""
Step 2 of 2: writes stumpd-backend/data/longshot.json, the answer book for the Long Shot game.
Every prompt is stored with the full list of players who answer it.

    python scripts/build_longshot_ipl.py     step 1: IPL facts from the ball-by-ball CSV
    python -I scripts/build_longshot.py      step 2: internationals from Cricsheet, then all prompts

Needs, in ml-pipeline/data/raw/cricsheet/ (not in git; from cricsheet.org):
tests_json.zip, odis_json.zip, t20s_json.zip, people.csv, names.csv.
Cricsheet data is used under the Open Data Commons Attribution License, so the game credits it.

The records start around 2002 and miss some matches. Prompts therefore ask about things that
happened ("scored a hundred against"), never international career totals. Cricsheet also withholds
Afghanistan's men's matches; KNOWN below puts back famous feats against them, and the rules say so.
"""
import csv
import json
import re
import zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "ml-pipeline/data/raw/cricsheet"
IPL = ROOT / "ml-pipeline/data/processed/longshot_ipl.json"
OUT = ROOT / "stumpd-backend/data/longshot.json"

TOP = ["India", "Australia", "England", "Pakistan", "South Africa", "New Zealand", "Sri Lanka", "West Indies", "Bangladesh", "Zimbabwe", "Afghanistan", "Ireland"]
OTHERS = ["Netherlands", "Scotland", "Nepal", "United Arab Emirates", "United States of America", "Namibia", "Oman", "Kenya", "Canada"]
SIDES = set(TOP + OTHERS)
CUPS = {
    ("ODI", "male"): {"ICC World Cup", "World Cup", "ICC Cricket World Cup"},
    ("T20", "male"): {"ICC World Twenty20", "World T20", "ICC Men's T20 World Cup"},
    ("ODI", "female"): {"ICC Women's World Cup", "Women's World Cup"},
    ("T20", "female"): {"ICC Women's T20 World Cup", "Women's World T20", "ICC Women's World Twenty20"},
}
BOWLER_WICKETS = {"bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket"}
# Cricsheet name, for picking prompts about stars
BATTERS = ["V Kohli", "RG Sharma", "MS Dhoni", "SR Tendulkar", "V Sehwag", "KS Williamson", "JE Root", "SPD Smith", "AB de Villiers", "CH Gayle", "RT Ponting", "KC Sangakkara",
           "BC Lara", "DA Warner", "Babar Azam", "BA Stokes", "Shubman Gill", "KP Pietersen", "HM Amla", "R Dravid", "Shahid Afridi", "BB McCullum", "RR Pant", "TM Head"]
BOWLERS = ["JJ Bumrah", "SL Malinga", "M Muralitharan", "SK Warne", "DW Steyn", "JM Anderson", "SCJ Broad", "MA Starc", "Rashid Khan", "R Ashwin", "Shaheen Shah Afridi", "TA Boult",
           "K Rabada", "Saeed Ajmal", "NM Lyon", "RA Jadeja", "B Lee", "GD McGrath", "Harbhajan Singh", "Shakib Al Hasan", "PJ Cummins", "Z Khan", "Shoaib Akhtar", "Mohammed Shami"]
IPL_TEAMS = {
    "CSK": "Chennai Super Kings", "MI": "Mumbai Indians", "RCB": "Royal Challengers Bengaluru", "KKR": "Kolkata Knight Riders", "RR": "Rajasthan Royals", "SRH": "Sunrisers Hyderabad",
    "DC": "Delhi (Daredevils or Capitals)", "PBKS": "Punjab (Kings XI or Kings)", "GT": "Gujarat Titans", "LSG": "Lucknow Super Giants",
    "DEC": "Deccan Chargers", "PWI": "Pune Warriors", "RPS": "Rising Pune Supergiant", "GL": "Gujarat Lions", "KTK": "Kochi Tuskers Kerala",
}


# (fact, scorecard name): well-known performances against Afghanistan's men
KNOWN = [
    (("hattrick", "male"), "Mohammed Shami"),              # 2019 World Cup
    (("cupScore", "ODI", "male", 100), "EJG Morgan"),      # 148, 2019 World Cup
    (("score", "ODI", "male", 150), "GJ Maxwell"),         # 201 not out, 2023 World Cup
    (("score", "T20", "male", 100), "V Kohli"),            # 122 not out, 2022 Asia Cup
]
# Afghanistan's men in the IPL: marked, so the game can explain why an international answer can't be checked
AFGHANS = {"Rashid Khan", "Mohammad Nabi", "Mujeeb Ur Rahman", "Rahmanullah Gurbaz", "Noor Ahmad", "Azmatullah Omarzai", "Fazalhaq Farooqi", "Naveen-ul-Haq", "Karim Janat", "Zahir Khan", "AM Ghazanfar"}
# Overseas players the IPL file doesn't mark as such
OVERSEAS = {"AJ Turner", "GD Phillips", "MJ Henry", "SH Johnson", "YA Abdulla"}
# Names fans use that the register doesn't give: men, then women
FAN_NAMES = {
    "male": dict(x.split("=") for x in "HC Brook=Harry Brook|DM de Silva=Dhananjaya de Silva|R Powell=Rovman Powell|PWH de Silva=Wanindu Hasaranga|HE van der Dussen=Rassie van der Dussen|BA King=Brandon King|DJ Willey=David Willey|R Shepherd=Romario Shepherd|E Lewis=Evin Lewis|J Charles=Johnson Charles|NL McCullum=Nathan McCullum|MG Bracewell=Michael Bracewell|C de Grandhomme=Colin de Grandhomme|TL Seifert=Tim Seifert|FH Allen=Finn Allen|JA Duffy=Jacob Duffy|LJ Wright=Luke Wright|RE van der Merwe=Roelof van der Merwe|HR Walsh=Hayden Walsh|DP Nannes=Dirk Nannes|J Theron=Rusty Theron|HMRKB Herath=Rangana Herath".split("|")),
    "female": dict(x.split("=") for x in "H Kaur=Harmanpreet Kaur|DB Sharma=Deepti Sharma|S Mandhana=Smriti Mandhana|JI Rodrigues=Jemimah Rodrigues|RM Ghosh=Richa Ghosh|DN Wyatt=Danni Wyatt|S Luus=Sune Luus|S Ecclestone=Sophie Ecclestone|M Raj=Mithali Raj|P Vastrakar=Pooja Vastrakar|RP Yadav=Radha Yadav|AC Jayangani=Chamari Athapaththu|RS Gayakwad=Rajeshwari Gayakwad|NR Sciver=Nat Sciver-Brunt|A Khaka=Ayabonga Khaka|J Goswami=Jhulan Goswami|SA Campbelle=Shemaine Campbelle|SIR Dunkley=Sophia Dunkley|DJS Dottin=Deandra Dottin|T Brits=Tazmin Brits|H Deol=Harleen Deol|D van Niekerk=Dane van Niekerk|SJ Taylor=Sarah Taylor|PG Raut=Punam Raut".split("|")),
}


def read_matches(job):
    """Facts from one slice of one zip: a list of (fact, player id) pairs, plus appearances."""
    zip_name, part, parts = job
    facts, caps, names = set(), defaultdict(int), {}
    with zipfile.ZipFile(RAW / zip_name) as archive:
        files = sorted(n for n in archive.namelist() if n.endswith(".json"))[part::parts]
        for file in files:
            match = json.loads(archive.read(file))
            info = match["info"]
            teams = info["teams"]
            if not SIDES.intersection(teams):
                continue
            sex, year = info["gender"], int(info["dates"][0][:4])
            fmt = {"Test": "Test", "ODI": "ODI", "T20": "T20"}[info["match_type"]]
            who = info["registry"]["people"]
            event = info.get("event", {})
            cup = event.get("name") in CUPS.get((fmt, sex), ())
            outcome = info.get("outcome", {})
            # A tie settled by a super over or boundary count (the 2019 final) names an "eliminator"
            final, winner = cup and event.get("stage") == "Final", outcome.get("winner") or outcome.get("eliminator")
            g = (fmt, sex)
            for team, xi in info["players"].items():
                for name in xi:
                    pid = who[name]
                    names[pid] = name
                    caps[pid, team, fmt, sex, year] += 1
                    if cup:
                        facts.add((("cup", *g, team), pid))
                        if final:
                            facts.add((("final", *g), pid))
                            if winner == team:
                                facts.add((("champion", *g), pid))
            for team, xi in info["players"].items():
                rival = teams[1] if team == teams[0] else teams[0]
                if team in TOP[:8] and rival not in TOP[:8] and winner == rival:
                    facts.update((("upset", sex), who[name]) for name in xi)
                if final and winner == rival:
                    facts.update((("lostFinal", sex), who[name]) for name in xi)
            normal = [i for i in match.get("innings", []) if not i.get("super_over")]
            ducks = defaultdict(int)
            for number, innings in enumerate(normal):
                side = innings["team"]
                rival = teams[1] if side == teams[0] else teams[0]
                faced, conceded, order, spell_balls = defaultdict(int), defaultdict(int), [], defaultdict(int)
                last_ball = None
                runs, wickets, out, streak = defaultdict(int), defaultdict(int), set(), defaultdict(int)
                for over in innings.get("overs", []):
                    off_over, sixes = defaultdict(int), defaultdict(int)
                    for ball in over["deliveries"]:
                        bat, bowl, r = ball["batter"], ball["bowler"], ball["runs"]["batter"]
                        for name in (bat, ball["non_striker"]):
                            if name not in order:
                                order.append(name)
                        extras = ball.get("extras", {})
                        cost = r + extras.get("wides", 0) + extras.get("noballs", 0)
                        off_over[bowl] += cost
                        conceded[bowl] += cost
                        spell_balls[bowl] += 1
                        faced[bat] += "wides" not in extras
                        sixes[bat] += r == 6
                        last_ball = ball
                        for w in ball.get("wickets", []):
                            gone = w["player_out"]
                            if w["kind"] == "run out":
                                partner = ball["non_striker"] if gone == bat else bat
                                facts.add((("ranOutPartner", who[gone]), who[partner]))
                                if faced[gone] == 0:
                                    facts.add((("diamond", sex), who[gone]))
                            elif w["kind"] == "hit wicket":
                                facts.add((("hitWicket", sex), who[gone]))
                            if w["kind"] in BOWLER_WICKETS:
                                if runs[gone] + (r if gone == bat else 0) == 0:
                                    facts.add((("duckTo", who[gone]), who[bowl]))
                                if faced[gone] == 1:
                                    facts.add((("golden", sex, bool(cup)), who[gone]))
                                facts.add((("fellTo", who[bowl]), who[gone]))
                        runs[bat] += r
                        if r == 6 and not ball["runs"].get("non_boundary"):
                            facts.add((("sixOff", who[bowl]), who[bat]))
                        taken = 0
                        for w in ball.get("wickets", []):
                            out.add(w["player_out"])
                            if w["kind"] in BOWLER_WICKETS:
                                taken += 1
                                facts.add((("gotOut", who[w["player_out"]]), who[bowl]))
                            if w["kind"] == "stumped" and w.get("fielders") and w["fielders"][0].get("name") in who:
                                facts.add((("stumping", *g), who[w["fielders"][0]["name"]]))
                        wickets[bowl] += taken
                        legal = not {"wides", "noballs"} & set(ball.get("extras", {}))
                        streak[bowl] = streak[bowl] + 1 if taken else 0 if legal else streak[bowl]
                        if streak[bowl] >= 3:
                            facts.add((("hattrick", sex), who[bowl]))
                    facts.update((("bigOver", sex), who[b]) for b, n in off_over.items() if n >= 28)
                    facts.update((("sixesOver", sex), who[b]) for b, n in sixes.items() if n >= 4)
                if number == len(normal) - 1 and number in (1, 3) and winner == side and last_ball and last_ball["runs"]["batter"] == 6:
                    facts.add((("winningSix", sex), who[last_ball["batter"]]))
                for place, name in enumerate(order, 1):
                    if place >= 8 and runs[name] >= 50:
                        facts.add((("tailFifty", sex), who[name]))
                    if name not in out and runs[name] == 99:
                        facts.add((("strandedOn99", sex), who[name]))
                    if name in out and runs[name] == 99:
                        facts.add((("outOn99", sex), who[name]))
                    if name in out and runs[name] == 0:
                        ducks[name] += 1
                        if fmt == "Test" and ducks[name] == 2:
                            facts.add((("pair", sex), who[name]))
                    if faced[name] >= 50 and runs[name] <= 5:
                        facts.add((("crawl", sex), who[name]))
                    if fmt == "T20" and faced[name] >= 20 and runs[name] < 0.7 * faced[name]:
                        facts.add((("slowT20", sex), who[name]))
                if fmt == "T20":
                    facts.update((("sixtySpell", sex), who[b]) for b, n in conceded.items() if n >= 55)
                for name, n in runs.items():
                    pid = who[name]
                    for mark in (50, 100, 150, 200):
                        if n >= mark:
                            facts.add((("score", *g, mark), pid))
                            facts.add((("scoreVs", *g, mark, rival), pid))
                            if cup:
                                facts.add((("cupScore", *g, mark), pid))
                    if 90 <= n <= 99 and name in out:
                        facts.add((("nineties", *g), pid))
                    if n == 0 and name in out and cup:
                        facts.add((("cupDuck", *g), pid))
                for name, n in wickets.items():
                    if n >= 5:
                        facts.add((("five", *g), who[name]))
                        facts.add((("fiveVs", *g, rival), who[name]))
                    if n >= 4 and cup:
                        facts.add((("cupFour", *g), who[name]))
    return facts, dict(caps), names


def fan_name(card, variants, override):
    """'JE Root' -> 'Joe Root', using the spellings in Cricsheet's register."""
    if override:
        return override
    first, _, rest = card.partition(" ")
    if not rest or not first.isupper() or len(first) > 4:
        return card
    surname = card.split()[-1]
    good = [v for v in variants if v.split()[-1] == surname and len(v.split()) == 2 and re.fullmatch(r"[A-Z][a-z'-]+", v.split()[0]) and v[0] in first]
    # Prefer the name matching the first initial, then the shortest
    return min(good, key=lambda v: (v[0] != first[0], len(v)), default=card)


def main():
    jobs = [(z, i, 4) for z in ("tests_json.zip", "odis_json.zip", "t20s_json.zip") for i in range(4)]
    facts, caps, names = defaultdict(set), defaultdict(int), {}
    with ProcessPoolExecutor(max_workers=6) as pool:
        for f, c, n in pool.map(read_matches, jobs):
            for key, pid in f:
                facts[key].add(pid)
            for key, v in c.items():
                caps[key] += v
            names.update(n)

    ipl = json.loads(IPL.read_text(encoding="utf-8"))
    register = list(csv.DictReader((RAW / "people.csv").open(encoding="utf-8")))
    variants = defaultdict(set)
    for row in csv.DictReader((RAW / "names.csv").open(encoding="utf-8")):
        variants[row["identifier"]].add(row["name"])

    # ── Who's who: international ids, then attach the IPL records by scorecard name ──
    team_caps, last_year, sex_of, total = defaultdict(lambda: defaultdict(int)), defaultdict(int), {}, defaultdict(int)
    formats = defaultdict(set)
    for (pid, team, fmt, sex, year), v in caps.items():
        if team in SIDES:
            team_caps[pid][team] += v
            last_year[pid] = max(last_year[pid], year)
            sex_of[pid] = sex
            total[pid] += v
            formats[pid, team].add(fmt)
    by_name = defaultdict(list)
    for row in register:
        for n in {row["name"], row["unique_name"]}:
            by_name[n].append(row["identifier"])
    ipl_id, unsure = {}, []
    for p in ipl["players"]:
        p["os"] = p["os"] or p["n"] in OVERSEAS or p["n"] in AFGHANS
        if p["n"] in AFGHANS:
            ipl_id[p["n"]] = f"ipl:{p['n']}"
            continue
        ids = [i for i in dict.fromkeys(by_name.get(p["n"], [])) if sex_of.get(i) == "male"]
        if len(ids) > 1:
            # Same scorecard name: an Indian must have played for India, an overseas player for someone else
            ids = [i for i in ids if ("India" in team_caps[i]) != p["os"]]
        elif ids and not p["os"] and "India" not in team_caps[ids[0]] and p["m"] > 5:
            unsure.append(p["n"])
            ids = []
        ipl_id[p["n"]] = ids[0] if len(ids) == 1 else f"ipl:{p['n']}"
    overrides = {ipl_id[p["n"]]: p["f"] for p in ipl["players"] if p["f"] != p["n"]}
    ipl_of = {ipl_id[p["n"]]: p for p in ipl["players"]}

    def most_capped(card, sex):
        return max((i for i, c in names.items() if c == card and sex_of.get(i) == sex), key=lambda i: total[i], default=None)
    for sex, fans in FAN_NAMES.items():
        for card, fan in fans.items():
            pid = most_capped(card, sex)
            if pid:
                overrides[pid] = fan
            else:
                print("no such player:", card, sex)
    for key, card in KNOWN:
        facts[key].add(most_capped(card, "male"))

    everyone = sorted(set(team_caps) | set(ipl_of))
    pull = {"India": 2.6, "Australia": 1.5, "England": 1.5, "Pakistan": 1.5, "South Africa": 1.3, "New Zealand": 1.3, "Sri Lanka": 1.1, "West Indies": 1.2, "Bangladesh": 1.0}
    players = []
    for pid in everyone:
        card = names.get(pid) or ipl_of[pid]["n"]
        p = ipl_of.get(pid)
        side = max(team_caps[pid], key=team_caps[pid].get) if pid in team_caps else ""
        # How likely fans are to think of them: caps, runs and wickets, the side they play for, how recent
        fame = (total[pid] * pull.get(side, 0.4)) ** 1.5 * (0.3 if sex_of.get(pid) == "female" else 1)
        if p:
            fame += p["m"] ** 1.6 + p["potm"] * 40
        last = max(last_year.get(pid, 0), p["last"] if p else 0)
        fame *= 0.4 + 0.6 * max(0.0, 1 - (2026 - last) / 18)
        players.append({"id": pid, "f": fan_name(card, variants[pid], overrides.get(pid)), "n": card, "t": side or ("Afghanistan" if card in AFGHANS else "IPL"), "w": round(fame + 1, 1)})
    players.sort(key=lambda p: -p["w"])
    index = {p["id"]: i for i, p in enumerate(players)}
    title = {p["id"]: p["f"] for p in players}

    # ── Prompts ──
    prompts = []

    def ask(group, kind, text, ids, checked=True, least=12):
        """checked=False: Afghanistan's men could belong here, but Cricsheet has no record of their matches.
        checked=2: needs a first name, and for some players we only have initials"""
        ids = sorted(index[i] for i in ids if i in index)
        if len(ids) >= least:
            prompts.append({"g": group, "k": kind, "q": text, "a": ids, "u": {True: 0, False: 1}[checked] if isinstance(checked, bool) else checked})

    star = {}
    for n in BATTERS + BOWLERS:
        ids = [i for i, card in names.items() if card == n and sex_of.get(i) == "male" and total[i] >= 30]
        if ids:
            star[n] = max(ids, key=total.get)
        else:
            print("too few matches on record to ask about", n)
    for n in filter(star.get, BATTERS):
        who = title[star[n]]
        ask("star", "gotOut", f"Got {who} out in an international", facts["gotOut", star[n]], False)
        ask("star", "duckTo", f"Got {who} out for a duck in an international", facts["duckTo", star[n]], False)
        ask("star", "ranOut", f"Was at the other end when {who} got run out in an international", facts["ranOutPartner", star[n]])
    for n in filter(star.get, BOWLERS):
        ask("star", "sixOff", f"Hit {title[star[n]]} for six in an international", facts["sixOff", star[n]], False)
    for n in ["V Kohli", "RG Sharma", "JE Root", "SR Tendulkar", "CH Gayle", "SPD Smith", "V Sehwag", "KP Pietersen", "KS Williamson", "TM Head", "Babar Azam", "DA Warner"]:
        ask("star", "partTimer", f"Got out to {title[most_capped(n, 'male')]}'s bowling in an international", facts["fellTo", most_capped(n, "male")], False)

    # Glory and embarrassment
    for text, key in [
        ("Hit the winning runs with a six in an international", "winningSix"), ("Hit four or more sixes in one international over", "sixesOver"),
        ("Bowled an over that went for 28 or more in an international", "bigOver"), ("Went for 55 or more runs in one T20 international", "sixtySpell"),
        ("Out for 99 in an international. One run short", "outOn99"), ("Got a pair: out for nought twice in the same Test", "pair"),
        ("Run out without facing a single ball in an international", "diamond"), ("Out hit wicket in an international", "hitWicket"),
        ("Faced 50 balls or more in an international and made five or fewer", "crawl"), ("Batted at No. 8 or lower in an international and still made fifty", "tailFifty"),
        ("Batted at a snail's pace in a T20 international: 20 balls or more, under 70 runs per 100", "slowT20"), ("Took an international hat-trick", "hattrick"),
        ("Lost a World Cup final, 50-over or T20", "lostFinal"), ("In a big team that lost to a small one: a top-eight side beaten by anyone outside it", "upset"),
    ]:
        ask("moment", "feat", text, facts[key, "male"] | facts[key, "female"], key in ("lostFinal", "upset"))
    ask("moment", "cup", "Out first ball at a World Cup", facts["golden", "male", True] | facts["golden", "female", True], False)
    for text, fact in [
        ("Won a World Cup final, 50-over or T20, men's or women's", "champion"), ("Played in a World Cup final, 50-over or T20", "final"),
    ]:
        ask("moment", "cup", text, set().union(*(facts[fact, f, s] for f in ("ODI", "T20") for s in ("male", "female"))))
    for text, key in [
        ("Scored a hundred at a men's 50-over World Cup", ("cupScore", "ODI", "male", 100)), ("Out for a duck at a men's 50-over World Cup", ("cupDuck", "ODI", "male")),
        ("Scored a hundred in a T20 international (men's)", ("score", "T20", "male", 100)), ("Scored a double hundred in a men's Test", ("score", "Test", "male", 200)),
        ("Scored 150 or more in a men's one-day international", ("score", "ODI", "male", 150)), ("Took five wickets in a men's T20 international", ("five", "T20", "male")),
        ("Scored a hundred in a women's international", None),
    ]:
        ask("moment", "score", text, facts[key] if key else facts["score", "ODI", "female", 100] | facts["score", "T20", "female", 100] | facts["score", "Test", "female", 100], key is None)
    for text, key in [("Out for a duck in a women's World Cup match", ("cupDuck", "ODI", "female")), ("Scored a fifty at a Women's T20 World Cup", ("cupScore", "T20", "female", 50)), ("Took five wickets in a women's one-day international", ("five", "ODI", "female"))]:
        ask("moment", "women", text, facts[key])

    # Names
    def named(test):
        """Players whose first name we know, by first and last name"""
        found = set()
        for i in everyone:
            words = title[i].replace("-", " ").split()
            if len(words) > 1 and (len(words[0]) > 3 or words[0].istitle() and len(words[0]) > 2) and test(words[0], words[-1]):
                found.add(i)
        return found

    def surnames(options):
        return {i for i in everyone if title[i].split()[-1] in options and " " in title[i]}
    jobs = "Archer Baker Barber Bishop Butcher Carpenter Carter Chandler Cook Cooper Farmer Fisher Fletcher Gardner Hunter King Knight Marshall Mason Miller Parker Pope Potter Shepherd Smith Tanner Taylor Turner Tyler Walker Weaver Wright Cartwright Dean Sawyer Glover Skinner Slater Porter Page Forester Foster Bowler Piper Clark Clarke".split()
    for text, ids in [
        ("Has a surname that is also a job, like Archer", surnames(jobs)), ("Has a colour for a surname", surnames("White Green Brown Black Gray Grey Gold Silver Rose Blue Browne Greene Whyte".split())),
        ("First name and surname start with the same letter", named(lambda a, b: a[0] == b[0])), ("Surname starts with Z", {i for i in everyone if title[i].split()[-1][0] == "Z" and " " in title[i]}),
        ("Surname starts with V", {i for i in everyone if title[i].split()[-1][0] == "V" and " " in title[i]}), ("Surname starts with O", {i for i in everyone if title[i].split()[-1][0] == "O" and " " in title[i]}),
        ("Surname has four letters or fewer", {i for i in everyone if len(title[i].split()[-1]) <= 4 and " " in title[i]}), ("First name is four letters or fewer, no initials", named(lambda a, b: len(a) <= 4 and not a.isupper())),
        ("Surname has ten letters or more", {i for i in everyone if len(re.sub("[^A-Za-z]", "", title[i].split()[-1])) >= 10}),
        ("First name is longer than their surname", named(lambda a, b: len(a) > len(b))),
        ("First name is Mohammed, however you spell it", {i for i in everyone if re.match(r"(Moh?amm?[ae]d|Muhamm?[ae]d|Mohd)$", title[i].split()[0]) and " " in title[i]}),
    ]:
        ask("name", "letters", text, ids, 2 if text.startswith("First") else True)
    for word in ["Sharma", "Singh", "Khan", "Patel", "Smith", "Ahmed", "Taylor", "Ali", "Kumar", "Silva", "Williams", "Jones", "Perera", "Kaur"]:
        ask("name", "surname", f"You're picking an all-{word} XI. Name a player with that surname", surnames([word]))
    for first in ["David", "James", "Chris", "Matthew", "Michael", "Ben", "Tom", "Sam", "Mark", "Shane"]:
        ask("name", "first", f"You're picking an all-{first} XI. Name a player with that first name", {i for i in everyone if title[i].split()[0] == first and " " in title[i]}, 2)

    # Sides
    for team in TOP:
        ask("side", "cupTeam", f"Has played for {team} at a men's World Cup, 50-over or T20", facts["cup", "ODI", "male", team] | facts["cup", "T20", "male", team])
        ask("side", "womenTeam", f"Has played for {team} at a Women's World Cup, 50-over or T20", facts["cup", "ODI", "female", team] | facts["cup", "T20", "female", team])
    ask("side", "misc", "Played for two different countries", {i for i, t in team_caps.items() if len(t) > 1})

    def ipl_where(test):
        return {ipl_id[p["n"]] for p in ipl["players"] if test(p)}
    played = {p["n"]: {t[:-4] for t in p["ts"]} for p in ipl["players"]}
    big = ["CSK", "MI", "RCB", "KKR", "RR", "SRH", "DC", "PBKS"]
    for i, a in enumerate(big):
        for b in big[i + 1:]:
            ask("side", "iplPair", f"Has played for both {IPL_TEAMS[a]} and {IPL_TEAMS[b]}", ipl_where(lambda p: {a, b} <= played[p["n"]]))
    for code, team in IPL_TEAMS.items():
        ask("side", "overseas", f"An overseas player who has turned out for {team}", ipl_where(lambda p: p["os"] and code in played[p["n"]]))
        if code in ("DEC", "PWI", "RPS", "GL", "KTK"):
            ask("side", "gone", f"Remember them? Anyone who played for {team}", ipl_where(lambda p: code in played[p["n"]]))
    for year, code in ipl["champions"].items():
        ask("side", "iplChampions", f"Played for {IPL_TEAMS[code]} the year they won the IPL, {year}", ipl_where(lambda p: code + year in p["ts"]))
    for text, test in [
        ("Hit an IPL hundred", lambda p: p["hs"] >= 100), ("Got into the nineties in the IPL but never made a hundred", lambda p: 90 <= p["hs"] <= 99),
        ("IPL journeyman: played for five or more teams", lambda p: len(played[p["n"]]) >= 5), ("Loyal to one IPL team for 50 matches or more, and never played for another", lambda p: p["m"] >= 50 and len(played[p["n"]]) == 1),
        ("Played 50 IPL matches without ever hitting a six", lambda p: p["m"] >= 50 and not p["six"]), ("Played in the very first IPL season, 2008", lambda p: p["first"] == 2008),
        ("Won the IPL final as a player three times or more", lambda p: p["cup"] >= 3), ("Took a five-wicket haul in the IPL", lambda p: p["best"] >= 5),
        ("Played 100 IPL matches and never won the final", lambda p: p["m"] >= 100 and not p["cup"]),
    ]:
        ask("side", "iplFeats", text, ipl_where(test))

    book = {"iplTo": ipl["to"], "players": [[p["f"], p["n"], p["t"], p["w"]] for p in players], "prompts": prompts}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(book, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    kinds = defaultdict(list)
    for p in prompts:
        kinds[p["g"] + "/" + p["k"]].append(len(p["a"]))
    print(f"{len(players)} players, {len(prompts)} prompts, {OUT.stat().st_size // 1024} KB")
    print({k: f"{len(v)} x {min(v)}-{max(v)}" for k, v in kinds.items()})
    print("IPL names matched to an international:", sum(not i.startswith("ipl:") for i in ipl_id.values()), "| unsure, kept separate:", unsure)
    print("still initials among the 400 best known:", [p["f"] for p in players[:400] if p["f"].split()[0].isupper() and len(p["f"].split()[0]) < 4])


if __name__ == "__main__":
    main()
