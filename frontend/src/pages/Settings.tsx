/** Settings Page */

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Moon, Sun, Bell, Shield, Database, RotateCcw, Save, Loader2 } from 'lucide-react';
import { predictionsApi, riskApi } from '../services/api';
import { useStore } from '../store/useStore';
import { cn } from '../lib/utils';

export function Settings() {
  const { darkMode, setDarkMode, toggleDarkMode } = useStore();
  const [apiBase, setApiBase] = useState(
    localStorage.getItem('api_base') || 'http://localhost:8000/api'
  );
  const [wsBase, setWsBase] = useState(
    localStorage.getItem('ws_base') || 'ws://localhost:8000/ws'
  );
  const [notifications, setNotifications] = useState(
    JSON.parse(localStorage.getItem('notifications') || 'true')
  );
  const [autoRefresh, setAutoRefresh] = useState(
    JSON.parse(localStorage.getItem('auto_refresh') || 'true')
  );
  const [refreshInterval, setRefreshInterval] = useState(
    parseInt(localStorage.getItem('refresh_interval') || '30000', 10)
  );
  const [saved, setSaved] = useState(false);

  // Test connection
  const testConnection = useMutation({
    mutationFn: async (url: string) => {
      const res = await fetch(`${url}/health`);
      if (!res.ok) throw new Error('Connection failed');
      return res.json();
    },
    onSuccess: () => {
      showToast('Connection successful!', 'success');
    },
    onError: () => {
      showToast('Connection failed. Check URL and ensure backend is running.', 'error');
    },
  });

  const handleSave = () => {
    localStorage.setItem('api_base', apiBase);
    localStorage.setItem('ws_base', wsBase);
    localStorage.setItem('notifications', JSON.stringify(notifications));
    localStorage.setItem('auto_refresh', JSON.stringify(autoRefresh));
    localStorage.setItem('refresh_interval', refreshInterval.toString());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    showToast('Settings saved!', 'success');
  };

  const handleTestConnection = () => {
    testConnection.mutate(apiBase);
  };

  const handleRefreshPredictions = useMutation({
    mutationFn: predictionsApi.refresh,
    onSuccess: () => showToast('Predictions refreshed!', 'success'),
    onError: () => showToast('Failed to refresh predictions', 'error'),
  });

  const handleRefreshRisk = useMutation({
    mutationFn: riskApi.refresh,
    onSuccess: () => showToast('Risk scores recalculated!', 'success'),
    onError: () => showToast('Failed to recalculate risk', 'error'),
  });

  return (
    <div className="min-h-screen bg-slate-950 dark">
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-sm border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <span className="text-green-400">⚙️</span>
            Settings
          </h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Appearance */}
        <SettingsSection title="Appearance" icon={darkMode ? Moon : Sun}>
          <div className="space-y-4">
            <SettingRow
              label="Dark Mode"
              description="Toggle between light and dark theme"
            >
              <button
                onClick={toggleDarkMode}
                className="relative w-12 h-6 rounded-full transition-colors bg-green-500"
                role="switch"
                aria-checked={darkMode}
              >
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform translate-x-6" />
              </button>
            </SettingRow>
          </div>
        </SettingsSection>

        {/* API Configuration */}
        <SettingsSection title="API Configuration" icon={Database}>
          <div className="space-y-4">
            <SettingRow
              label="API Base URL"
              description="Backend REST API endpoint"
            >
              <input
                type="text"
                value={apiBase}
                onChange={e => setApiBase(e.target.value)}
                className="w-full md:w-96 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent font-mono text-sm"
              />
            </SettingRow>

            <SettingRow
              label="WebSocket URL"
              description="Real-time data streaming endpoint"
            >
              <input
                type="text"
                value={wsBase}
                onChange={e => setWsBase(e.target.value)}
                className="w-full md:w-96 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent font-mono text-sm"
              />
            </SettingRow>

            <SettingRow label="Actions">
              <div className="flex gap-2">
                <button
                  onClick={handleTestConnection}
                  disabled={testConnection.isPending}
                  className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {testConnection.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                  Test Connection
                </button>
                <button
                  onClick={handleSave}
                  disabled={saved}
                  className="px-4 py-2 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  {saved ? 'Saved!' : 'Save Settings'}
                </button>
              </div>
            </SettingRow>
          </div>
        </SettingsSection>

        {/* Notifications */}
        <SettingsSection title="Notifications" icon={Bell}>
          <div className="space-y-4">
            <SettingRow
              label="Enable Notifications"
              description="Receive alerts for price movements and predictions"
            >
              <button
                onClick={() => setNotifications(!notifications)}
                className="relative w-12 h-6 rounded-full transition-colors bg-green-500"
                role="switch"
                aria-checked={notifications}
              >
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform translate-x-6" />
              </button>
            </SettingRow>

            {notifications && (
              <SettingRow
                label="Auto Refresh Data"
                description="Automatically fetch latest data at interval"
              >
                <button
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  className="relative w-12 h-6 rounded-full transition-colors bg-green-500"
                  role="switch"
                  aria-checked={autoRefresh}
                >
                  <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform translate-x-6" />
                </button>
              </SettingRow>
            )}

            {autoRefresh && (
              <SettingRow
                label="Refresh Interval"
                description="How often to fetch new data (milliseconds)"
              >
                <select
                  value={refreshInterval}
                  onChange={e => setRefreshInterval(parseInt(e.target.value))}
                  className="w-full md:w-48 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent"
                >
                  <option value={10000}>10 seconds</option>
                  <option value={30000}>30 seconds</option>
                  <option value={60000}>1 minute</option>
                  <option value={300000}>5 minutes</option>
                  <option value={600000}>10 minutes</option>
                </select>
              </SettingRow>
            )}
          </div>
        </SettingsSection>

        {/* Data Management */}
        <SettingsSection title="Data Management" icon={RotateCcw}>
          <div className="space-y-4">
            <SettingRow
              label="Refresh Predictions"
              description="Generate fresh ML predictions for all symbols"
            >
              <button
                onClick={() => handleRefreshPredictions.mutate()}
                disabled={handleRefreshPredictions.isPending}
                className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {handleRefreshPredictions.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                Refresh Now
              </button>
            </SettingRow>

            <SettingRow
              label="Recalculate Risk Scores"
              description="Update risk metrics (VaR, Sharpe, MaxDD) for all symbols"
            >
              <button
                onClick={() => handleRefreshRisk.mutate()}
                disabled={handleRefreshRisk.isPending}
                className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {handleRefreshRisk.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Shield className="w-4 h-4" />
                )}
                Recalculate
              </button>
            </SettingRow>
          </div>
        </SettingsSection>

        {/* About */}
        <SettingsSection title="About" icon={Shield}>
          <div className="space-y-3 text-slate-400 text-sm">
            <p>Stock Market Dashboard v1.0.0</p>
            <p>Real-time data via Polygon.io</p>
            <p>ML Predictions with XGBoost</p>
            <p>Risk Analysis: VaR, Sharpe, Max Drawdown</p>
            <div className="pt-4 border-t border-slate-800 flex gap-4">
              <a href="https://github.com" target="_blank" rel="noopener" className="hover:text-green-400 transition-colors">GitHub</a>
              <a href="https://polygon.io" target="_blank" rel="noopener" className="hover:text-green-400 transition-colors">Polygon.io</a>
              <a href="https://xgboost.ai" target="_blank" rel="noopener" className="hover:text-green-400 transition-colors">XGBoost</a>
            </div>
          </div>
        </SettingsSection>
      </main>
    </div>
  );
}

function SettingsSection({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
      <div className="flex items-center gap-3 mb-5">
        <Icon className="w-5 h-5 text-green-400" />
        <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-100">{label}</p>
        {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

function showToast(message: string, type: 'success' | 'error') {
  // Simple toast implementation
  const toast = document.createElement('div');
  toast.className = `fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all ${
    type === 'success'
      ? 'bg-green-500/90 text-white'
      : 'bg-red-500/90 text-white'
  }`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}