/** Real-time price ticker component */

import { useEffect, useState } from 'react';
import { useWebSocket } from '../../hooks/useWebSocket';
import type { Quote, WebSocketTrade } from '../../types';
import { formatPrice, formatChange, formatPercent, getChangeColor, cn } from '../../lib/utils';

interface PriceTickerProps {
  symbol: string;
  initialQuote?: Quote;
  compact?: boolean;
  showChange?: boolean;
  className?: string;
}

export function PriceTicker({
  symbol,
  initialQuote,
  compact = false,
  showChange = true,
  className,
}: PriceTickerProps) {
  const [quote, setQuote] = useState<Quote | undefined>(initialQuote);
  const [flashColor, setFlashColor] = useState<'green' | 'red' | null>(null);
  const { isConnected, onTrade } = useWebSocket(symbol, true);

  // Subscribe to trade updates
  useEffect(() => {
    const unsubscribe = onTrade((trade: WebSocketTrade) => {
      const newPrice = trade.price;
      const oldPrice = quote?.price ?? 0;

      setQuote(prev => {
        if (!prev) {
          return {
            symbol: trade.symbol,
            price: trade.price,
            open: trade.price,
            high: trade.price,
            low: trade.price,
            volume: trade.size,
            time: new Date(trade.timestamp).toISOString(),
          } as Quote;
        }
        const change = newPrice - prev.price;
        const changePercent = prev.price ? (change / prev.price) * 100 : 0;

        // Flash animation
        if (newPrice > oldPrice) setFlashColor('green');
        else if (newPrice < oldPrice) setFlashColor('red');
        setTimeout(() => setFlashColor(null), 500);

        return {
          ...prev,
          price: newPrice,
          high: Math.max(prev.high, newPrice),
          low: Math.min(prev.low, newPrice),
          change,
          change_percent: changePercent,
          time: new Date(trade.timestamp).toISOString(),
        };
      });
    });

    return unsubscribe;
  }, [onTrade, quote]);

  // Fetch initial quote if not provided
  useEffect(() => {
    if (!initialQuote) {
      fetch(`/api/stocks/${symbol}/quote`)
        .then(r => r.json())
        .then(data => setQuote(data))
        .catch(console.error);
    }
  }, [symbol, initialQuote]);

  if (!quote) {
    return (
      <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/50', className)}>
        <span className="font-mono font-medium text-slate-400">{symbol}</span>
        <span className="text-slate-500">—</span>
      </div>
    );
  }

  const changeColor = getChangeColor(quote.change_percent);

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-lg transition-colors duration-300',
        flashColor === 'green' && 'bg-green-500/20',
        flashColor === 'red' && 'bg-red-500/20',
        compact ? 'bg-slate-800/50' : 'bg-slate-800/30',
        className
      )}
    >
      <span className="font-mono font-medium text-slate-100">{symbol}</span>

      <span className={cn('font-mono font-semibold tabular-nums', compact ? 'text-base' : 'text-lg')}>
        {formatPrice(quote.price)}
      </span>

      {showChange && quote.change_percent !== undefined && (
        <>
          <span className={cn('font-mono font-medium tabular-nums px-2 py-0.5 rounded', changeColor)}>
            {formatChange(quote.change)}
          </span>
          <span className={cn('font-mono font-medium tabular-nums px-2 py-0.5 rounded', changeColor)}>
            {formatPercent(quote.change_percent)}
          </span>
        </>
      )}

      {isConnected && (
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" title="Live" />
      )}
    </div>
  );
}

/** Horizontal ticker tape for multiple symbols */
interface TickerTapeProps {
  symbols: string[];
  className?: string;
}

export function TickerTape({ symbols, className }: TickerTapeProps) {
  return (
    <div className="overflow-hidden bg-slate-900/50 rounded-lg py-2">
      <div className="flex animate-ticker" style={{ animationDuration: `${symbols.length * 3}s` }}>
        {symbols.map(sym => (
          <PriceTicker key={sym} symbol={sym} compact showChange />
        ))}
        {/* Duplicate for seamless loop */}
        {symbols.map(sym => (
          <PriceTicker key={`${sym}-dup`} symbol={sym} compact showChange />
        ))}
      </div>

      <style>{`
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-ticker {
          display: flex;
          animation: ticker 30s linear infinite;
          width: max-content;
        }
      `}</style>
    </div>
  );
}