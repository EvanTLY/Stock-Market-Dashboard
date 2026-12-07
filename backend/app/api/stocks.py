"""REST API endpoints for stock data."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from app.db.database import get_db
from app.db.models import Stock, StockPrice
from app.core.config import settings

router = APIRouter()


@router.get("")
def list_stocks(db: Session = Depends(get_db)):
    """Get all tracked stocks with their latest price."""
    stocks = db.query(Stock).filter(Stock.is_active == True).all()  # noqa: E712
    result = []
    for s in stocks:
        latest = (
            db.query(StockPrice)
            .filter(StockPrice.symbol == s.symbol)
            .order_by(desc(StockPrice.time))
            .first()
        )
        result.append({
            "symbol": s.symbol,
            "name": s.name,
            "sector": s.sector,
            "exchange": s.exchange,
            "latest_price": latest.close if latest else None,
            "latest_time": latest.time.isoformat() if latest else None,
        })
    return result


@router.get("/{symbol}")
def get_stock(symbol: str, db: Session = Depends(get_db)):
    """Get a single stock's metadata and latest price."""
    symbol = symbol.upper()
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {symbol} not found")

    latest = (
        db.query(StockPrice)
        .filter(StockPrice.symbol == symbol)
        .order_by(desc(StockPrice.time))
        .first()
    )

    return {
        "symbol": stock.symbol,
        "name": stock.name,
        "sector": stock.sector,
        "exchange": stock.exchange,
        "latest_price": latest.close if latest else None,
        "latest_time": latest.time.isoformat() if latest else None,
    }


@router.get("/{symbol}/history")
def get_stock_history(
    symbol: str,
    db: Session = Depends(get_db),
    days: int = Query(30, ge=1, le=365, description="Number of days of history"),
):
    """Get historical OHLCV data for a stock."""
    symbol = symbol.upper()

    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail=f"Stock {symbol} not found")

    rows = (
        db.query(StockPrice)
        .filter(StockPrice.symbol == symbol)
        .order_by(StockPrice.time.asc())
        .limit(days)
        .all()
    )

    if not rows:
        return {"symbol": symbol, "data": []}

    return {
        "symbol": symbol,
        "data": [
            {
                "time": r.time.isoformat(),
                "open": r.open,
                "high": r.high,
                "low": r.low,
                "close": r.close,
                "volume": r.volume,
            }
            for r in rows
        ],
    }


@router.get("/{symbol}/quote")
def get_stock_quote(symbol: str, db: Session = Depends(get_db)):
    """Get the latest real-time quote for a stock."""
    symbol = symbol.upper()

    latest = (
        db.query(StockPrice)
        .filter(StockPrice.symbol == symbol)
        .order_by(desc(StockPrice.time))
        .first()
    )

    if not latest:
        raise HTTPException(status_code=404, detail=f"No price data for {symbol}")

    return {
        "symbol": symbol,
        "price": latest.close,
        "open": latest.open,
        "high": latest.high,
        "low": latest.low,
        "volume": latest.volume,
        "time": latest.time.isoformat(),
    }