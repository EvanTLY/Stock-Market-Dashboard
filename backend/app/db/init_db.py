"""Initialize database extensions and seed default watchlist stocks."""

import sys
import os
import time

# Ensure app package is importable when run as a script
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy import text
from app.db.database import engine, SessionLocal, Base
# IMPORT MODELS BEFORE create_all() - this registers them with Base
from app.db.models import Stock, StockPrice, Prediction, RiskScore, Watchlist


def wait_for_db(max_retries=30, delay=2):
    """Wait for database to be available before proceeding."""
    for attempt in range(1, max_retries + 1):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            print(f"[init_db] Database is ready (attempt {attempt}).")
            return True
        except Exception as e:
            print(f"[init_db] Waiting for database... (attempt {attempt}/{max_retries})")
            time.sleep(delay)
    print("[init_db] Could not connect to database after retries.")
    return False


def create_extensions():
    """Try to enable TimescaleDB extension if available; otherwise continue with plain PostgreSQL."""
    try:
        with engine.connect() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS timescaledb;"))
            conn.commit()
            print("[init_db] TimescaleDB extension enabled.")
    except Exception as e:
        print(f"[init_db] TimescaleDB not available (using plain PostgreSQL): {e}")


def create_hypertables():
    """Try to convert stock_prices into a TimescaleDB hypertable; skip if TimescaleDB is not installed."""
    try:
        with engine.connect() as conn:
            result = conn.execute(text(
                "SELECT 1 FROM timescaledb_information.hypertables WHERE hypertable_name = 'stock_prices';"
            ))
            exists = result.scalar() is not None

            if not exists:
                conn.execute(text(
                    "SELECT create_hypertable('stock_prices', 'time', if_not_exists => TRUE);"
                ))
                conn.commit()
                print("[init_db] stock_prices converted to TimescaleDB hypertable.")
            else:
                print("[init_db] Hypertable stock_prices already exists.")
    except Exception as e:
        print(f"[init_db] Skipping hypertable creation (TimescaleDB not installed): {e}")


def seed_default_stocks(session):
    """Seed a default watchlist of popular stocks if the table is empty."""
    count = session.query(Stock).count()
    if count > 0:
        print(f"[init_db] {count} stocks already exist. Skipping seed.")
        return

    default_stocks = [
        {"symbol": "AAPL", "name": "Apple Inc.", "sector": "Technology", "exchange": "NASDAQ"},
        {"symbol": "MSFT", "name": "Microsoft Corp.", "sector": "Technology", "exchange": "NASDAQ"},
        {"symbol": "GOOGL", "name": "Alphabet Inc. Class A", "sector": "Communication Services", "exchange": "NASDAQ"},
        {"symbol": "AMZN", "name": "Amazon.com Inc.", "sector": "Consumer Cyclical", "exchange": "NASDAQ"},
        {"symbol": "TSLA", "name": "Tesla Inc.", "sector": "Consumer Cyclical", "exchange": "NASDAQ"},
        {"symbol": "NVDA", "name": "NVIDIA Corp.", "sector": "Technology", "exchange": "NASDAQ"},
        {"symbol": "META", "name": "Meta Platforms Inc.", "sector": "Communication Services", "exchange": "NASDAQ"},
        {"symbol": "NFLX", "name": "Netflix Inc.", "sector": "Communication Services", "exchange": "NASDAQ"},
        {"symbol": "SPY", "name": "SPDR S&P 500 ETF Trust", "sector": "Index ETF", "exchange": "ARCA"},
        {"symbol": "QQQ", "name": "Invesco QQQ Trust", "sector": "Index ETF", "exchange": "NASDAQ"},
    ]

    for s in default_stocks:
        stock = Stock(**s)
        session.add(stock)

    session.commit()
    print(f"[init_db] Seeded {len(default_stocks)} default stocks.")


def init():
    """Run full initialization: wait for db, create tables, extensions, seed data."""
    if not wait_for_db():
        print("[init_db] Aborting: database not available.")
        sys.exit(1)

    print("[init_db] Creating all tables...")
    # Models are already imported at top, so they're registered with Base
    Base.metadata.create_all(bind=engine)
    print("[init_db] Tables created successfully.")

    create_extensions()
    create_hypertables()

    session = SessionLocal()
    try:
        seed_default_stocks(session)
    finally:
        session.close()

    print("[init_db] Database initialization complete.")


if __name__ == "__main__":
    init()