"""WebSocket connection manager for real-time price streaming."""

import asyncio
import json
from typing import Dict, Set
from fastapi import WebSocket


class WebSocketManager:
    """Manages WebSocket connections per symbol."""

    def __init__(self):
        # symbol -> set of connected WebSockets
        self._connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, symbol: str):
        """Accept a new WebSocket connection for a symbol."""
        await websocket.accept()
        if symbol not in self._connections:
            self._connections[symbol] = set()
        self._connections[symbol].add(websocket)
        print(f"[ws] Client connected to {symbol}. Total: {len(self._connections[symbol])}")

    def disconnect(self, websocket: WebSocket, symbol: str):
        """Remove a WebSocket connection."""
        if symbol in self._connections:
            self._connections[symbol].discard(websocket)
            if not self._connections[symbol]:
                del self._connections[symbol]
            print(f"[ws] Client disconnected from {symbol}. Remaining: {len(self._connections.get(symbol, set()))}")

    async def broadcast(self, symbol: str, data: dict):
        """Send data to all clients subscribed to a symbol."""
        if symbol not in self._connections:
            return

        message = json.dumps(data)
        disconnected = set()

        for websocket in self._connections[symbol]:
            try:
                await websocket.send_text(message)
            except Exception:
                disconnected.add(websocket)

        # Clean up disconnected clients
        for ws in disconnected:
            self.disconnect(ws, symbol)

    def get_subscriber_count(self, symbol: str) -> int:
        return len(self._connections.get(symbol, set()))


# Global instance
ws_manager = WebSocketManager()