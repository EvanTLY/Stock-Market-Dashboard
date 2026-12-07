"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # App
    APP_NAME: str = "stock-market-dashboard"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    BACKEND_PORT: int = 8000

    # Database
    POSTGRES_USER: str = "stockuser"
    POSTGRES_PASSWORD: str = "stockpass"
    POSTGRES_DB: str = "stockdb"
    DATABASE_URL: str = "postgresql+psycopg2://stockuser:stockpass@localhost:5432/stockdb"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Market data APIs
    POLYGON_API_KEY: str = ""
    ALPHA_VANTAGE_API_KEY: str = ""

    # ML
    MODEL_VERSION: str = "v1.0.0"
    PREDICTION_HORIZON_DAYS: int = 5

    # Security
    SECRET_KEY: str = "change-me-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Default watchlist symbols
    DEFAULT_WATCHLIST: List[str] = ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "NFLX", "SPY", "QQQ"]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True
        extra = "ignore"


settings = Settings()