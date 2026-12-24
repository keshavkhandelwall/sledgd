"""
Step 1 of 2 for the Long Shot game: IPL facts per player, from stumpd-backend/ipl_data.csv
(ball by ball, not in git). Step 2 is build_longshot.py.

    python scripts/build_longshot_ipl.py     (needs pandas)

A player "played" for a side if they batted, stood at the other end or bowled for it.
Someone who only fielded is not in this file.
"""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CODES = {
    "Kolkata Knight Riders": "KKR", "Royal Challengers Bangalore": "RCB", "Royal Challengers Bengaluru": "RCB", "Chennai Super Kings": "CSK",
    "Kings XI Punjab": "PBKS", "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Delhi Daredevils": "DC", "Delhi Capitals": "DC",
    "Mumbai Indians": "MI", "Deccan Chargers": "DEC", "Kochi Tuskers Kerala": "KTK", "Pune Warriors": "PWI", "Sunrisers Hyderabad": "SRH",
    "Rising Pune Supergiants": "RPS", "Rising Pune Supergiant": "RPS", "Gujarat Lions": "GL", "Lucknow Super Giants": "LSG", "Gujarat Titans": "GT",
}
# Scorecard name -> the name fans use. Anyone not listed is still found by surname, or first name and surname.
FULL = dict(line.split("=") for line in """
RG Sharma=Rohit Sharma|V Kohli=Virat Kohli|RA Jadeja=Ravindra Jadeja|KD Karthik=Dinesh Karthik|S Dhawan=Shikhar Dhawan|R Ashwin=Ravichandran Ashwin|SK Raina=Suresh Raina
RV Uthappa=Robin Uthappa|PP Chawla=Piyush Chawla|B Kumar=Bhuvneshwar Kumar|SP Narine=Sunil Narine|AT Rayudu=Ambati Rayudu|DA Warner=David Warner|AM Rahane=Ajinkya Rahane
KA Pollard=Kieron Pollard|SV Samson=Sanju Samson|YS Chahal=Yuzvendra Chahal|AR Patel=Axar Patel|YK Pathan=Yusuf Pathan|MK Pandey=Manish Pandey|A Mishra=Amit Mishra
DJ Bravo=Dwayne Bravo|G Gambhir=Gautam Gambhir|SA Yadav=Suryakumar Yadav|HH Pandya=Hardik Pandya|UT Yadav=Umesh Yadav|F du Plessis=Faf du Plessis|SR Watson=Shane Watson
WP Saha=Wriddhiman Saha|JJ Bumrah=Jasprit Bumrah|KH Pandya=Krunal Pandya|CH Gayle=Chris Gayle|GJ Maxwell=Glenn Maxwell|PA Patel=Parthiv Patel|DA Miller=David Miller
AD Russell=Andre Russell|SS Iyer=Shreyas Iyer|MA Agarwal=Mayank Agarwal|RR Pant=Rishabh Pant|SL Malinga=Lasith Malinga|MM Sharma=Mohit Sharma|P Kumar=Praveen Kumar
JC Buttler=Jos Buttler|TA Boult=Trent Boult|I Sharma=Ishant Sharma|HV Patel=Harshal Patel|Q de Kock=Quinton de Kock|N Rana=Nitish Rana|JD Unadkat=Jaydev Unadkat
BB McCullum=Brendon McCullum|MP Stoinis=Marcus Stoinis|DJ Hooda=Deepak Hooda|M Vijay=Murali Vijay|V Sehwag=Virender Sehwag|R Vinay Kumar=Vinay Kumar|SN Thakur=Shardul Thakur
IK Pathan=Irfan Pathan|Z Khan=Zaheer Khan|JH Kallis=Jacques Kallis|RA Tripathi=Rahul Tripathi|DW Steyn=Dale Steyn|DL Chahar=Deepak Chahar|R Bhatia=Rajat Bhatia
NV Ojha=Naman Ojha|SPD Smith=Steve Smith|DS Kulkarni=Dhawal Kulkarni|DR Smith=Dwayne Smith|R Tewatia=Rahul Tewatia|JA Morkel=Albie Morkel|PP Ojha=Pragyan Ojha
AJ Finch=Aaron Finch|A Nehra=Ashish Nehra|KV Sharma=Karn Sharma|N Pooran=Nicholas Pooran|MK Tiwary=Manoj Tiwary|STR Binny=Stuart Binny|K Rabada=Kagiso Rabada
CV Varun=Varun Chakravarthy|R Dravid=Rahul Dravid|KM Jadhav=Kedar Jadhav|CH Morris=Chris Morris|AC Gilchrist=Adam Gilchrist|PP Shaw=Prithvi Shaw|SO Hetmyer=Shimron Hetmyer
DPMD Jayawardene=Mahela Jayawardene|SR Tendulkar=Sachin Tendulkar|RD Chahar=Rahul Chahar|KS Williamson=Kane Williamson|SK Trivedi=Siddharth Trivedi|AB Dinda=Ashok Dinda
KK Nair=Karun Nair|S Dube=Shivam Dube|EJG Morgan=Eoin Morgan|R Parag=Riyan Parag|D Padikkal=Devdutt Padikkal|SS Tiwary=Saurabh Tiwary|L Balaji=Lakshmipathy Balaji
PJ Cummins=Pat Cummins|S Nadeem=Shahbaz Nadeem|KK Ahmed=Khaleel Ahmed|M Morkel=Morne Morkel|RD Gaikwad=Ruturaj Gaikwad|SE Marsh=Shaun Marsh|V Shankar=Vijay Shankar
MM Ali=Moeen Ali|KC Sangakkara=Kumar Sangakkara|S Badrinath=Subramaniam Badrinath|M Muralitharan=Muttiah Muralitharan|M Prasidh Krishna=Prasidh Krishna|YBK Jaiswal=Yashasvi Jaiswal
SM Curran=Sam Curran|BJ Hodge=Brad Hodge|MM Patel=Munaf Patel|MC Henriques=Moises Henriques|DJ Hussey=David Hussey|JP Faulkner=James Faulkner|MEK Hussey=Michael Hussey
SB Jakati=Shadab Jakati|SC Ganguly=Sourav Ganguly|Y Venugopal Rao=Venugopal Rao|MJ McClenaghan=Mitchell McClenaghan|VR Iyer=Venkatesh Iyer|AK Markram=Aiden Markram
SK Warne=Shane Warne|M Kartik=Murali Kartik|MR Marsh=Mitchell Marsh|S Kaul=Siddarth Kaul|LRPL Taylor=Ross Taylor|MG Johnson=Mitchell Johnson|TG Southee=Tim Southee
JC Archer=Jofra Archer|JM Bairstow=Jonny Bairstow|P Simran Singh=Prabhsimran Singh|AM Nayar=Abhishek Nayar|M Vohra=Manan Vohra|MA Starc=Mitchell Starc|S Gopal=Shreyas Gopal
RK Singh=Rinku Singh|TM Dilshan=Tillakaratne Dilshan|VR Aaron=Varun Aaron|DT Christian=Dan Christian|LH Ferguson=Lockie Ferguson|M Shahrukh Khan=Shahrukh Khan
LS Livingstone=Liam Livingstone|A Nortje=Anrich Nortje|A Badoni=Ayush Badoni|JM Sharma=Jitesh Sharma|AD Mathews=Angelo Mathews|P Negi=Pawan Negi|JO Holder=Jason Holder
TU Deshpande=Tushar Deshpande|CL White=Cameron White|BA Stokes=Ben Stokes|H Klaasen=Heinrich Klaasen|MS Gony=Manpreet Gony|M Ashwin=Murugan Ashwin|TH David=Tim David
LR Shukla=Laxmi Ratan Shukla|AB Agarkar=Ajit Agarkar|PJ Sangwan=Pradeep Sangwan|A Kumble=Anil Kumble|CA Lynn=Chris Lynn|MS Bisla=Manvinder Bisla|JR Hazlewood=Josh Hazlewood
B Sai Sudharsan=Sai Sudharsan|B Lee=Brett Lee|M Manhas=Mithun Manhas|S Aravind=Sreenath Aravind|NM Coulter-Nile=Nathan Coulter-Nile|RM Patidar=Rajat Patidar|M Theekshana=Maheesh Theekshana
""".strip().replace("\n", "|").split("|"))


def main():
    d = pd.read_csv(ROOT / "stumpd-backend/ipl_data.csv", low_memory=False)
    unknown = set(d.batting_team) - set(CODES)
    assert not unknown, f"teams without a code: {unknown}"
    d["bat"], d["bowl"], d["won"] = d.batting_team.map(CODES), d.bowling_team.map(CODES), d.match_won_by.map(CODES)
    d["w"] = d.bowler_wicket == 1
    main_innings = d[d.innings <= 2]

    seen = pd.concat([d[["match_id", "year", "stage", "won", who, side]].set_axis(["match_id", "year", "stage", "won", "p", "team"], axis=1)
                      for who, side in (("batter", "bat"), ("non_striker", "bat"), ("bowler", "bowl"))]).drop_duplicates()
    innings = main_innings.groupby(["match_id", "batter"]).agg(r=("runs_batter", "sum"), team=("bat", "first")).reset_index()
    spells = main_innings.groupby(["match_id", "bowler"]).agg(w=("w", "sum"), team=("bowl", "first")).reset_index()
    sixes = main_innings[(main_innings.runs_batter == 6) & ~main_innings.runs_not_boundary.astype(bool)].batter.value_counts()
    stumped = main_innings[main_innings.wicket_kind == "stumped"].fielders.dropna().str.strip("()',\" ").value_counts()
    potm = d.drop_duplicates("match_id").player_of_match.value_counts()
    pools = json.loads((ROOT / "ml-pipeline/outputs/results/unbeaten_pools.json").read_text(encoding="utf-8"))
    overseas = {p["name"] for s in pools["seasons"] for p in s["players"] if p.get("isOverseas")}

    batted, bowled = dict(list(innings.groupby("batter"))), dict(list(spells.groupby("bowler")))
    players = []
    for name, rows in seen.groupby("p"):
        bat, bowl = batted.get(name, innings.iloc[:0]), bowled.get(name, spells.iloc[:0])
        won_final = rows[(rows.stage == "Final") & (rows.team == rows.won)]
        players.append({
            "n": name, "f": FULL.get(name, name), "m": int(rows.match_id.nunique()), "first": int(rows.year.min()), "last": int(rows.year.max()),
            "os": name in overseas, "ts": sorted({f"{t}{y}" for t, y in zip(rows.team, rows.year)}),
            "hs": int(bat.r.max()) if len(bat) else 0, "six": int(sixes.get(name, 0)), "wkt": int(bowl.w.sum()), "best": int(bowl.w.max()) if len(bowl) else 0,
            "st": int(stumped.get(name, 0)), "potm": int(potm.get(name, 0)), "cup": int(won_final.year.nunique()),
            "fifty": sorted(set(bat[bat.r >= 50].team)), "four_w": sorted(set(bowl[bowl.w >= 4].team)),
        })
    missing = set(FULL) - {p["n"] for p in players}
    assert not missing, f"names not in the data: {missing}"
    finals = d[d.stage == "Final"].drop_duplicates("match_id")
    out = ROOT / "ml-pipeline/data/processed/longshot_ipl.json"
    out.write_text(json.dumps({"to": int(d.year.max()), "champions": {str(int(y)): t for y, t in zip(finals.year, finals.won)}, "players": players}, ensure_ascii=False), encoding="utf-8")
    print(len(players), "IPL players up to", int(d.year.max()))


if __name__ == "__main__":
    main()
