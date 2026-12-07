"""Model training for stock price direction prediction."""

import os
import joblib
import numpy as np
import pandas as pd
from datetime import datetime
from typing import Dict, Tuple, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

import xgboost as xgb
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, classification_report
from sklearn.calibration import CalibratedClassifierCV

from app.db.database import SessionLocal, engine
from app.db.models import Stock, StockPrice, Prediction
from app.ml.features import compute_features, prepare_training_data, get_latest_features
from app.core.config import settings


MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
os.makedirs(MODEL_DIR, exist_ok=True)

MODEL_VERSION = settings.MODEL_VERSION
PREDICTION_HORIZON = settings.PREDICTION_HORIZON_DAYS


def load_training_data(symbol: str, min_rows: int = 500) -> pd.DataFrame:
    """Load OHLCV data from database and compute features."""
    db = SessionLocal()
    try:
        # Get all price data for symbol
        prices = db.query(StockPrice).filter(
            StockPrice.symbol == symbol
        ).order_by(StockPrice.time.asc()).all()
        
        if len(prices) < min_rows:
            print(f"[train] {symbol}: Only {len(prices)} rows, need {min_rows}")
            return pd.DataFrame()
        
        df = pd.DataFrame([{
            'time': p.time,
            'open': p.open,
            'high': p.high,
            'low': p.low,
            'close': p.close,
            'volume': p.volume
        } for p in prices])
        
        # Compute features
        df = compute_features(df)
        print(f"[train] {symbol}: Loaded {len(df)} rows with features")
        return df
        
    finally:
        db.close()


def train_model(symbol: str, df: pd.DataFrame) -> Dict:
    """
    Train XGBoost model with walk-forward validation.
    
    Returns dict with model, metrics, and feature columns.
    """
    X, y, feature_cols = prepare_training_data(df)
    
    if len(X) < 100:
        raise ValueError(f"Not enough training data: {len(X)} samples")
    
    # Time series split (no shuffle!)
    tscv = TimeSeriesSplit(n_splits=5)
    
    # XGBoost parameters
    params = {
        'objective': 'binary:logistic',
        'eval_metric': 'logloss',
        'max_depth': 4,
        'learning_rate': 0.05,
        'n_estimators': 300,
        'subsample': 0.8,
        'colsample_bytree': 0.8,
        'min_child_weight': 3,
        'gamma': 0.1,
        'reg_alpha': 0.1,
        'reg_lambda': 1.0,
        'random_state': 42,
        'n_jobs': -1,
        'verbosity': 0
    }
    
    # Walk-forward validation
    cv_scores = []
    cv_predictions = []
    cv_true = []
    
    print(f"[train] {symbol}: Starting walk-forward validation...")
    
    for fold, (train_idx, val_idx) in enumerate(tscv.split(X)):
        X_train, X_val = X[train_idx], X[val_idx]
        y_train, y_val = y[train_idx], y[val_idx]
        
        model = xgb.XGBClassifier(**params)
        model.fit(X_train, y_train, eval_set=[(X_val, y_val)], verbose=False)
        
        y_pred_proba = model.predict_proba(X_val)[:, 1]
        y_pred = (y_pred_proba > 0.5).astype(int)
        
        acc = accuracy_score(y_val, y_pred)
        cv_scores.append(acc)
        cv_predictions.extend(y_pred)
        cv_true.extend(y_val)
        
        print(f"[train] {symbol}: Fold {fold+1} accuracy = {acc:.4f}")
    
    # Overall CV metrics
    cv_acc = np.mean(cv_scores)
    cv_precision = precision_score(cv_true, cv_predictions, zero_division=0)
    cv_recall = recall_score(cv_true, cv_predictions, zero_division=0)
    cv_f1 = f1_score(cv_true, cv_predictions, zero_division=0)
    
    print(f"[train] {symbol}: CV Accuracy = {cv_acc:.4f}, Precision = {cv_precision:.4f}, Recall = {cv_recall:.4f}, F1 = {cv_f1:.4f}")
    
    # Train final model on all data
    print(f"[train] {symbol}: Training final model on all data...")
    final_model = xgb.XGBClassifier(**params)
    final_model.fit(X, y, verbose=False)
    
    # Calibrate probabilities (optional but recommended)
    calibrated_model = CalibratedClassifierCV(final_model, method='isotonic', cv=3)
    calibrated_model.fit(X, y)
    
    # Feature importance
    importance = pd.DataFrame({
        'feature': feature_cols,
        'importance': final_model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print(f"[train] {symbol}: Top 10 features:")
    for _, row in importance.head(10).iterrows():
        print(f"  {row['feature']}: {row['importance']:.4f}")
    
    return {
        'model': calibrated_model,
        'raw_model': final_model,
        'feature_cols': feature_cols,
        'cv_accuracy': cv_acc,
        'cv_precision': cv_precision,
        'cv_recall': cv_recall,
        'cv_f1': cv_f1,
        'feature_importance': importance.to_dict('records'),
        'n_samples': len(X),
        'trained_at': datetime.utcnow().isoformat()
    }


def save_model(symbol: str, model_data: Dict) -> str:
    """Save model to disk."""
    model_path = os.path.join(MODEL_DIR, f"{symbol}_model.joblib")
    joblib.dump(model_data, model_path)
    print(f"[train] {symbol}: Model saved to {model_path}")
    return model_path


def load_model(symbol: str) -> Optional[Dict]:
    """Load model from disk."""
    model_path = os.path.join(MODEL_DIR, f"{symbol}_model.joblib")
    if os.path.exists(model_path):
        return joblib.load(model_path)
    return None


def predict_latest(symbol: str, df: pd.DataFrame, model_data: Dict) -> Dict:
    """Generate prediction for latest data point."""
    feature_cols = model_data['feature_cols']
    model = model_data['model']
    
    try:
        X_latest = get_latest_features(df, feature_cols)
        proba = model.predict_proba(X_latest)[0]
        prob_up = proba[1] if len(proba) > 1 else proba[0]
        prob_down = 1 - prob_up
        
        # Signal with thresholds
        if prob_up > 0.6:
            signal = "BUY"
        elif prob_up < 0.4:
            signal = "SELL"
        else:
            signal = "HOLD"
        
        confidence = max(prob_up, prob_down)
        
        return {
            'symbol': symbol,
            'predicted_return': float(prob_up - 0.5) * 2,  # Scale to [-1, 1]
            'prob_up': float(prob_up),
            'prob_down': float(prob_down),
            'signal': signal,
            'confidence': float(confidence),
            'model_version': MODEL_VERSION
        }
    except Exception as e:
        print(f"[predict] {symbol}: Error generating prediction: {e}")
        return {
            'symbol': symbol,
            'predicted_return': 0.0,
            'prob_up': 0.5,
            'prob_down': 0.5,
            'signal': 'HOLD',
            'confidence': 0.5,
            'model_version': MODEL_VERSION,
            'error': str(e)
        }


def train_all_symbols(symbols: list = None) -> Dict[str, Dict]:
    """Train models for all symbols."""
    if symbols is None:
        # Get active symbols from database
        db = SessionLocal()
        try:
            symbols = [s.symbol for s in db.query(Stock).filter(Stock.is_active == True).all()]
        finally:
            db.close()
    
    results = {}
    
    for symbol in symbols:
        print(f"\n{'='*50}")
        print(f"[train] Training {symbol}...")
        print(f"{'='*50}")
        
        try:
            df = load_training_data(symbol)
            if df.empty:
                print(f"[train] {symbol}: Skipping - insufficient data")
                continue
            
            model_data = train_model(symbol, df)
            save_model(symbol, model_data)
            results[symbol] = model_data
            
        except Exception as e:
            print(f"[train] {symbol}: ERROR - {e}")
            results[symbol] = {'error': str(e)}
    
    return results


def generate_all_predictions(symbols: list = None) -> Dict[str, Dict]:
    """Generate predictions for all symbols and save to database."""
    if symbols is None:
        db = SessionLocal()
        try:
            symbols = [s.symbol for s in db.query(Stock).filter(Stock.is_active == True).all()]
        finally:
            db.close()
    
    predictions = {}
    db = SessionLocal()
    
    try:
        for symbol in symbols:
            print(f"[predict] Generating prediction for {symbol}...")
            
            # Load model
            model_data = load_model(symbol)
            if not model_data:
                print(f"[predict] {symbol}: No model found, skipping")
                continue
            
            # Load latest data
            df = load_training_data(symbol)
            if df.empty:
                continue
            
            # Generate prediction
            pred = predict_latest(symbol, df, model_data)
            predictions[symbol] = pred
            
            # Save to database
            try:
                db_pred = Prediction(
                    symbol=symbol,
                    prediction_date=datetime.utcnow(),
                    predicted_return=pred['predicted_return'],
                    signal=pred['signal'],
                    confidence=pred['confidence'],
                    model_version=pred['model_version']
                )
                db.add(db_pred)
            except Exception as e:
                print(f"[predict] {symbol}: DB save error: {e}")
        
        db.commit()
        print(f"[predict] Saved {len(predictions)} predictions to database")
        
    finally:
        db.close()
    
    return predictions


if __name__ == "__main__":
    import sys
    
    if len(sys.argv) > 1 and sys.argv[1] == "predict":
        # Generate predictions only
        generate_all_predictions()
    else:
        # Train all models
        train_all_symbols()