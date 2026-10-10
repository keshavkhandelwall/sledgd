"""
Review sentiment for the Sledgd match pages.

Two analyzers over the same VADER engine (Hutto & Gilbert, 2014):
  - "vader":   the stock lexicon (the baseline)
  - "cricket": stock lexicon + src/nlp/cricket_lexicon.py (domain-adapted)

A comment is positive when VADER's compound score is >= +0.05, negative when
it is <= -0.05, and neutral in between (the thresholds VADER recommends).
The backend scores every review comment with the cricket analyzer
(ml_worker.py) and aggregates them into a match's "community mood".
"""
import os
import sys
from functools import lru_cache

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from src.nlp.cricket_lexicon import CRICKET_LEXICON

POS_THRESHOLD = 0.05
NEG_THRESHOLD = -0.05
LABELS = ["negative", "neutral", "positive"]


@lru_cache(maxsize=None)
def get_analyzer(kind: str = "cricket") -> SentimentIntensityAnalyzer:
    analyzer = SentimentIntensityAnalyzer()
    if kind == "cricket":
        analyzer.lexicon.update(CRICKET_LEXICON)
    elif kind != "vader":
        raise ValueError(f"unknown analyzer {kind!r}")
    return analyzer


def label_for(compound: float) -> str:
    if compound >= POS_THRESHOLD:
        return "positive"
    if compound <= NEG_THRESHOLD:
        return "negative"
    return "neutral"


def score(text: str, kind: str = "cricket") -> dict:
    s = get_analyzer(kind).polarity_scores(text or "")
    return {
        "label": label_for(s["compound"]),
        "compound": round(s["compound"], 4),
        "pos": round(s["pos"], 4), "neu": round(s["neu"], 4), "neg": round(s["neg"], 4),
    }
