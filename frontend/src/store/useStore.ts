/** Global state management with Zustand */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Stock, Prediction, RiskMetrics, WatchlistItem } from '../types';

interface AppState {
  // Theme
  darkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (enabled: boolean) => void;

  // Watchlist
  watchlist: WatchlistItem[];
  addToWatchlist: (item: WatchlistItem) => void;
  removeFromWatchlist: (symbol: string) => void;
  reorderWatchlist: (items: WatchlistItem[]) => void;
  updateWatchlistPrices: (updates: Record<string, { price: number; change: number; changePercent: number }>) => void;

  // Selected stock for detail view
  selectedSymbol: string | null;
  setSelectedSymbol: (symbol: string | null) => void;

  // Cached data
  stocksCache: Map<string, Stock>;
  predictionsCache: Map<string, Prediction>;
  riskCache: Map<string, RiskMetrics>;
  setStock: (symbol: string, stock: Stock) => void;
  setPrediction: (symbol: string, prediction: Prediction) => void;
  setRisk: (symbol: string, risk: RiskMetrics) => void;
  getStock: (symbol: string) => Stock | undefined;
  getPrediction: (symbol: string) => Prediction | undefined;
  getRisk: (symbol: string) => RiskMetrics | undefined;

  // UI state
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Time range for charts
  timeRange: '1D' | '1W' | '1M' | '3M' | '1Y';
  setTimeRange: (range: '1D' | '1W' | '1M' | '3M' | '1Y') => void;

  // Loading states
  loading: Record<string, boolean>;
  setLoading: (key: string, loading: boolean) => void;
}

const defaultWatchlist: WatchlistItem[] = [
  { symbol: 'AAPL', name: 'Apple Inc.', price: null, change: null, change_percent: null },
  { symbol: 'MSFT', name: 'Microsoft Corp.', price: null, change: null, change_percent: null },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', price: null, change: null, change_percent: null },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: null, change: null, change_percent: null },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', price: null, change: null, change_percent: null },
];

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Theme
      darkMode: true,
      toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
      setDarkMode: (enabled) => set({ darkMode: enabled }),

      // Watchlist
      watchlist: defaultWatchlist,
      addToWatchlist: (item) =>
        set((state) => ({
          watchlist: state.watchlist.some(w => w.symbol === item.symbol)
            ? state.watchlist
            : [...state.watchlist, item],
        })),
      removeFromWatchlist: (symbol) =>
        set((state) => ({
          watchlist: state.watchlist.filter(w => w.symbol !== symbol),
        })),
      reorderWatchlist: (items) => set({ watchlist: items }),
      updateWatchlistPrices: (updates) =>
        set((state) => ({
          watchlist: state.watchlist.map(w => {
            const update = updates[w.symbol];
            if (!update) return w;
            return {
              ...w,
              price: update.price,
              change: update.change,
              change_percent: update.changePercent,
            };
          }),
        })),

      // Selected symbol
      selectedSymbol: null,
      setSelectedSymbol: (symbol) => set({ selectedSymbol: symbol }),

      // Caches
      stocksCache: new Map(),
      predictionsCache: new Map(),
      riskCache: new Map(),
      setStock: (symbol, stock) =>
        set((state) => ({
          stocksCache: new Map(state.stocksCache).set(symbol, stock),
        })),
      setPrediction: (symbol, prediction) =>
        set((state) => ({
          predictionsCache: new Map(state.predictionsCache).set(symbol, prediction),
        })),
      setRisk: (symbol, risk) =>
        set((state) => ({
          riskCache: new Map(state.riskCache).set(symbol, risk),
        })),
      getStock: (symbol) => get().stocksCache.get(symbol),
      getPrediction: (symbol) => get().predictionsCache.get(symbol),
      getRisk: (symbol) => get().riskCache.get(symbol),

      // UI
      sidebarOpen: true,
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      // Time range
      timeRange: '1M',
      setTimeRange: (range) => set({ timeRange: range }),

      // Loading
      loading: {},
      setLoading: (key, loading) =>
        set((state) => ({
          loading: { ...state.loading, [key]: loading },
        })),
    }),
    {
      name: 'stock-dashboard-store',
      partialize: (state) => ({
        darkMode: state.darkMode,
        watchlist: state.watchlist,
        sidebarOpen: state.sidebarOpen,
        timeRange: state.timeRange,
      }),
    }
  )
);

// Helper to apply dark mode class to document
export const applyDarkMode = (enabled: boolean) => {
  if (enabled) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
};