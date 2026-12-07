/** WebSocket hook for real-time price streaming - Singleton Pattern */

import { useEffect, useRef, useCallback, useState } from 'react';
import type { WebSocketTrade } from '../types';

const WS_BASE = import.meta.env.VITE_WS_BASE || 'ws://localhost:8000/ws';

// Global singleton connections per symbol
const connectionMap = new Map<string, {
  ws: WebSocket | null;
  subscribers: Set<(trade: WebSocketTrade) => void>;
  connectCallbacks: Set<() => void>;
  disconnectCallbacks: Set<() => void>;
  reconnectAttempts: number;
  reconnectTimeout: ReturnType<typeof setTimeout> | null;
  isConnecting: boolean;
}>();

function getOrCreateConnection(symbol: string) {
  if (!connectionMap.has(symbol)) {
    connectionMap.set(symbol, {
      ws: null,
      subscribers: new Set(),
      connectCallbacks: new Set(),
      disconnectCallbacks: new Set(),
      reconnectAttempts: 0,
      reconnectTimeout: null,
      isConnecting: false,
    });
  }
  return connectionMap.get(symbol)!;
}

function connectSymbol(symbol: string) {
  const conn = getOrCreateConnection(symbol);
  if (conn.ws?.readyState === WebSocket.OPEN || conn.isConnecting) return;

  conn.isConnecting = true;
  const wsUrl = `${WS_BASE}/stocks/${symbol}`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log(`[WS] Connected to ${symbol}`);
    conn.isConnecting = false;
    conn.reconnectAttempts = 0;
    conn.connectCallbacks.forEach(cb => cb());
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data) as WebSocketTrade;
      if (data.type === 'trade') {
        conn.subscribers.forEach(cb => cb(data));
      }
    } catch (err) {
      console.error('[WS] Parse error:', err);
    }
  };

  ws.onclose = () => {
    console.log(`[WS] Disconnected from ${symbol}`);
    conn.ws = null;
    conn.isConnecting = false;
    conn.disconnectCallbacks.forEach(cb => cb());

    // Auto-reconnect with exponential backoff (max 30s)
    if (conn.reconnectTimeout) clearTimeout(conn.reconnectTimeout);
    const delay = Math.min(1000 * 2 ** conn.reconnectAttempts, 30000);
    conn.reconnectAttempts++;
    conn.reconnectTimeout = window.setTimeout(() => {
      connectSymbol(symbol);
    }, delay);
  };

  ws.onerror = (error) => {
    console.error('[WS] Error:', error);
  };

  conn.ws = ws;
}

function disconnectSymbol(symbol: string) {
  const conn = connectionMap.get(symbol);
  if (!conn) return;

  if (conn.reconnectTimeout) {
    clearTimeout(conn.reconnectTimeout);
    conn.reconnectTimeout = null;
  }
  if (conn.ws) {
    conn.ws.close();
    conn.ws = null;
  }
  conn.isConnecting = false;
}

export function useWebSocket(symbol: string, enabled = true) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastTrade, setLastTrade] = useState<WebSocketTrade | null>(null);
  const subscribersRef = useRef<Set<(trade: WebSocketTrade) => void>>(new Set());

  // Subscribe to symbol's trade events
  useEffect(() => {
    const conn = getOrCreateConnection(symbol);
    
    const onTrade = (trade: WebSocketTrade) => {
      setLastTrade(trade);
      subscribersRef.current.forEach(cb => cb(trade));
    };
    
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    conn.subscribers.add(onTrade);
    conn.connectCallbacks.add(onConnect);
    conn.disconnectCallbacks.add(onDisconnect);

    // Update connection state
    setIsConnected(conn.ws?.readyState === WebSocket.OPEN);

    if (enabled) {
      connectSymbol(symbol);
    } else {
      // Don't auto-connect if disabled
    }

    return () => {
      conn.subscribers.delete(onTrade);
      conn.connectCallbacks.delete(onConnect);
      conn.disconnectCallbacks.delete(onDisconnect);

      // If no more subscribers, clean up after a delay
      if (conn.subscribers.size === 0) {
        setTimeout(() => {
          const currentConn = connectionMap.get(symbol);
          if (currentConn && currentConn.subscribers.size === 0) {
            disconnectSymbol(symbol);
            connectionMap.delete(symbol);
          }
        }, 5000); // Keep alive for 5s in case of re-subscription
      }
    };
  }, [symbol, enabled]);

  const send = useCallback((message: object) => {
    const conn = connectionMap.get(symbol);
    if (conn?.ws?.readyState === WebSocket.OPEN) {
      conn.ws.send(JSON.stringify(message));
    }
  }, [symbol]);

  const subscribe = useCallback((sym: string) => {
    send({ action: 'subscribe', symbol: sym });
  }, [send]);

  const unsubscribe = useCallback((sym: string) => {
    send({ action: 'unsubscribe', symbol: sym });
  }, [send]);

  // Allow components to register additional trade handlers
  const onTrade = useCallback((callback: (trade: WebSocketTrade) => void) => {
    subscribersRef.current.add(callback);
    return () => {
      subscribersRef.current.delete(callback);
    };
  }, []);

  return {
    isConnected,
    lastTrade,
    send,
    subscribe,
    unsubscribe,
    onTrade,
  };
}