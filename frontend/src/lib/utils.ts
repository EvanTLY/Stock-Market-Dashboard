/** Utility functions */

import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatPrice(price: number | null | undefined, decimals = 2): string {
  if (price === null || price === undefined || isNaN(price)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(price);
}

export function formatChange(change: number | null | undefined, showSign = true): string {
  if (change === null || change === undefined || isNaN(change)) return '—';
  const prefix = showSign && change > 0 ? '+' : '';
  return `${prefix}${change.toFixed(2)}`;
}

export function formatPercent(percent: number | null | undefined, showSign = true): string {
  if (percent === null || percent === undefined || isNaN(percent)) return '—';
  const prefix = showSign && percent > 0 ? '+' : '';
  return `${prefix}${percent.toFixed(2)}%`;
}

export function formatVolume(volume: number | null | undefined): string {
  if (!volume || volume === 0) return '—';
  if (volume >= 1e9) return `${(volume / 1e9).toFixed(1)}B`;
  if (volume >= 1e6) return `${(volume / 1e6).toFixed(1)}M`;
  if (volume >= 1e3) return `${(volume / 1e3).toFixed(1)}K`;
  return volume.toString();
}

export function formatMarketCap(marketCap: number | null | undefined): string {
  if (!marketCap) return '—';
  if (marketCap >= 1e12) return `$${(marketCap / 1e12).toFixed(1)}T`;
  if (marketCap >= 1e9) return `$${(marketCap / 1e9).toFixed(1)}B`;
  if (marketCap >= 1e6) return `$${(marketCap / 1e6).toFixed(1)}M`;
  return `$${marketCap.toFixed(0)}`;
}

export function formatTimestamp(timestamp: string | number | Date): string {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatDate(timestamp: string | number | Date): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getChangeColor(change: number | null | undefined): string {
  if (!change || change === 0) return 'text-slate-400 dark:text-slate-500';
  return change > 0 ? 'text-green-400' : 'text-red-400';
}

export function getChangeBgColor(change: number | null | undefined): string {
  if (!change || change === 0) return 'bg-slate-800/50';
  return change > 0 ? 'bg-green-500/10' : 'bg-red-500/10';
}

export function getSignalColor(signal: string): string {
  switch (signal) {
    case 'BUY':
      return 'text-green-400 bg-green-500/10 border-green-500/20';
    case 'SELL':
      return 'text-red-400 bg-red-500/10 border-red-500/20';
    case 'HOLD':
    default:
      return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
  }
}

export function getSignalIcon(signal: string): string {
  switch (signal) {
    case 'BUY':
      return '↗';
    case 'SELL':
      return '↘';
    case 'HOLD':
    default:
      return '→';
  }
}

export function getRiskLevelColor(level: string): string {
  switch (level) {
    case 'LOW':
      return 'text-green-400 bg-green-500/10 border-green-500/20';
    case 'MODERATE':
      return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
    case 'HIGH':
      return 'text-orange-400 bg-orange-500/10 border-orange-500/20';
    case 'VERY HIGH':
      return 'text-red-400 bg-red-500/10 border-red-500/20';
    default:
      return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
  }
}

export function getRiskScoreColor(score: number): string {
  if (score < 25) return 'text-green-400';
  if (score < 50) return 'text-yellow-400';
  if (score < 75) return 'text-orange-400';
  return 'text-red-400';
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}