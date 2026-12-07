"""SQLAlchemy ORM models for stock data."""

from sqlalchemy import Column, String, Float, Integer, BigInteger, DateTime, Boolean, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.database import Base


class Stock(Base):
    """Stock metadata (symbol, name, sector, etc.)."""
    __tablename__ = "stocks"

    symbol = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    sector = Column(String, nullable=True)
    exchange = Column(String, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    prices = relationship("StockPrice", back_populates="stock", cascade="all, delete-orphan")


class StockPrice(Base):
    """OHLCV price data stored as a TimescaleDB hypertable."""
    __tablename__ = "stock_prices"

    time = Column(DateTime(timezone=True), primary_key=True, nullable=False)
    symbol = Column(String, ForeignKey("stocks.symbol"), primary_key=True, nullable=False, index=True)
    open = Column(Float, nullable=False)
    high = Column(Float, nullable=False)
    low = Column(Float, nullable=False)
    close = Column(Float, nullable=False)
    volume = Column(BigInteger, nullable=False)

    stock = relationship("Stock", back_populates="prices")


class Prediction(Base):
    """ML model predictions per stock."""
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    symbol = Column(String, ForeignKey("stocks.symbol"), nullable=False, index=True)
    prediction_date = Column(DateTime(timezone=True), nullable=False)
    predicted_return = Column(Float, nullable=False)
    signal = Column(String, nullable=False)  # BUY / SELL / HOLD
    confidence = Column(Float, nullable=False)
    model_version = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class RiskScore(Base):
    """Computed risk metrics per stock."""
    __tablename__ = "risk_scores"

    symbol = Column(String, ForeignKey("stocks.symbol"), primary_key=True, nullable=False)
    volatility = Column(Float, nullable=False)
    var_95 = Column(Float, nullable=False)  # Value at Risk (95%)
    sharpe_ratio = Column(Float, nullable=False)
    max_drawdown = Column(Float, nullable=False)
    beta = Column(Float, nullable=False)
    risk_score = Column(Float, nullable=False)  # 0-100 composite score
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class Watchlist(Base):
    """User watchlist entries."""
    __tablename__ = "watchlists"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, nullable=False, index=True)
    symbol = Column(String, ForeignKey("stocks.symbol"), nullable=False)
    added_at = Column(DateTime(timezone=True), server_default=func.now())