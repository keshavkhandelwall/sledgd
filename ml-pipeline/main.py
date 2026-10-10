"""
IPL 2027 Winner Prediction - Main Entry Point

Uses REAL IPL ball-by-ball data: IPL.csv (2008-2025, 1169 matches)
merged with the IPL 2026 season dataset in data/ipl2026/.

Usage:
  python main.py --mode setup      # Merge 2026 data, extract matches and engineer features
  python main.py --mode train      # Train all models
  python main.py --mode predict    # Predict 2027 winner
  python main.py --mode all        # Run full pipeline end-to-end
  python main.py --mode visualize  # Generate charts (needs predict to run first)
  python main.py --mode unbeaten   # "14-0 Unbeaten" draft player pools
  python main.py --mode sentiment  # Evaluate review sentiment (stock vs cricket VADER)
"""
import argparse
import logging
import os
import sys
import time

from config import LOG_FILE, LOG_LEVEL

# Logging setup
logging.basicConfig(
    level=getattr(logging, LOG_LEVEL, logging.INFO),
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler(LOG_FILE, mode="a"),
    ],
)
logger = logging.getLogger(__name__)


def mode_setup():
    logger.info("=== SETUP: Extracting real IPL data (2008-2026) and building features ===")
    t0 = time.time()

    logger.info("Step 0/5: Merging IPL 2026 season into historical ball-by-ball data...")
    from src.data.merge_2026 import build_combined_ball_by_ball
    build_combined_ball_by_ball()

    from src.data.create_dataset import (
        save_teams_json, build_all_matches, save_matches_csv, save_player_stats_csv,
    )
    from src.data.db_setup     import setup_database
    from src.data.ingest       import run_ingestion
    from src.data.preprocess   import run_preprocessing
    from src.features.engineer import run_feature_engineering

    logger.info("Step 1/5: Extracting match data (2008-2026)...")
    save_teams_json()
    matches, player_stats = build_all_matches(return_format="dataframes")
    save_matches_csv(matches)
    save_player_stats_csv(player_stats)

    logger.info("Step 2/5: Creating SQLite database schema...")
    setup_database()

    logger.info("Step 3/5: Ingesting data into SQLite...")
    run_ingestion()

    logger.info("Step 4/5: Preprocessing matches...")
    run_preprocessing()

    logger.info("Step 5/5: Engineering features...")
    run_feature_engineering()

    logger.info(f"Setup complete in {time.time()-t0:.1f}s")


def mode_train():
    logger.info("=== TRAIN: Training all models ===")
    t0 = time.time()

    from src.models.trainer import run_training
    results = run_training()

    logger.info(f"Training complete in {time.time()-t0:.1f}s")
    return results


def mode_predict():
    logger.info("=== PREDICT: IPL 2027 Winner Prediction ===")
    t0 = time.time()

    from src.prediction.predict_2027 import (
        predict_2027_winner, print_predictions, save_predictions,
    )
    result = predict_2027_winner()
    print_predictions(result)
    save_predictions(result)

    logger.info(f"Prediction complete in {time.time()-t0:.1f}s")
    return result["rankings"]


def mode_visualize():
    logger.info("=== VISUALIZE: Generating charts ===")
    from src.prediction.visualize import generate_all_charts
    generate_all_charts()


def mode_unbeaten():
    logger.info("=== UNBEATEN: draft player pools for the 14-0 Unbeaten mode ===")
    t0 = time.time()

    from src.prediction.unbeaten_pools import run_unbeaten_pools
    run_unbeaten_pools()

    logger.info(f"Unbeaten pools complete in {time.time()-t0:.1f}s")


def mode_sentiment():
    logger.info("=== SENTIMENT: evaluating review sentiment analyzers ===")
    from src.nlp.evaluate import run_sentiment_evaluation
    run_sentiment_evaluation()


def mode_all():
    mode_setup()
    mode_train()
    rankings = mode_predict()
    mode_unbeaten()
    mode_sentiment()
    try:
        mode_visualize()
    except Exception as e:
        logger.warning(f"Visualization failed (non-critical): {e}")
    return rankings


def parse_args():
    parser = argparse.ArgumentParser(
        description="IPL 2027 Winner Prediction (Real Data, 2008-2026)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument(
        "--mode",
        choices=["setup", "train", "predict", "unbeaten", "sentiment", "visualize", "all"],
        default="all",
        help="Pipeline mode to run (default: all)",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    logger.info(f"Starting IPL 2027 prediction pipeline | mode={args.mode}")

    if args.mode == "setup":
        mode_setup()
    elif args.mode == "train":
        mode_train()
    elif args.mode == "predict":
        mode_predict()
    elif args.mode == "unbeaten":
        mode_unbeaten()
    elif args.mode == "sentiment":
        mode_sentiment()
    elif args.mode == "visualize":
        mode_visualize()
    elif args.mode == "all":
        mode_all()
