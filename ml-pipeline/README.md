# IPL 2027 Winner Prediction

A machine learning pipeline that predicts the IPL 2027 season from real IPL ball-by-ball data,
2008-2026. It is the offline model behind the Stumpd/Sledgd AI features.

- **Training data:** `IPL.csv` (2008-2025, 1,169 matches) plus the IPL 2026 season in `data/ipl2026/`
  (38 completed matches, merged by `src/data/merge_2026.py`)
- **Model:** five base models (RF, XGBoost, LightGBM, MLP, ExtraTrees) feeding a stacking ensemble
  with a logistic-regression meta-learner fitted on out-of-fold predictions
- **Prediction:** a 90-matchup home/away win-probability matrix, then 20,000 Monte Carlo
  simulations of the 2027 season, blended with current-strength priors taken from the data
- **Explainability:** LightGBM TreeExplainer SHAP values, both global and per matchup

## IPL 2027 prediction

| Rank | Team | Title probability | Model-only (Monte Carlo) | Playoffs |
|------|------|-------------------|--------------------------|----------|
| 1 | Punjab Kings | 18.09% | 28.20% | 72.53% |
| 2 | Royal Challengers Bengaluru | 16.12% | 21.00% | 63.07% |
| 3 | Sunrisers Hyderabad | 11.22% | 11.88% | 48.88% |
| 4 | Rajasthan Royals | 10.02% | 8.57% | 37.48% |
| 5 | Gujarat Titans | 9.87% | 9.29% | 39.63% |
| 6 | Kolkata Knight Riders | 7.99% | 6.35% | 36.15% |
| 7 | Chennai Super Kings | 7.59% | 5.93% | 35.09% |
| 8 | Delhi Capitals | 6.67% | 3.64% | 26.89% |
| 9 | Mumbai Indians | 6.54% | 3.23% | 22.22% |
| 10 | Lucknow Super Giants | 5.89% | 1.91% | 18.05% |

**Predicted winner: Punjab Kings**

Blend weights: model 35%, squad strength (2026 player stats) 30%,
recent form (2026 table + last 3 seasons) 30%, playoff rate 5%.
Source: `outputs/results/prediction_2027.json`

> The 2026 dataset covers the season up to 27 April 2026 (38 completed league matches). No playoffs
> are included, so 2026 counts toward form and strength but not titles or playoff appearances.
> 2027 retentions and auction results are not modelled.

## Model performance

| Model | CV accuracy | Test accuracy | Test AUC |
|-------|-------------|---------------|----------|
| Random Forest | 0.6213 | 0.6474 | 0.7187 |
| XGBoost | 0.6266 | 0.6474 | 0.7163 |
| LightGBM | 0.6255 | 0.6560 | 0.7268 |
| Neural Network | 0.5887 | 0.5897 | 0.6359 |
| ExtraTrees | 0.6239 | 0.6453 | 0.7211 |
| Ensemble (OOF stacking) | - | 0.6389 | 0.7183 |

Source: `outputs/results/model_results.json`

## Run the pipeline

```bash
python -m venv .venv && .venv/Scripts/activate      # Windows
pip install -r requirements.txt
python main.py --mode all        # setup -> train -> predict -> visualize
```

`IPL.csv` is stored with Git LFS upstream. If it is missing, copy `../stumpd-backend/ipl_data.csv`
to `IPL.csv`. The two files are identical apart from line endings.

## Outputs loaded into MongoDB (`ml_predictions`)

| File | Contents |
|------|----------|
| `prediction_2027.json` | Title ranking, Monte Carlo playoff and final probabilities, priors |
| `ipl_2027_matchup_probabilities.json` | 90 ordered matchups: P(win) at home and neutral, plus top-5 SHAP drivers |
| `shap_global_importance.json` | Mean absolute SHAP value for each feature |
| `model_results.json` | CV accuracy, test accuracy and AUC for each model |

Load them with:

```bash
cd ../stumpd-backend
node load_ml_predictions.js --dry-run   # validate only
node load_ml_predictions.js             # upsert into MongoDB
```

The schema is in `stumpd-backend/models/MlPrediction.js`.

## Tests

```bash
python -m pytest tests -v
```

## License

MIT
