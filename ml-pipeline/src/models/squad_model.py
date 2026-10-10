"""
Squad model: who wins, given only the two squads, the venue and the toss.

The main stacking ensemble also uses team history (win rates, form, head to
head, venue record, titles). A drafted "14-0 Unbeaten" side has no history,
and a fantasy 12 is often stronger than any real IPL team, which is outside
the range the tree models were trained on, so they go flat there. This model
is a logistic regression on the squad-strength gaps (batting average and
strike rate, bowling economy and strike rate) plus home advantage, venue and
toss. It is trained on the same matches and split as the ensemble, and its
predictions rise smoothly with every squad feature, so a better squad or a
better batting order always shows up.
"""
import json
import os
import sys

import joblib
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from config import CV_FOLDS, FEATURES_CSV, MODELS_DIR, RANDOM_STATE, RESULTS_DIR, TEST_SIZE
from src.models.base_model import TARGET_COL

SQUAD_FEATURES = [
    "toss_won_by_team1", "toss_decision_bat",
    "t1_is_home", "t2_is_home",
    "venue_avg_score", "venue_toss_impact", "venue_size",
    "batting_str_diff", "batting_sr_diff", "bowling_str_diff", "bowling_sr_diff",
]
MODEL_PATH = os.path.join(MODELS_DIR, "squad_model.pkl")
RESULTS_PATH = os.path.join(RESULTS_DIR, "squad_model_results.json")


def build():
    return make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000))


def train_squad_model(df: pd.DataFrame = None) -> dict:
    df = pd.read_csv(FEATURES_CSV) if df is None else df
    df_train, df_test = train_test_split(
        df, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=df[TARGET_COL]
    )
    model = build()
    cv = cross_val_score(model, df_train[SQUAD_FEATURES], df_train[TARGET_COL], cv=CV_FOLDS)
    model.fit(df_train[SQUAD_FEATURES], df_train[TARGET_COL])
    p = model.predict_proba(df_test[SQUAD_FEATURES])[:, 1]
    results = {
        "features": SQUAD_FEATURES,
        "cv_accuracy": round(float(cv.mean()), 4),
        "cv_std": round(float(cv.std()), 4),
        "test_accuracy": round(float(accuracy_score(df_test[TARGET_COL], p > 0.5)), 4),
        "test_roc_auc": round(float(roc_auc_score(df_test[TARGET_COL], p)), 4),
        "coefficients": dict(zip(SQUAD_FEATURES, (round(float(c), 4) for c in model[-1].coef_[0]))),
    }
    os.makedirs(MODELS_DIR, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    with open(RESULTS_PATH, "w") as f:
        json.dump(results, f, indent=2)
    print(f"Squad model: test accuracy {results['test_accuracy']:.4f}, AUC {results['test_roc_auc']:.4f} -> {MODEL_PATH}")
    return results


def load_squad_model():
    return joblib.load(MODEL_PATH)


if __name__ == "__main__":
    train_squad_model()
