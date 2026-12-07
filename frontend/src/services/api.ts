/** API service for communicating with the backend */

import axios from 'axios';
import type {
  Stock,
  StockHistory,
  Quote,
  Prediction,
  RiskMetrics,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth (if needed later)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const stocksApi = {
  /** Get all tracked stocks with latest prices */
  list: () => api.get<Stock[]>('/stocks').then(r => r.data),

  /** Get single stock metadata + latest price */
  get: (symbol: string) => api.get<Stock>(`/stocks/${symbol}`).then(r => r.data),

  /** Get historical OHLCV data */
  history: (symbol: string, days: number = 30) =>
    api.get<StockHistory>(`/stocks/${symbol}/history`, { params: { days } })
      .then(r => r.data),

  /** Get latest real-time quote */
  quote: (symbol: string) => api.get<Quote>(`/stocks/${symbol}/quote`).then(r => r.data),
};

export const predictionsApi = {
  /** Get prediction for a symbol */
  get: (symbol: string) => api.get<Prediction>(`/predictions/${symbol}`).then(r => r.data),

  /** Get all latest predictions */
  list: () => api.get<Prediction[]>('/predictions').then(r => r.data),

  /** Trigger fresh predictions for all symbols */
  refresh: () => api.post('/predictions/refresh').then(r => r.data),
};

export const riskApi = {
  /** Get risk metrics for a symbol */
  get: (symbol: string) => api.get<RiskMetrics>(`/risk/${symbol}`).then(r => r.data),

  /** Get all risk scores */
  list: () => api.get<RiskMetrics[]>('/risk').then(r => r.data),

  /** Trigger fresh risk calculation */
  refresh: () => api.post('/risk/refresh').then(r => r.data),
};

export const healthApi = {
  check: () => api.get<{ status: string }>('/health').then(r => r.data),
};

export default api;