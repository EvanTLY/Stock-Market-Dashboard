/** Main Dashboard Page */

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, BarChart3, Zap, RefreshCw, HelpCircle } from 'lucide-react';
import { stocksApi, predictionsApi, riskApi } from '../services/api';
import { StockChart } from '../components/charts/StockChart';
import { PriceTicker } from '../components/ui/PriceTicker';
import { PredictionCard } from '../components/ui/PredictionCard';
import { RiskGauge } from '../components/ui/RiskGauge';
import { Watchlist } from '../components/watchlist/Watchlist';
import { useStore } from '../store/useStore';
import { useGlobalShortcuts, useShortcutsHelp } from '../hooks/useKeyboardShortcuts';
import { useToast } from '../components/ui/Toast';
import type { Stock, Prediction, RiskMetrics } from '../types';
import { formatPrice, formatChange, formatPercent, getChangeColor, cn, formatVolume } from '../lib/utils';
import { MetricRow } from '../components/ui/MetricRow';

export function Dashboard() {
  const { timeRange, setTimeRange } = useStore();
  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const { addToast } = useToast();
  const shortcuts = useShortcutsHelp();

  useGlobalShortcuts();

  // Show welcome toast on first load
  useEffect(() => {
    const hasVisited = localStorage.getItem('dashboard-visited');
    if (!hasVisited) {
      addToast({
        type: 'info',
        title: 'Welcome!',
        message: 'Press Ctrl+K to search, Ctrl+B to toggle sidebar, Ctrl+1-6 for time ranges',
        duration: 6000,
      });
      localStorage.setItem('dashboard-visited', 'true');
    }
  }, [addToast]);

  // Fetch data
  const { data: stocks, isLoading: stocksLoading } = useQuery({
    queryKey: ['stocks'],
    queryFn: stocksApi.list,
    refetchInterval: 30000,
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['history', selectedSymbol, timeRange],
    queryFn: () => stocksApi.history(selectedSymbol, getDaysFromRange(timeRange)),
    enabled: !!selectedSymbol,
    refetchInterval: 60000,
  });

  const { data: quote } = useQuery({
    queryKey: ['quote', selectedSymbol],
    queryFn: () => stocksApi.quote(selectedSymbol),
    enabled: !!selectedSymbol,
    refetchInterval: 5000,
  });

  const { data: prediction } = useQuery({
    queryKey: ['prediction', selectedSymbol],
    queryFn: () => predictionsApi.get(selectedSymbol),
    enabled: !!selectedSymbol,
    refetchInterval: 300000,
  });

  const { data: risk } = useQuery({
    queryKey: ['risk', selectedSymbol],
    queryFn: () => riskApi.get(selectedSymbol),
    enabled: !!selectedSymbol,
    refetchInterval: 300000,
  });

  return (
    <div className="min-h-screen bg-slate-950 dark">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-sm border-b border-slate-800">
        <div className="max-w-full mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <span className="text-green-400">📈</span>
              Stock Market Dashboard
            </h1>
          </div>

          {/* Symbol Selector */}
          <div className="flex items-center gap-2 hidden sm:flex">
            <select
              value={selectedSymbol}
              onChange={e => setSelectedSymbol(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-green-500/50 appearance-none bg-no-repeat bg-right pr-8"
              style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 fill=%22none%22 viewBox=%220 0 24 24%22 stroke=%22%2394a3b8%22%3E%3Cpath stroke-linecap=%22round%22 stroke-linejoin=%22round%22 stroke-width=%222%22 d=%22M19 9l-7 7-7-7%22/%3E%3C/svg%3E")', backgroundSize: '1.5rem' }}
            >
              {stocks?.map(s => (
                <option key={s.symbol} value={s.symbol}>
                  {s.symbol} — {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Time Range */}
          <div className="hidden md:flex items-center gap-1 bg-slate-800/50 rounded-lg p-1">
            {(['1D', '1W', '1M', '3M', '1Y'] as const).map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                  timeRange === range
                    ? 'bg-green-500/20 text-green-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-700/50'
                )}
              >
                {range}
              </button>
            ))}
          </div>

          {/* Refresh button */}
          <button
            onClick={() => window.location.reload()}
            className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 hover:text-slate-100 transition-colors"
            title="Refresh data"
          >
            <RefreshCw className="w-5 h-5" />
          </button>

          {/* Keyboard shortcuts help */}
          <button
            onClick={() => {
              addToast({
                type: 'info',
                title: 'Keyboard Shortcuts',
                message: shortcuts.map(s => `${s.keys}: ${s.description}`).join('\n'),
                duration: 8000,
              });
            }}
            className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 hover:text-slate-100 transition-colors"
            title="Keyboard shortcuts (Ctrl+?)"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - Watchlist (Always visible) */}
        <aside className="w-72 bg-slate-950 border-r border-slate-800 lg:static lg:translate-x-0 shrink-0">
          <Watchlist />
        </aside>

        {/* Main Content */}
        <main className="flex-1 lg:ml-0 p-4 lg:p-6 space-y-6">
          {/* Top Row: Quote + Prediction + Risk */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Current Quote */}
            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Current Quote</p>
                  <p className="text-sm text-slate-400">{selectedSymbol}</p>
                </div>
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" title="Live" />
              </div>

              <PriceTicker
                symbol={selectedSymbol}
                initialQuote={quote}
                showChange
              />

              <div className="mt-4 space-y-3">
                <MetricRow label="Open" value={quote?.open ? formatPrice(quote.open) : '—'} />
                <MetricRow label="High" value={quote?.high ? formatPrice(quote.high) : '—'} />
                <MetricRow label="Low" value={quote?.low ? formatPrice(quote.low) : '—'} />
                <MetricRow label="Volume" value={quote?.volume ? formatVolume(quote.volume) : '—'} />
              </div>
            </div>

            {/* Prediction Card */}
            <div className="md:col-span-1">
              <PredictionCard prediction={prediction ?? null} loading={!prediction && !historyLoading} />
            </div>

            {/* Risk Gauge */}
            <div className="md:col-span-1">
              <RiskGauge risk={risk ?? null} size={140} showDetails={true} />
            </div>
          </div>

          {/* Chart */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-semibold text-slate-100">
                {selectedSymbol} Price Chart
              </h2>
            </div>

            <div className="p-4" style={{ height: 500 }}>
              {historyLoading ? (
                <div className="flex items-center justify-center h-full text-slate-500">
                  Loading chart...
                </div>
              ) : history?.data.length ? (
                <StockChart
                  data={history.data}
                  symbol={selectedSymbol}
                  height={450}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500">
                  No data available for {selectedSymbol}
                </div>
              )}
            </div>
          </div>

          {/* Market Overview */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
            <h2 className="text-lg font-semibold text-slate-100 mb-4">Market Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MarketStat
                label="Advancers"
                value="1,234"
                change="+2.1%"
                positive
                icon={TrendingUp}
              />
              <MarketStat
                label="Decliners"
                value="987"
                change="-1.3%"
                positive={false}
                icon={TrendingDown}
              />
              <MarketStat
                label="Unchanged"
                value="234"
                change="0.0%"
                icon={BarChart3}
              />
              <MarketStat
                label="Volume"
                value="12.5B"
                change="+5.2%"
                positive
                icon={Zap}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-800/50 rounded-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="font-mono font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function MarketStat({
  label,
  value,
  change,
  positive = true,
  icon: Icon,
}: {
  label: string;
  value: string;
  change: string;
  positive?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="bg-slate-800/50 border border-slate-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <Icon className="w-5 h-5 text-slate-400" />
        <span className="text-xs font-medium text-green-400">{change}</span>
      </div>
      <p className="text-2xl font-bold font-mono text-slate-100">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function getDaysFromRange(range: string): number {
  switch (range) {
    case '1D': return 1;
    case '1W': return 7;
    case '1M': return 30;
    case '3M': return 90;
    case '1Y': return 365;
    case 'ALL': return 3650;
    default: return 30;
  }
}