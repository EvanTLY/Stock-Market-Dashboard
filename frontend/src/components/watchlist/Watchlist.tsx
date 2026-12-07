/** Watchlist management component */

import { useState } from 'react';
import { Plus, Minus, Search, X, ChevronUp, ChevronDown, GripVertical } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PriceTicker } from '../ui/PriceTicker';
import { Autocomplete } from '../ui/Autocomplete';
import { cn } from '../../lib/utils';
import type { WatchlistItem } from '../../types';
import { useMutation } from '@tanstack/react-query';

// Common stock symbols for autocomplete
const COMMON_STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft Corporation' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.' },
  { symbol: 'GOOG', name: 'Alphabet Inc. Class C' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.' },
  { symbol: 'TSLA', name: 'Tesla Inc.' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation' },
  { symbol: 'META', name: 'Meta Platforms Inc.' },
  { symbol: 'NFLX', name: 'Netflix Inc.' },
  { symbol: 'AMD', name: 'Advanced Micro Devices' },
  { symbol: 'INTC', name: 'Intel Corporation' },
  { symbol: 'CRM', name: 'Salesforce Inc.' },
  { symbol: 'ORCL', name: 'Oracle Corporation' },
  { symbol: 'ADBE', name: 'Adobe Inc.' },
  { symbol: 'PYPL', name: 'PayPal Holdings Inc.' },
  { symbol: 'DIS', name: 'The Walt Disney Company' },
  { symbol: 'V', name: 'Visa Inc.' },
  { symbol: 'MA', name: 'Mastercard Incorporated' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.' },
  { symbol: 'BAC', name: 'Bank of America Corp.' },
  { symbol: 'WMT', name: 'Walmart Inc.' },
  { symbol: 'PG', name: 'Procter & Gamble Co.' },
  { symbol: 'JNJ', name: 'Johnson & Johnson' },
  { symbol: 'UNH', name: 'UnitedHealth Group' },
  { symbol: 'HD', name: 'Home Depot Inc.' },
  { symbol: 'VZ', name: 'Verizon Communications' },
  { symbol: 'KO', name: 'Coca-Cola Company' },
  { symbol: 'PEP', name: 'PepsiCo Inc.' },
  { symbol: 'PFE', name: 'Pfizer Inc.' },
  { symbol: 'MRK', name: 'Merck & Co. Inc.' },
  { symbol: 'ABBV', name: 'AbbVie Inc.' },
  { symbol: 'TMO', name: 'Thermo Fisher Scientific' },
  { symbol: 'COST', name: 'Costco Wholesale' },
  { symbol: 'AVGO', name: 'Broadcom Inc.' },
  { symbol: 'CSCO', name: 'Cisco Systems Inc.' },
  { symbol: 'ACN', name: 'Accenture plc' },
  { symbol: 'TXN', name: 'Texas Instruments' },
  { symbol: 'QCOM', name: 'QUALCOMM Inc.' },
  { symbol: 'NKE', name: 'Nike Inc.' },
  { symbol: 'DHR', name: 'Danaher Corporation' },
  { symbol: 'NEE', name: 'NextEra Energy' },
  { symbol: 'RTX', name: 'RTX Corporation' },
  { symbol: 'LOW', name: 'Lowe\'s Companies' },
  { symbol: 'UPS', name: 'United Parcel Service' },
  { symbol: 'HON', name: 'Honeywell International' },
  { symbol: 'IBM', name: 'International Business Machines' },
  { symbol: 'CAT', name: 'Caterpillar Inc.' },
  { symbol: 'GE', name: 'General Electric' },
  { symbol: 'MMM', name: '3M Company' },
  { symbol: 'BA', name: 'Boeing Company' },
  { symbol: 'DE', name: 'Deere & Company' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust' },
  { symbol: 'IWM', name: 'iShares Russell 2000 ETF' },
  { symbol: 'VTI', name: 'Vanguard Total Stock Market ETF' },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF' },
];

export function Watchlist() {
  const {
    watchlist,
    addToWatchlist,
    removeFromWatchlist,
    reorderWatchlist,
  } = useStore();

  const handleAddSymbol = async (item: { symbol: string; name: string }) => {
    const symbol = item.symbol.toUpperCase();
    
    // Check if already in watchlist
    if (watchlist.some(w => w.symbol === symbol)) {
      alert(`${symbol} is already in your watchlist`);
      return;
    }
    
    try {
      const res = await fetch(`/api/stocks/${symbol}`);
      if (!res.ok) throw new Error('Stock not found');
      const data = await res.json();
      
      addToWatchlist({
        symbol: data.symbol,
        name: data.name,
        price: data.latest_price,
        change: null,
        change_percent: null,
      });
    } catch {
      alert('Stock not found');
    }
  };

  const handleRemove = (symbol: string) => {
    removeFromWatchlist(symbol);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (sourceIndex === targetIndex) return;

    const newWatchlist = [...watchlist];
    const [removed] = newWatchlist.splice(sourceIndex, 1);
    newWatchlist.splice(targetIndex, 0, removed);
    reorderWatchlist(newWatchlist);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/30 rounded-xl border border-slate-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800">
        <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Watchlist ({watchlist.length})
        </h2>

        <div className="flex items-center gap-2">
          {/* Add Symbol Button - Opens search focus */}
          <button
            onClick={() => document.getElementById('watchlist-search')?.focus()}
            className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-colors text-slate-400 hover:text-green-400 hover:bg-green-500/10"
            aria-label="Add symbol to watchlist"
            title="Add symbol"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Autocomplete Search */}
      <div className="p-4 border-b border-slate-800 bg-slate-950/50">
        <Autocomplete
          value=""
          onChange={() => {}}
          onSelect={handleAddSymbol}
          placeholder="Search symbols (e.g., TSLA, AAPL)..."
          allStocks={COMMON_STOCKS}
        />
      </div>

      {/* Watchlist items */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
        {watchlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <svg className="w-16 h-16 text-slate-700 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <p className="text-slate-500">Your watchlist is empty</p>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">Search and add symbols above</p>
          </div>
        ) : (
          watchlist.map((item, index) => (
            <WatchlistItemRow
              key={item.symbol}
              item={item}
              index={index}
              onRemove={handleRemove}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
            />
          ))
        )}
      </div>
    </div>
  );
}

interface WatchlistItemRowProps {
  item: WatchlistItem;
  index: number;
  onRemove: (symbol: string) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, targetIndex: number) => void;
}

function WatchlistItemRow({
  item,
  index,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
}: WatchlistItemRowProps) {
  return (
    <div
      draggable
      onDragStart={e => onDragStart(e, index)}
      onDragOver={onDragOver}
      onDrop={e => onDrop(e, index)}
      className="flex items-center gap-3 p-3 hover:bg-slate-800/50 transition-colors group"
    >
      {/* Drag handle - More visible */}
      <button
        onClick={e => e.stopPropagation()}
        className="p-1.5 text-slate-500 hover:text-slate-300 opacity-50 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        aria-label="Drag to reorder"
        title="Drag to reorder"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </button>

      {/* Symbol & Name */}
      <div className="flex-1 min-w-0" onClick={() => window.location.href = `/stock/${item.symbol}`}>
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-slate-100 truncate">{item.symbol}</span>
          <span className="text-xs text-slate-500 truncate">{item.name}</span>
        </div>
      </div>

      {/* Price */}
      <div className="flex items-center gap-3 text-right">
        <PriceTicker symbol={item.symbol} initialQuote={item as any} compact />

        {/* Remove button - More visible with tooltip */}
        <button
          onClick={e => { e.stopPropagation(); onRemove(item.symbol); }}
          className="p-1.5 rounded text-slate-400 hover:text-red-400 hover:bg-red-500/10 opacity-70 group-hover:opacity-100 transition-all"
          aria-label={`Remove ${item.symbol} from watchlist`}
          title="Remove from watchlist"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function handleDragStart(e: React.DragEvent, index: number) {
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', index.toString());
}

function handleDragOver(e: React.DragEvent) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function handleDrop(e: React.DragEvent, targetIndex: number) {
  e.preventDefault();
  const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
  // The actual reorder is handled by the parent component
}