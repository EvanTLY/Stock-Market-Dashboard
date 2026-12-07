"""Prediction and Risk API endpoints."""

from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional

from app.db.database import get_db
from app.db.models import Stock, Prediction, RiskScore
from app.ml.train import load_model, load_training_data, predict_latest
from app.ml.risk import calculate_risk_for_symbol, save_risk_scores

router = APIRouter(prefix="/api", tags=["predictions", "risk"])


@router.get("/predictions/{symbol}")
def get_prediction(symbol: str, db: Session = Depends(get_db)):
    """Get latest ML prediction for a symbol."""
    symbol = symbol.upper()
    
    # Check stock exists
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {symbol} not found")
    
    # Get latest prediction from database
    latest_pred = db.query(Prediction).filter(
        Prediction.symbol == symbol
    ).order_by(desc(Prediction.prediction_date)).first()
    
    if latest_pred:
        return {
            "symbol": symbol,
            "predicted_return": latest_pred.predicted_return,
            "signal": latest_pred.signal,
            "confidence": latest_pred.confidence,
            "model_version": latest_pred.model_version,
            "prediction_date": latest_pred.prediction_date.isoformat(),
            "source": "database"
        }
    
    # Fallback: generate on-the-fly if model exists
    model_data = load_model(symbol)
    if not model_data:
        raise HTTPException(status_code=404, detail=f"No trained model for {symbol}")
    
    df = load_training_data(symbol)
    if df.empty:
        raise HTTPException(status_code=404, detail=f"Insufficient data for {symbol}")
    
    pred = predict_latest(symbol, df, model_data)
    pred["source"] = "generated"
    return pred


@router.get("/predictions")
def list_predictions(db: Session = Depends(get_db)):
    """Get latest predictions for all symbols."""
    # Get latest prediction per symbol
    subq = db.query(
        Prediction.symbol,
        Prediction.prediction_date,
        Prediction.predicted_return,
        Prediction.signal,
        Prediction.confidence,
        Prediction.model_version
    ).distinct(Prediction.symbol).order_by(
        Prediction.symbol, desc(Prediction.prediction_date)
    ).subquery()
    
    results = db.query(subq).all()
    
    return [{
        "symbol": r.symbol,
        "predicted_return": r.predicted_return,
        "signal": r.signal,
        "confidence": r.confidence,
        "model_version": r.model_version,
        "prediction_date": r.prediction_date.isoformat()
    } for r in results]


@router.post("/predictions/refresh")
def refresh_predictions(db: Session = Depends(get_db)):
    """Trigger fresh predictions for all symbols."""
    from app.ml.train import generate_all_predictions
    predictions = generate_all_predictions()
    return {"message": f"Generated {len(predictions)} predictions", "predictions": predictions}


@router.get("/risk/{symbol}")
def get_risk(symbol: str, db: Session = Depends(get_db)):
    """Get risk metrics for a symbol."""
    symbol = symbol.upper()
    
    # Check stock exists
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {symbol} not found")
    
    # Get from database
    risk = db.query(RiskScore).filter(RiskScore.symbol == symbol).first()
    
    if risk:
        return {
            "symbol": symbol,
            "volatility": risk.volatility,
            "var_95": risk.var_95,
            "sharpe_ratio": risk.sharpe_ratio,
            "max_drawdown": risk.max_drawdown,
            "beta": risk.beta,
            "risk_score": risk.risk_score,
            "risk_level": _get_risk_level(risk.risk_score),
            "source": "database"
        }
    
    # Fallback: calculate on-the-fly
    risk_data = calculate_risk_for_symbol(symbol)
    if 'error' in risk_data:
        raise HTTPException(status_code=404, detail=risk_data['error'])
    
    risk_data["risk_level"] = _get_risk_level(risk_data['risk_score'])
    risk_data["source"] = "calculated"
    return risk_data


@router.get("/risk")
def list_risk(db: Session = Depends(get_db)):
    """Get risk scores for all symbols."""
    risks = db.query(RiskScore).all()
    
    return [{
        "symbol": r.symbol,
        "volatility": r.volatility,
        "var_95": r.var_95,
        "sharpe_ratio": r.sharpe_ratio,
        "max_drawdown": r.max_drawdown,
        "beta": r.beta,
        "risk_score": r.risk_score,
        "risk_level": _get_risk_level(r.risk_score)
    } for r in risks]


@router.post("/risk/refresh")
def refresh_risk(db: Session = Depends(get_db)):
    """Trigger fresh risk calculation for all symbols."""
    from app.ml.risk import calculate_all_risk_scores
    risk_data = calculate_all_risk_scores()
    save_risk_scores(risk_data)
    return {"message": f"Calculated risk for {len(risk_data)} symbols", "risk": risk_data}


def _get_risk_level(score: float) -> str:
    if score < 25:
        return "LOW"
    elif score < 50:
        return "MODERATE"
    elif score < 75:
        return "HIGH"
    else:
        return "VERY HIGH"