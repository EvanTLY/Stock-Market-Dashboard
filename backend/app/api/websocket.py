"""WebSocket API endpoints for real-time stock data."""

import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.websocket_manager import ws_manager
from app.services.polygon_ws import polygon_ws_client

router = APIRouter(prefix="/ws", tags=["websocket"])


@router.websocket("/stocks/{symbol}")
async def stock_websocket(websocket: WebSocket, symbol: str):
    """WebSocket endpoint for real-time stock trades."""
    symbol = symbol.upper()
    await ws_manager.connect(websocket, symbol)

    # Subscribe to Polygon feed for this symbol
    await polygon_ws_client.subscribe([symbol])

    try:
        while True:
            # Keep connection alive, wait for client messages (ping/pong)
            data = await websocket.receive_text()
            # Client can send "ping" or subscribe/unsubscribe requests
            try:
                msg = json.loads(data)
                if msg.get("action") == "subscribe":
                    await polygon_ws_client.subscribe([msg.get("symbol", "").upper()])
                elif msg.get("action") == "unsubscribe":
                    await polygon_ws_client.unsubscribe([msg.get("symbol", "").upper()])
            except json.JSONDecodeError:
                pass  # Ignore invalid JSON

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, symbol)

        # Unsubscribe from Polygon if no more local clients
        if ws_manager.get_subscriber_count(symbol) == 0:
            await polygon_ws_client.unsubscribe([symbol])