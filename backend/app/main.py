"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import stocks, websocket, predictions
from app.services.polygon_ws import polygon_ws_client


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events."""
    # Startup
    print("[main] Starting up...")
    # Connect to Polygon WebSocket in background
    import asyncio
    asyncio.create_task(polygon_ws_client.connect())
    yield
    # Shutdown
    print("[main] Shutting down...")
    await polygon_ws_client.close()


app = FastAPI(
    title=settings.APP_NAME,
    description="Stock Market Dashboard with Real-Time API & Predictive AI",
    version="0.1.0",
    debug=settings.APP_DEBUG,
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(stocks.router, prefix="/api/stocks", tags=["stocks"])
app.include_router(websocket.router, prefix="", tags=["websocket"])
app.include_router(predictions.router, prefix="", tags=["predictions", "risk"])


@app.get("/")
def root():
    return {
        "message": f"Welcome to {settings.APP_NAME}",
        "version": "0.1.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}