/** Type definitions for the Stock Market Dashboard */

export interface Stock {
  symbol: string;
  name: string;
  sector: string | null;
  exchange: string | null;
  latest_price: number | null;
  latest_time: string | null;
  change?: number;
  change_percent?: number;
}

export interface PriceData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockHistory {
  symbol: string;
  data: PriceData[];
}

export interface Quote {
  symbol: string;
  price: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  time: string;
  change?: number;
  change_percent?: number;
}

export interface Prediction {
  symbol: string;
  predicted_return: number;
  signal: 'BUY' | 'SELL' | 'HOLD';
  confidence: number;
  model_version: string;
  prediction_date: string;
  prob_up?: number;
  prob_down?: number;
  source?: 'database' | 'generated';
}

export interface RiskMetrics {
  symbol: string;
  volatility: number;
  var_95: number;
  cvar_95?: number;
  sharpe_ratio: number;
  sortino_ratio?: number;
  max_drawdown: number;
  calmar_ratio?: number;
  beta: number;
  risk_score: number;
  risk_level: 'LOW' | 'MODERATE' | 'HIGH' | 'VERY HIGH';
  source?: 'database' | 'calculated';
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  price: number | null;
  change: number | null;
  change_percent: number | null;
}

export interface WebSocketTrade {
  type: 'trade';
  symbol: string;
  price: number;
  size: number;
  timestamp: number;
  conditions: number[];
}

export type TimeRange = '1D' | '1W' | '1M' | '3M' | '1Y';

export interface ChartDataPoint {
  time: number | string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}