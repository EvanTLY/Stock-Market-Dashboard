"""ML Worker entrypoint - runs training or prediction."""

import sys
import os

# Add the app directory to Python path
sys.path.insert(0, '/app')

from app.ml.train import train_all_symbols, generate_all_predictions
from app.ml.risk import calculate_all_risk_scores, save_risk_scores


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "train"
    
    if mode == "predict":
        print('[ml-worker] Generating predictions...')
        generate_all_predictions()
        print('[ml-worker] Calculating risk scores...')
        risk_data = calculate_all_risk_scores()
        save_risk_scores(risk_data)
    else:
        print('[ml-worker] Training models...')
        train_all_symbols()
        print('[ml-worker] Generating predictions...')
        generate_all_predictions()
        print('[ml-worker] Calculating risk scores...')
        risk_data = calculate_all_risk_scores()
        save_risk_scores(risk_data)


if __name__ == "__main__":
    main()