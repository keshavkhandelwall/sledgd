"""
Evaluate the review sentiment analyzers on hand-labelled cricket comments.

data/sentiment/cricket_comments_labelled.csv holds short fan comments written
for this project, each labelled positive / neutral / negative, in English and
Hinglish. The "dev" split was used while building the cricket lexicon; the
"test" split was held out, so its scores are the ones to report.

Compares the stock VADER lexicon (baseline) with the cricket-adapted lexicon.

Run:  python main.py --mode sentiment
Out:  outputs/results/sentiment_results.json
"""
import json
import os
import sys
from datetime import datetime, timezone

import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import DATA_DIR, RESULTS_DIR
from src.nlp.sentiment import LABELS, score

LABELLED_CSV = os.path.join(DATA_DIR, "sentiment", "cricket_comments_labelled.csv")
OUTPUT_JSON = os.path.join(RESULTS_DIR, "sentiment_results.json")
ANALYZERS = {"vader": "Stock VADER (baseline)", "cricket": "VADER + cricket lexicon"}


def _metrics(y_true, y_pred) -> dict:
    report = classification_report(y_true, y_pred, labels=LABELS, output_dict=True, zero_division=0)
    return {
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "macro_f1": round(f1_score(y_true, y_pred, labels=LABELS, average="macro", zero_division=0), 4),
        "per_class_f1": {l: round(report[l]["f1-score"], 4) for l in LABELS},
        "confusion_matrix": {"labels": LABELS, "rows_true_cols_pred":
                             confusion_matrix(y_true, y_pred, labels=LABELS).tolist()},
    }


def evaluate() -> dict:
    df = pd.read_csv(LABELLED_CSV)
    results = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "dataset": {"file": "data/sentiment/cricket_comments_labelled.csv",
                    "sizes": df["split"].value_counts().to_dict(),
                    "labels": df.groupby("split")["label"].value_counts().unstack().to_dict("index")},
        "analyzers": {},
    }
    for kind, name in ANALYZERS.items():
        df[f"pred_{kind}"] = df["text"].map(lambda t: score(t, kind)["label"])
        results["analyzers"][kind] = {
            "name": name,
            **{split: _metrics(g["label"], g[f"pred_{kind}"]) for split, g in df.groupby("split")},
        }
    # Test comments the cricket analyzer still gets wrong, for error analysis
    wrong = df[(df["split"] == "test") & (df["label"] != df["pred_cricket"])]
    results["test_errors_cricket"] = [
        {"text": r.text, "label": r.label, "predicted": r.pred_cricket} for r in wrong.itertuples()
    ]
    return results


def run_sentiment_evaluation() -> dict:
    results = evaluate()
    os.makedirs(RESULTS_DIR, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"\n{'Analyzer':<28} {'Split':<6} {'Accuracy':>9} {'Macro F1':>9}")
    for kind, r in results["analyzers"].items():
        for split in ("dev", "test"):
            print(f"{r['name']:<28} {split:<6} {r[split]['accuracy']:>9.3f} {r[split]['macro_f1']:>9.3f}")
    print(f"\nSaved -> {OUTPUT_JSON}")
    return results


if __name__ == "__main__":
    run_sentiment_evaluation()
