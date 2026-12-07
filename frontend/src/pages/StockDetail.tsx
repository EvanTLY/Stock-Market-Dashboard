/** Stock Detail Page */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, TrendingUp, TrendingDown, BarChart3, Zap, ExternalLink, HelpCircle } from 'lucide-react';
import { stocksApi, predictionsApi, riskApi } from '../services/api';
import { StockChart } from '../components/charts/StockChart';
import { PriceTicker } from '../components/ui/PriceTicker';
import { PredictionCard } from '../components/ui/PredictionCard';
import { RiskGauge } from '../components/ui/RiskGauge';
import { useStore } from '../store/useStore';
import { useStockDetailShortcuts, useShortcutsHelp } from '../hooks/useKeyboardShortcuts';
import { useToast } from '../components/ui/Toast';
import type { Stock, Prediction, RiskMetrics } from '../types';
import { formatPrice, formatChange, formatPercent, formatVolume, formatDate, getChangeColor } from '../lib/utils';

export function StockDetail() {
  const { symbol } = useParams<{ symbol: string }>();
  const navigate = useNavigate();
  const { timeRange, setTimeRange } = useStore();
  const { addToast } = useToast();
  const shortcuts = useShortcutsHelp();

  useStockDetailShortcuts(symbol);

  // Show welcome toast on first visit
  useEffect(() => {
    const key = `stock-detail-visited-${symbol}`;
    if (!localStorage.getItem(key)) {
      addToast({
        type: 'info',
        title: 'Stock Detail',
        message: 'Press ← to go back, R to refresh, Ctrl+1-6 for time ranges',
        duration: 6000,
      });
      localStorage.setItem(key, 'true');
    }
  }, [symbol, addToast]);

  const { data: stock, isLoading: stockLoading } = useQuery({
    queryKey: ['stock', symbol],
    queryFn: () => stocksApi.get(symbol!),
    enabled: !!symbol,
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['history', symbol, timeRange],
    queryFn: () => stocksApi.history(symbol!, getDaysFromRange(timeRange)),
    enabled: !!symbol,
  });

  const { data: quote } = useQuery({
    queryKey: ['quote', symbol],
    queryFn: () => stocksApi.quote(symbol!),
    enabled: !!symbol,
    refetchInterval: 5000,
  });

  const { data: prediction } = useQuery({
    queryKey: ['prediction', symbol],
    queryFn: () => predictionsApi.get(symbol!),
    enabled: !!symbol,
    refetchInterval: 300000,
  });

  const { data: risk } = useQuery({
    queryKey: ['risk', symbol],
    queryFn: () => riskApi.get(symbol!),
    enabled: !!symbol,
    refetchInterval: 300000,
  });

  const days = getDaysFromRange(timeRange);

  if (stockLoading) {
    return <PageSkeleton />;
  }

  if (!stock) {
    return <NotFound symbol={symbol} onBack={() => navigate('/')} />;
  }

  const changeColor = getChangeColor(quote?.change_percent);
  const isPositive = (quote?.change_percent ?? 0) >= 0;

  return (
    <div className="min-h-screen bg-slate-950 dark">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-sm border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/')}
              className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 hover:text-slate-100"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs text-slate-500">{stock.exchange} • {stock.sector}</p>
              <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                <span className="font-mono text-green-400">{stock.symbol}</span>
                {stock.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-1 bg-slate-800/50 rounded-lg p-1">
              {(['1D', '1W', '1M', '3M', '1Y'] as const).map(range => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className="px-3 py-1.5 rounded-md text-sm font-medium transition-colors text-slate-400 hover:text-slate-100 hover:bg-slate-700/50"
                >
                  {range}
                </button>
              ))}
            </div>

            <a
              href={`https://finance.yahoo.com/quote/${symbol}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-400 hover:text-slate-100 transition-colors"
              title="View on Yahoo Finance"
            >
              <ExternalLink className="w-5 h-5" />
            </a>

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
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Hero Quote Section */}
        <section className="bg-slate-900/50 border border-slate-800 rounded-xl p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Main Quote */}
            <div className="md:col-span-2 bg-slate-800/50 rounded-xl p-6">
              <div className="flex items-baseline justify-between mb-4">
                <div>
                  <PriceTicker
                    symbol={stock.symbol}
                    initialQuote={quote}
                    showChange
                  />
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Last updated</p>
                  <p className="text-sm font-mono text-slate-400">
                    {quote ? formatDate(quote.time) : '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <DetailStat label="Open" value={quote?.open ? formatPrice(quote.open) : '—'} />
                <DetailStat label="High" value={quote?.high ? formatPrice(quote.high) : '—'} />
                <DetailStat label="Low" value={quote?.low ? formatPrice(quote.low) : '—'} />
                <DetailStat label="Volume" value={quote?.volume ? formatVolume(quote.volume) : '—'} />
                <DetailStat label="Prev Close" value={quote?.open ? formatPrice(quote.open) : '—'} />
                <DetailStat label="Change" value={quote?.change !== undefined ? formatChange(quote.change, true) : '—'} color={getChangeColor(quote?.change)} />
                <DetailStat label="Change %" value={quote?.change_percent !== undefined ? formatPercent(quote.change_percent, true) : '—'} color={getChangeColor(quote?.change_percent)} />
                <DetailStat label="Market Cap" value="—" />
              </div>
            </div>

            {/* Prediction & Risk */}
            <div className="space-y-4">
              <PredictionCard prediction={prediction ?? null} loading={!prediction} />
              <RiskGauge risk={risk ?? null} size={140} showDetails={true} />
            </div>
          </div>
        </section>

        {/* Chart Section */}
        <section className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-semibold text-slate-100">
              {stock.symbol} Price Chart ({timeRange})
            </h2>
          </div>

          <div className="p-4" style={{ height: 550 }}>
            {historyLoading ? (
              <div className="flex items-center justify-center h-full text-slate-500">
                Loading chart...
              </div>
            ) : history?.data.length ? (
              <StockChart
                data={history.data}
                symbol={symbol!}
                height={500}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500">
                No chart data available for {symbol}
              </div>
            )}
          </div>
        </section>

        {/* Detailed Metrics */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Technical Indicators"
            items={[
              { label: 'RSI (14)', value: '—', description: 'Relative Strength Index' },
              { label: 'MACD', value: '—', description: 'Moving Average Convergence' },
              { label: 'BB Position', value: '—', description: 'Bollinger Band Position' },
              { label: 'ATR (14)', value: '—', description: 'Average True Range' },
            ]}
          />
          <MetricCard
            title="Risk Metrics"
            items={risk ? [
              { label: 'Volatility (Ann.)', value: `${(risk.volatility * 100).toFixed(1)}%`, description: 'Annualized standard deviation' },
              { label: 'VaR 95%', value: `${(risk.var_95 * 100).toFixed(2)}%`, description: 'Value at Risk (1-day)' },
              { label: 'Sharpe Ratio', value: risk.sharpe_ratio.toFixed(2), description: 'Risk-adjusted return' },
              { label: 'Max Drawdown', value: `${(risk.max_drawdown * 100).toFixed(1)}%`, description: 'Peak to trough decline' },
              { label: 'Beta (vs SPY)', value: risk.beta.toFixed(2), description: 'Market correlation' },
              { label: 'Risk Score', value: `${Math.round(risk.risk_score)}/100`, description: `${risk.risk_level} risk` },
            ] : []}
          />
          <MetricCard
            title="Fundamentals"
            items={[
              { label: 'P/E Ratio', value: '—', description: 'Price to Earnings' },
              { label: 'EPS', value: '—', description: 'Earnings Per Share' },
              { label: 'Dividend Yield', value: '—', description: 'Annual dividend yield' },
              { label: 'Market Cap', value: '—', description: 'Total market value' },
            ]}
          />
          <MetricCard
            title="Prediction Details"
            items={prediction ? [
              { label: 'Signal', value: prediction.signal, description: `Confidence: ${Math.round(prediction.confidence * 100)}%` },
              { label: 'Probability Up', value: `${Math.round((prediction.prob_up ?? 0.5) * 100)}%`, description: '5-day horizon' },
              { label: 'Probability Down', value: `${Math.round((prediction.prob_down ?? 0.5) * 100)}%`, description: '5-day horizon' },
              { label: 'Predicted Return', value: `${(prediction.predicted_return * 100).toFixed(2)}%`, description: 'Expected 5-day return' },
              { label: 'Model Version', value: prediction.model_version, description: 'Last updated' },
              { label: 'Prediction Date', value: formatDate(prediction.prediction_date), description: 'When generated' },
            ] : []}
          />
        </section>
      </main>
    </div>
  );
}

function DetailStat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-slate-800/50 rounded-lg p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="font-mono font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function MetricCard({ title, items }: { title: string; items: { label: string; value: string; description: string }[] }) {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-100 mb-4">{title}</h3>
      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className="bg-slate-800/50 rounded-lg p-3">
            <p className="text-xs text-slate-500 mb-1">{item.label}</p>
            <p className="font-mono font-semibold text-slate-100">{item.value}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="h-8 w-1/4 bg-slate-800/50 rounded animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-32 bg-slate-800/50 rounded-xl animate-pulse" />
        ))}
      </div>
      <div className="h-96 bg-slate-800/50 rounded-xl animate-pulse" />
    </div>
  );
}

function NotFound({ symbol, onBack }: { symbol?: string; onBack: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 dark">
      <div className="text-center p-8">
        <svg className="w-24 h-24 text-slate-700 mx-auto mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h1 className="text-2xl font-bold text-slate-100 mb-2">Stock Not Found</h1>
        <p className="text-slate-500 mb-6">
          {symbol ? `No data available for ${symbol}` : 'Invalid stock symbol'}
        </p>
        <button
          onClick={onBack}
          className="px-6 py-2 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-lg font-medium transition-colors"
        >
          Back to Dashboard
        </button>
      </div>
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