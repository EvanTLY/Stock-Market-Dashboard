"""ETL worker: backfill historical data and fetch incremental updates.

Run this as a background job (cron / Airflow / Docker worker).
Week 1: historical backfill + daily incremental fetch.
"""

import asyncio
import sys
import os
from datetime import datetime, timedelta, date

# Ensure app package is importable when run as a script
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.db.database import SessionLocal, engine
from app.db.models import Stock, StockPrice
from app.core.config import settings
from app.services.market_data import market_data_client


DEFAULT_SYMBOLS = settings.DEFAULT_WATCHLIST


def get_or_create_stock(db: Session, symbol: str) -> Stock:
    """Get existing stock or create a placeholder."""
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        stock = Stock(
            symbol=symbol,
            name=symbol,
            sector=None,
            exchange=None,
            is_active=True,
        )
        db.add(stock)
        db.commit()
        db.refresh(stock)
    return stock


def upsert_prices(db: Session, symbol: str, rows: list):
    """Insert or update OHLCV rows for a symbol."""
    if not rows:
        return 0

    inserted = 0
    for row in rows:
        existing = (
            db.query(StockPrice)
            .filter(StockPrice.symbol == symbol, StockPrice.time == row["time"])
            .first()
        )
        if existing:
            # Update in case of data corrections
            existing.open = row["open"]
            existing.high = row["high"]
            existing.low = row["low"]
            existing.close = row["close"]
            existing.volume = row["volume"]
        else:
            price = StockPrice(
                time=row["time"],
                symbol=symbol,
                open=row["open"],
                high=row["high"],
                low=row["low"],
                close=row["close"],
                volume=row["volume"],
            )
            db.add(price)
            inserted += 1

    db.commit()
    return inserted


async def backfill_symbol(symbol: str, years: int = 3):
    """Backfill historical daily data for a single symbol."""
    db = SessionLocal()
    try:
        stock = get_or_create_stock(db, symbol)

        end_date = date.today()
        start_date = end_date - timedelta(days=years * 365)

        print(f"[etl] Backfilling {symbol} from {start_date} to {end_date}...")

        # Try Polygon first, fall back to Alpha Vantage
        rows = await market_data_client.get_polygon_daily(
            symbol, start_date.isoformat(), end_date.isoformat()
        )

        if not rows and settings.ALPHA_VANTAGE_API_KEY:
            print(f"[etl] Polygon returned no data for {symbol}, trying Alpha Vantage...")
            rows = await market_data_client.get_alpha_vantage_daily(symbol, outputsize="full")
            # Filter to our date range
            rows = [
                r for r in rows
                if start_date.isoformat() <= r["time"][:10] <= end_date.isoformat()
            ]

        count = upsert_prices(db, symbol, rows)
        print(f"[etl] {symbol}: inserted/updated {count} rows.")
    except Exception as e:
        print(f"[etl] Error backfilling {symbol}: {e}")
    finally:
        db.close()


async def incremental_update(symbols: list = None):
    """Fetch the most recent trading day for each symbol (incremental ETL)."""
    if symbols is None:
        symbols = DEFAULT_SYMBOLS

    db = SessionLocal()
    try:
        yesterday = (date.today() - timedelta(days=2)).isoformat()
        today = date.today().isoformat()

        for i, symbol in enumerate(symbols):
            print(f"[etl] Incremental update for {symbol}...")

            stock = get_or_create_stock(db, symbol)

            # Try Polygon previous close (gives last trading day)
            rows = await market_data_client.get_polygon_daily(
                symbol, yesterday, today
            )

            if not rows and settings.ALPHA_VANTAGE_API_KEY:
                rows = await market_data_client.get_alpha_vantage_daily(symbol, outputsize="compact")
                # Keep only the most recent entry
                rows = rows[-1:] if rows else []

            count = upsert_prices(db, symbol, rows)
            if count > 0:
                print(f"[etl] {symbol}: {count} new row(s).")
            else:
                print(f"[etl] {symbol}: no new data (likely market closed or weekend).")

            # Rate limit: Polygon free tier = 5 requests/minute
            # Sleep 12 seconds between symbols (except after the last one)
            if i < len(symbols) - 1:
                print(f"[etl] Rate limit delay: waiting 12s before next symbol...")
                await asyncio.sleep(12)
    except Exception as e:
        print(f"[etl] Incremental update error: {e}")
    finally:
        db.close()
        await market_data_client.close()


async def run_backfill(symbols: list = None, years: int = 3):
    """Run full backfill for all symbols."""
    if symbols is None:
        symbols = DEFAULT_SYMBOLS

    for i, symbol in enumerate(symbols):
        await backfill_symbol(symbol, years=years)

        # Rate limit: Polygon free tier = 5 requests/minute
        if i < len(symbols) - 1:
            print(f"[etl] Rate limit delay: waiting 12s before next symbol...")
            await asyncio.sleep(12)

    await market_data_client.close()
    print("[etl] Backfill complete.")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Stock Market ETL Worker")
    parser.add_argument("--mode", choices=["backfill", "incremental"], default="incremental")
    parser.add_argument("--symbols", nargs="*", help="Symbols to process (default: all watchlist)")
    parser.add_argument("--years", type=int, default=3, help="Years of history for backfill")
    args = parser.parse_args()

    if args.mode == "backfill":
        asyncio.run(run_backfill(symbols=args.symbols, years=args.years))
    else:
        asyncio.run(incremental_update(symbols=args.symbols))