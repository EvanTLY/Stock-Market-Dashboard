"""Polygon.io WebSocket client for real-time trade data."""

import asyncio
import json
import ssl
from typing import Optional
import websockets
from app.core.config import settings
from app.services.websocket_manager import ws_manager


class PolygonWebSocketClient:
    """Connects to Polygon.io WebSocket and broadcasts trades to local clients."""

    def __init__(self):
        self.api_key = settings.POLYGON_API_KEY
        self.websocket: Optional[websockets.WebSocketClientProtocol] = None
        self._running = False
        self._subscribed_symbols: set = set()

    async def connect(self):
        """Connect to Polygon.io WebSocket."""
        if not self.api_key:
            print("[polygon_ws] No API key configured, skipping real-time feed")
            return

        url = f"wss://socket.polygon.io/stocks"
        ssl_context = ssl.create_default_context()

        try:
            self.websocket = await websockets.connect(
                url,
                ssl=ssl_context,
                ping_interval=20,
                ping_timeout=10,
            )
            print("[polygon_ws] Connected to Polygon.io")

            # Authenticate
            auth_msg = {"action": "auth", "params": self.api_key}
            await self.websocket.send(json.dumps(auth_msg))

            # Wait for auth response
            response = await self.websocket.recv()
            auth_data = json.loads(response)
            if auth_data[0].get("status") == "auth_success":
                print("[polygon_ws] Authentication successful")
            else:
                print(f"[polygon_ws] Auth failed: {auth_data}")
                return

            self._running = True

            # Re-subscribe to previously subscribed symbols
            if self._subscribed_symbols:
                await self.subscribe(list(self._subscribed_symbols))

            # Start listening
            asyncio.create_task(self._listen())

        except Exception as e:
            print(f"[polygon_ws] Connection error: {e}")
            self._running = False

    async def _listen(self):
        """Listen for messages from Polygon and broadcast locally."""
        try:
            async for message in self.websocket:
                if not self._running:
                    break

                data = json.loads(message)
                for event in data:
                    if event.get("ev") == "T":  # Trade event
                        symbol = event.get("sym")
                        if symbol:
                            # Broadcast to local WebSocket clients
                            await ws_manager.broadcast(symbol, {
                                "type": "trade",
                                "symbol": symbol,
                                "price": event.get("p"),
                                "size": event.get("s"),
                                "timestamp": event.get("t"),
                                "conditions": event.get("c", []),
                            })
        except websockets.exceptions.ConnectionClosed:
            print("[polygon_ws] Connection closed")
        except Exception as e:
            print(f"[polygon_ws] Listen error: {e}")
        finally:
            self._running = False
            # Attempt reconnect after 5 seconds
            await asyncio.sleep(5)
            if self._running:
                await self.connect()

    async def subscribe(self, symbols: list):
        """Subscribe to real-time trades for given symbols."""
        if not self.websocket or not self._running:
            # Store for when connection is established
            self._subscribed_symbols.update(symbols)
            return

        # Polygon uses "T.{symbol}" for trades
        params = ",".join([f"T.{s.upper()}" for s in symbols])
        msg = {"action": "subscribe", "params": params}
        await self.websocket.send(json.dumps(msg))
        self._subscribed_symbols.update(symbols)
        print(f"[polygon_ws] Subscribed to: {symbols}")

    async def unsubscribe(self, symbols: list):
        """Unsubscribe from symbols."""
        if not self.websocket or not self._running:
            for s in symbols:
                self._subscribed_symbols.discard(s.upper())
            return

        params = ",".join([f"T.{s.upper()}" for s in symbols])
        msg = {"action": "unsubscribe", "params": params}
        await self.websocket.send(json.dumps(msg))
        for s in symbols:
            self._subscribed_symbols.discard(s.upper())

    async def close(self):
        """Close the connection."""
        self._running = False
        if self.websocket:
            await self.websocket.close()


# Global instance
polygon_ws_client = PolygonWebSocketClient()