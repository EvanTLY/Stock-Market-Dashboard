/** Main App Component with Routing */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Dashboard } from './pages/Dashboard';
import { StockDetail } from './pages/StockDetail';
import { Settings } from './pages/Settings';
import { useStore } from './store/useStore';
import { applyDarkMode } from './store/useStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ui/Toast';
import './index.css';

// Create query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Initialize dark mode on app load
const storedDarkMode = localStorage.getItem('stock-dashboard-store');
if (storedDarkMode) {
  try {
    const parsed = JSON.parse(storedDarkMode);
    if (parsed.state?.darkMode) {
      applyDarkMode(true);
    }
  } catch (e) {
    // Ignore parse errors
  }
}

function AppRoutes() {
  const { darkMode } = useStore();

  // Apply dark mode class when it changes
  useEffect(() => {
    applyDarkMode(darkMode);
  }, [darkMode]);

  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/stock/:symbol" element={<StockDetail />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <div className="min-h-screen bg-slate-950 dark">
              <AppRoutes />
            </div>
          </ErrorBoundary>
          <ReactQueryDevtools initialIsOpen={false} />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

import { useEffect } from 'react';

export default App;