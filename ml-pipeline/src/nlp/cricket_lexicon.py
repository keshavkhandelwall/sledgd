"""
Cricket-domain additions to the VADER sentiment lexicon.

VADER was built for general social media text, so it misses or misreads a lot
of cricket talk: "what a knock" scores neutral, "howler" is unknown, and the
fire emoji (which VADER reads as the word "fire") counts as negative, though
fans use it as praise. These entries extend or override VADER's word valences
(-4 = most negative, +4 = most positive), the same scale VADER uses.

Hinglish entries are included because many Sledgd users write in it.

VADER scores single words, so phrases are covered by their key word
("golden duck" via "duck", "on fire" via "fire").
"""

CRICKET_LEXICON = {
    # ── Praise for batting / bowling / fielding ──
    "knock": 1.8, "knocks": 1.8, "innings": 0.6,
    "masterclass": 3.0, "classy": 2.2, "clinical": 2.0, "dominant": 2.0, "dominated": 1.8,
    "ton": 1.8, "century": 1.8, "hundred": 1.5, "fifty": 1.2, "half-century": 1.4,
    "six": 0.9, "sixes": 1.2, "maximum": 1.0, "boundary": 0.6, "boundaries": 0.8,
    "yorker": 1.2, "yorkers": 1.2, "jaffa": 2.2, "peach": 2.0, "unplayable": 2.0,
    "hattrick": 2.5, "hat-trick": 2.5, "fifer": 2.4, "five-for": 2.4,
    "screamer": 2.5, "blinder": 2.5, "stunner": 2.5, "worldie": 2.6,
    "cameo": 1.4, "carnage": 1.8, "blitz": 1.8, "onslaught": 1.4, "smashed": 1.2,
    "thriller": 2.4, "nailbiter": 1.8, "nail-biter": 1.8, "cracker": 2.2, "classic": 2.0,
    "goat": 2.5, "beast": 1.8, "legend": 2.6, "legendary": 2.8, "clutch": 2.2,
    "superstar": 2.6, "hero": 2.2, "heroes": 2.2, "mvp": 2.2, "king": 1.8, "boss": 1.4,
    "fire": 1.6, "lit": 1.8, "goated": 2.6, "insane": 1.6, "unreal": 1.6, "sensational": 2.8,
    "vintage": 2.0, "finisher": 1.6, "chase": 0.4, "comeback": 2.0, "redemption": 1.6,

    # ── Criticism ──
    "howler": -2.4, "howlers": -2.4, "robbery": -2.6, "robbed": -2.6, "rigged": -2.8,
    "choke": -2.6, "choked": -2.6, "chokers": -2.8, "choking": -2.6,
    "collapse": -2.4, "collapsed": -2.4, "capitulation": -2.6, "capitulated": -2.6,
    "duck": -1.8, "ducks": -1.8, "dropped": -1.6, "drop": -1.0, "butterfingers": -2.2,
    "misfield": -1.6, "misfields": -1.6, "overthrows": -1.2, "wides": -1.0, "no-ball": -1.2,
    "expensive": -1.6, "leaked": -1.8, "leaking": -1.8, "tonked": -1.0, "carted": -1.2,
    "flop": -2.2, "flopped": -2.2, "flops": -2.2, "dud": -2.0, "passenger": -1.4,
    "sloggers": -0.8, "slog": -0.4, "slow": -1.0, "dot": -0.3, "dots": -0.6,
    "boring": -2.0, "snoozefest": -2.4, "one-sided": -1.4, "lopsided": -1.6, "mismatch": -1.4,
    "overrated": -2.2, "selfish": -2.2, "clueless": -2.4, "pathetic": -3.0, "shambles": -2.8,
    "shambolic": -2.8, "trash": -2.6, "garbage": -2.8, "embarrassing": -2.6, "disgrace": -3.0,
    "flat": -0.6, "dead": -1.4, "washout": -1.6, "rain": -0.6,

    # ── Words VADER over-scores in a cricket context ──
    "kill": -0.3, "killed": 0.4, "killer": 0.8, "destroyed": 0.6, "brutal": 0.8,
    "attack": 0.3, "attacking": 0.6, "aggressive": 0.6, "smash": 0.6, "hit": 0.2,
    "crazy": 0.8, "mad": 0.4, "sick": 1.2, "dangerous": 0.8, "deadly": 1.2, "lethal": 1.4,
    "out": -0.3, "wicket": 0.2, "wickets": 0.4, "bowled": 0.0, "caught": -0.2,

    # ── Hinglish ──
    "zabardast": 3.0, "jabardast": 3.0, "shandaar": 2.8, "kamaal": 2.6, "kamal": 2.4,
    "mast": 2.0, "badhiya": 2.4, "badiya": 2.4, "bawaal": 2.4, "dhamaal": 2.4,
    "jhakaas": 2.6, "faadu": 2.4, "bhai": 0.3, "wah": 2.0, "waah": 2.2, "ekdum": 0.6,
    "bekar": -2.4, "bekaar": -2.4, "bakwaas": -2.8, "bakwas": -2.8, "ghatiya": -3.0,
    "faltu": -2.2, "kharab": -2.2, "bura": -2.0, "bekaari": -2.2, "chindi": -2.0,
    "haar": -1.6, "haare": -1.6, "jeet": 2.0, "jeete": 2.0, "jeeta": 2.0,
}
