"""Market data client for Polygon.io and Alpha Vantage APIs.

Week 1: REST-based historical data fetching.
Week 2+: Add WebSocket real-time streaming.
"""

import os
import httpx
from typing import List, Dict, Optional
from datetime import datetime, timedelta
from app.core.config import settings


class MarketDataClient:
    """Client for fetching stock data from external providers."""

    def __init__(self):
        self.polygon_key = settings.POLYGON_API_KEY
        self.alpha_vantage_key = settings.ALPHA_VANTAGE_API_KEY
        self._client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        await self._client.aclose()

    # -------------------------------------------------------
    # Polygon.io
    # -------------------------------------------------------
    async def get_polygon_daily(
        self,
        symbol: str,
        from_date: str,
        to_date: str,
    ) -> List[Dict]:
        """Fetch daily aggregated bars from Polygon.io."""
        if not self.polygon_key:
            return []

        url = f"https://api.polygon.io/v2/aggs/ticker/{symbol}/range/1/day/{from_date}/{to_date}"
        params = {
            "adjusted": "true",
            "sort": "asc",
            "limit": 5000,
            "apiKey": self.polygon_key,
        }

        try:
            resp = await self._client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            results = data.get("results", [])
            return [
                {
                    "time": datetime.utcfromtimestamp(r["t"] / 1000).isoformat() + "Z",
                    "open": r["o"],
                    "high": r["h"],
                    "low": r["l"],
                    "close": r["c"],
                    "volume": r["v"],
                }
                for r in results
            ]
        except Exception as e:
            print(f"[market_data] Polygon error for {symbol}: {e}")
            return []

    async def get_polygon_previous_close(self, symbol: str) -> Optional[Dict]:
        """Get previous day's close from Polygon.io (useful for latest quote)."""
        if not self.polygon_key:
            return None

        url = f"https://api.polygon.io/v2/aggs/ticker/{symbol}/prev"
        params = {"adjusted": "true", "apiKey": self.polygon_key}

        try:
            resp = await self._client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            results = data.get("results", [])
            if not results:
                return None
            r = results[0]
            return {
                "time": datetime.utcfromtimestamp(r["t"] / 1000).isoformat() + "Z",
                "open": r["o"],
                "high": r["h"],
                "low": r["l"],
                "close": r["c"],
                "volume": r["v"],
            }
        except Exception as e:
            print(f"[market_data] Polygon prev close error for {symbol}: {e}")
            return None

    # -------------------------------------------------------
    # Alpha Vantage
    # -------------------------------------------------------
    async def get_alpha_vantage_daily(
        self,
        symbol: str,
        outputsize: str = "compact",
    ) -> List[Dict]:
        """Fetch daily time series from Alpha Vantage (free tier)."""
        if not self.alpha_vantage_key:
            return []

        url = "https://www.alphavantage.co/query"
        params = {
            "function": "TIME_SERIES_DAILY_ADJUSTED",
            "symbol": symbol,
            "outputsize": outputsize,  # compact = last 100, full = 20+ years
            "apikey": self.alpha_vantage_key,
        }

        try:
            resp = await self._client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            ts = data.get("Time Series (Daily)", {})
            rows = []
            for date_str, values in ts.items():
                rows.append({
                    "time": f"{date_str}T00:00:00Z",
                    "open": float(values["1. open"]),
                    "high": float(values["2. high"]),
                    "low": float(values["3. low"]),
                    "close": float(values["4. close"]),
                    "volume": int(values["6. volume"]),
                })
            rows.sort(key=lambda x: x["time"])
            return rows
        except Exception as e:
            print(f"[market_data] Alpha Vantage error for {symbol}: {e}")
            return []


# Singleton instance
market_data_client = MarketDataClient()