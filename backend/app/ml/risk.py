"""Risk scoring for stocks: VaR, Sharpe, Max Drawdown, Beta, composite risk score."""

import numpy as np
import pandas as pd
from typing import Dict, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.database import SessionLocal
from app.db.models import Stock, StockPrice, RiskScore
from app.core.config import settings


RISK_FREE_RATE = 0.02  # 2% annual risk-free rate (approximate)


def load_price_data(symbol: str, days: int = 252) -> pd.Series:
    """Load close prices for a symbol (last N trading days)."""
    db = SessionLocal()
    try:
        prices = db.query(StockPrice).filter(
            StockPrice.symbol == symbol
        ).order_by(desc(StockPrice.time)).limit(days).all()
        
        if len(prices) < 30:
            return pd.Series(dtype=float)
        
        df = pd.DataFrame([{
            'time': p.time,
            'close': p.close
        } for p in reversed(prices)])  # Reverse to chronological order
        
        df = df.set_index('time')['close']
        return df
        
    finally:
        db.close()


def compute_returns(prices: pd.Series) -> pd.Series:
    """Compute daily log returns."""
    return np.log(prices / prices.shift(1)).dropna()


def compute_volatility(returns: pd.Series, annualize: bool = True) -> float:
    """Annualized volatility (standard deviation of returns)."""
    vol = returns.std()
    if annualize:
        vol *= np.sqrt(252)
    return float(vol)


def compute_var(returns: pd.Series, confidence: float = 0.95) -> float:
    """
    Value at Risk (Historical VaR).
    Returns positive number representing max loss at given confidence.
    """
    if len(returns) == 0:
        return 0.0
    var = -np.percentile(returns, (1 - confidence) * 100)
    return float(var)


def compute_cvar(returns: pd.Series, confidence: float = 0.95) -> float:
    """Conditional VaR (Expected Shortfall) - average loss beyond VaR."""
    var = compute_var(returns, confidence)
    cvar = -returns[returns <= -var].mean()
    return float(cvar) if not np.isnan(cvar) else float(var)


def compute_sharpe(returns: pd.Series, risk_free: float = RISK_FREE_RATE) -> float:
    """Annualized Sharpe ratio."""
    if len(returns) == 0 or returns.std() == 0:
        return 0.0
    
    excess_return = returns.mean() * 252 - risk_free
    vol = returns.std() * np.sqrt(252)
    return float(excess_return / vol)


def compute_sortino(returns: pd.Series, risk_free: float = RISK_FREE_RATE) -> float:
    """Sortino ratio (uses downside deviation)."""
    if len(returns) == 0:
        return 0.0
    
    excess_return = returns.mean() * 252 - risk_free
    downside_returns = returns[returns < 0]
    if len(downside_returns) == 0 or downside_returns.std() == 0:
        return float('inf') if excess_return > 0 else 0.0
    
    downside_vol = downside_returns.std() * np.sqrt(252)
    return float(excess_return / downside_vol)


def compute_max_drawdown(prices: pd.Series) -> float:
    """Maximum drawdown as positive percentage."""
    if len(prices) == 0:
        return 0.0
    
    cumulative = (1 + prices.pct_change()).cumprod()
    running_max = cumulative.expanding().max()
    drawdown = (cumulative - running_max) / running_max
    max_dd = drawdown.min()
    return float(abs(max_dd))


def compute_calmar(returns: pd.Series, max_dd: float) -> float:
    """Calmar ratio = Annualized return / Max Drawdown."""
    if max_dd == 0:
        return float('inf') if returns.mean() > 0 else 0.0
    ann_return = returns.mean() * 252
    return float(ann_return / max_dd)


def compute_beta(stock_returns: pd.Series, market_returns: pd.Series) -> float:
    """Beta relative to market (SPY)."""
    # Align dates
    aligned = pd.concat([stock_returns, market_returns], axis=1, join='inner').dropna()
    if len(aligned) < 30:
        return 1.0
    
    stock_r = aligned.iloc[:, 0]
    market_r = aligned.iloc[:, 1]
    
    if market_r.var() == 0:
        return 1.0
    
    beta = stock_r.cov(market_r) / market_r.var()
    return float(beta) if not np.isnan(beta) else 1.0


def compute_risk_score(
    volatility: float,
    var_95: float,
    sharpe: float,
    max_drawdown: float,
    beta: float
) -> float:
    """
    Composite risk score 0-100 (higher = riskier).
    
    Normalized components weighted:
    - Volatility: 30%
    - VaR 95%: 25%
    - Inverse Sharpe: 20%
    - Max Drawdown: 15%
    - Beta: 10%
    """
    # Normalize each component to 0-1 scale (using reasonable caps)
    vol_norm = min(volatility / 0.8, 1.0)  # Cap at 80% annual vol
    var_norm = min(var_95 / 0.05, 1.0)      # Cap at 5% daily VaR
    sharpe_norm = min(max((1.0 - sharpe) / 2.0, 0), 1.0)  # Sharpe 0->1, 2->0, >2->0
    dd_norm = min(max_drawdown / 0.5, 1.0)  # Cap at 50% max DD
    beta_norm = min(abs(beta) / 2.0, 1.0)   # Cap at beta 2.0
    
    score = (
        0.30 * vol_norm +
        0.25 * var_norm +
        0.20 * sharpe_norm +
        0.15 * dd_norm +
        0.10 * beta_norm
    ) * 100
    
    return float(np.clip(score, 0, 100))


def get_risk_level(score: float) -> str:
    """Convert numeric risk score to label."""
    if score < 25:
        return "LOW"
    elif score < 50:
        return "MODERATE"
    elif score < 75:
        return "HIGH"
    else:
        return "VERY HIGH"


def calculate_risk_for_symbol(symbol: str) -> Dict:
    """Calculate all risk metrics for a single symbol."""
    # Load stock prices
    prices = load_price_data(symbol, days=252)  # ~1 year
    if len(prices) < 30:
        return {'error': f'Insufficient data for {symbol}'}
    
    returns = compute_returns(prices)
    
    # Load market data (SPY) for beta
    market_prices = load_price_data('SPY', days=252)
    market_returns = compute_returns(market_prices) if len(market_prices) > 30 else pd.Series(dtype=float)
    
    # Compute metrics
    volatility = compute_volatility(returns)
    var_95 = compute_var(returns, 0.95)
    cvar_95 = compute_cvar(returns, 0.95)
    sharpe = compute_sharpe(returns)
    sortino = compute_sortino(returns)
    max_dd = compute_max_drawdown(prices)
    calmar = compute_calmar(returns, max_dd)
    beta = compute_beta(returns, market_returns) if len(market_returns) > 0 else 1.0
    
    # Composite risk score
    risk_score = compute_risk_score(volatility, var_95, sharpe, max_dd, beta)
    risk_level = get_risk_level(risk_score)
    
    return {
        'symbol': symbol,
        'volatility': round(volatility, 4),
        'var_95': round(var_95, 4),
        'cvar_95': round(cvar_95, 4),
        'sharpe_ratio': round(sharpe, 4),
        'sortino_ratio': round(sortino, 4),
        'max_drawdown': round(max_dd, 4),
        'calmar_ratio': round(calmar, 4),
        'beta': round(beta, 4),
        'risk_score': round(risk_score, 2),
        'risk_level': risk_level
    }


def calculate_all_risk_scores() -> Dict[str, Dict]:
    """Calculate risk scores for all active symbols."""
    db = SessionLocal()
    try:
        symbols = [s.symbol for s in db.query(Stock).filter(Stock.is_active == True).all()]
    finally:
        db.close()
    
    results = {}
    for symbol in symbols:
        print(f"[risk] Calculating risk for {symbol}...")
        results[symbol] = calculate_risk_for_symbol(symbol)
    
    return results


def save_risk_scores(risk_data: Dict[str, Dict]):
    """Save risk scores to database."""
    db = SessionLocal()
    try:
        for symbol, data in risk_data.items():
            if 'error' in data:
                continue
            
            # Upsert
            existing = db.query(RiskScore).filter(RiskScore.symbol == symbol).first()
            if existing:
                existing.volatility = data['volatility']
                existing.var_95 = data['var_95']
                existing.sharpe_ratio = data['sharpe_ratio']
                existing.max_drawdown = data['max_drawdown']
                existing.beta = data['beta']
                existing.risk_score = data['risk_score']
            else:
                db.add(RiskScore(
                    symbol=symbol,
                    volatility=data['volatility'],
                    var_95=data['var_95'],
                    sharpe_ratio=data['sharpe_ratio'],
                    max_drawdown=data['max_drawdown'],
                    beta=data['beta'],
                    risk_score=data['risk_score']
                ))
        
        db.commit()
        print(f"[risk] Saved {len(risk_data)} risk scores to database")
    except Exception as e:
        db.rollback()
        print(f"[risk] Database error: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    scores = calculate_all_risk_scores()
    save_risk_scores(scores)
    
    for symbol, data in scores.items():
        if 'error' not in data:
            print(f"{symbol}: Risk={data['risk_score']} ({data['risk_level']}), "
                  f"Vol={data['volatility']:.2%}, Sharpe={data['sharpe_ratio']:.2f}, "
                  f"MaxDD={data['max_drawdown']:.2%}, Beta={data['beta']:.2f}")