"""
Live model scoring for the "14-0 Unbeaten" mode.

The backend (stumpd-backend/services/unbeaten.js) starts this once and keeps it
running. It reads one JSON request per line on stdin and writes one JSON
response per line on stdout:

  request:  {"id": 1, "picks": [{name, runs, battingAvg, strikeRate, wickets,
             bowlingAvg, economy, battingPosition, slot}, ...12]}
  response: {"id": 1, "xi": {...strength features}, "opponents": [...],
             "probs": [{"home": p, "away": p}, ...], "sensitivity": {...}}

Anything else the pipeline prints goes to stderr so stdout stays clean.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_out = sys.stdout
sys.stdout = sys.stderr     # model loading prints progress; keep it off the protocol stream

import warnings
warnings.filterwarnings("ignore")

from src.models.squad_model import load_squad_model
from src.prediction.unbeaten_model import (
    STRENGTH_KEYS, bumped, fixture_probs, league_2027, xi_strength,
)


def handle(model, model_name, league, req):
    s = xi_strength(req["picks"])
    xi = {k: s[k] for k in STRENGTH_KEYS}
    variants = [xi] + [bumped(xi, k) for k in STRENGTH_KEYS]
    probs = fixture_probs(model, variants, league)
    return {
        "id": req.get("id"),
        "xi": {**xi, "raw": s["raw"], "lineup": s["lineup"], "bowlers": s["bowlers"]},
        "opponents": [{k: o[k] for k in ("team", "teamName", "homeVenue", *STRENGTH_KEYS)} for o in league],
        "probs": probs[0],
        # P(win) per opponent if each strength feature were 0.05 higher: what to upgrade next
        "sensitivity": {k: probs[i + 1] for i, k in enumerate(STRENGTH_KEYS)},
        "model": model_name,
    }


def main():
    model, model_name = load_squad_model(), "squad_model"
    league = league_2027()
    _out.write(json.dumps({"ready": True, "model": model_name}) + "\n")
    _out.flush()
    for line in sys.stdin:
        if not line.strip():
            continue
        req = None
        try:
            req = json.loads(line)
            res = handle(model, model_name, league, req)
        except Exception as err:   # report per request, keep serving
            res = {"id": req.get("id") if isinstance(req, dict) else None, "error": str(err)}
        _out.write(json.dumps(res) + "\n")
        _out.flush()


if __name__ == "__main__":
    main()
