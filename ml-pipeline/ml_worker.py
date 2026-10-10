"""
Live model scoring for the Sledgd backend.

The backend (stumpd-backend/services/mlWorker.js) starts this once and keeps it
running. It reads one JSON request per line on stdin and writes one JSON
response per line on stdout. Each request names a task:

  "unbeaten"   score a drafted 14-0 Unbeaten 12 against the IPL 2027 franchises
    request:  {"id": 1, "task": "unbeaten", "picks": [{name, runs, battingAvg,
               strikeRate, wickets, bowlingAvg, economy, battingPosition, slot}, ...12]}
    response: {"id": 1, "xi": {...strength features}, "opponents": [...],
               "probs": [{"home": p, "away": p}, ...], "sensitivity": {...}}

  "sentiment"  classify review comments (cricket-adapted VADER, src/nlp)
    request:  {"id": 2, "task": "sentiment", "texts": ["What a knock!", ...]}
    response: {"id": 2, "results": [{label, compound, pos, neu, neg}, ...]}

Models load on first use, so one task still works if the other's model is
missing. Anything else the pipeline prints goes to stderr so stdout stays clean.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_out = sys.stdout
sys.stdout = sys.stderr     # model loading prints progress; keep it off the protocol stream

import warnings
warnings.filterwarnings("ignore")

_unbeaten = None


def handle_unbeaten(req):
    global _unbeaten
    from src.prediction.unbeaten_model import (
        STRENGTH_KEYS, bumped, fixture_probs, league_2027, xi_strength,
    )
    if _unbeaten is None:
        from src.models.squad_model import load_squad_model
        _unbeaten = (load_squad_model(), league_2027())
    model, league = _unbeaten

    s = xi_strength(req["picks"])
    xi = {k: s[k] for k in STRENGTH_KEYS}
    variants = [xi] + [bumped(xi, k) for k in STRENGTH_KEYS]
    probs = fixture_probs(model, variants, league)
    return {
        "xi": {**xi, "raw": s["raw"], "lineup": s["lineup"], "bowlers": s["bowlers"]},
        "opponents": [{k: o[k] for k in ("team", "teamName", "homeVenue", *STRENGTH_KEYS)} for o in league],
        "probs": probs[0],
        # P(win) per opponent if each strength feature were 0.05 higher: what to upgrade next
        "sensitivity": {k: probs[i + 1] for i, k in enumerate(STRENGTH_KEYS)},
        "model": "squad_model",
    }


def handle_sentiment(req):
    from src.nlp.sentiment import score
    return {"results": [score(t) for t in req.get("texts", [])], "model": "vader+cricket_lexicon"}


TASKS = {"unbeaten": handle_unbeaten, "sentiment": handle_sentiment}


def main():
    _out.write(json.dumps({"ready": True}) + "\n")
    _out.flush()
    for line in sys.stdin:
        if not line.strip():
            continue
        req = None
        try:
            req = json.loads(line)
            res = {"id": req.get("id"), **TASKS[req.get("task", "unbeaten")](req)}
        except Exception as err:   # report per request, keep serving
            res = {"id": req.get("id") if isinstance(req, dict) else None, "error": f"{type(err).__name__}: {err}"}
        _out.write(json.dumps(res) + "\n")
        _out.flush()


if __name__ == "__main__":
    main()
