/** Risk Gauge Component with circular progress */

import type { RiskMetrics } from '../../types';
import { getRiskLevelColor, cn } from '../../lib/utils';

interface RiskGaugeProps {
  risk: RiskMetrics | null;
  size?: number;
  strokeWidth?: number;
  showDetails?: boolean;
  className?: string;
}

export function RiskGauge({
  risk,
  size = 160,
  strokeWidth = 12,
  showDetails = true,
  className,
}: RiskGaugeProps) {
  if (!risk) {
    return (
      <div className="flex items-center justify-center" style={{ width: size, height: size }}>
        <div className="text-center text-slate-500">
          <p className="font-medium">No risk data</p>
          <p className="text-xs text-slate-600 dark:text-slate-400">Run risk analysis</p>
        </div>
      </div>
    );
  }

  const { risk_score, risk_level, volatility, sharpe_ratio, max_drawdown, beta, var_95 } = risk;
  const score = Math.round(risk_score);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const levelColor = getRiskLevelColor(risk_level);

  return (
    <div className={cn('flex flex-col items-center', className)}>
      {/* Circular Gauge */}
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          <defs>
            <linearGradient id="riskGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="33%" stopColor="#eab308" />
              <stop offset="66%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            stroke="url(#riskGradient)"
            className="transition-all duration-1000 ease-out"
            style={{
              strokeDasharray: circumference,
              strokeDashoffset: offset,
            }}
          />
        </svg>

        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono font-bold text-3xl">{score}</span>
          <span className="font-medium uppercase tracking-wider text-sm">{risk_level}</span>
        </div>
      </div>

      {showDetails && (
        <div className="mt-6 w-full max-w-xs">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <RiskMetricLabel
              label="Volatility"
              value={`${(risk.volatility * 100).toFixed(1)}%`}
              description="Annualized"
            />
            <RiskMetricLabel
              label="VaR (95%)"
              value={`${(risk.var_95 * 100).toFixed(2)}%`}
              description="Daily max loss"
            />
            <RiskMetricLabel
              label="Sharpe Ratio"
              value={risk.sharpe_ratio.toFixed(2)}
              description="Risk-adjusted return"
            />
            <RiskMetricLabel
              label="Max Drawdown"
              value={`${(risk.max_drawdown * 100).toFixed(1)}%`}
              description="Peak to trough"
            />
            <RiskMetricLabel
              label="Beta"
              value={risk.beta.toFixed(2)}
              description="vs SPY"
            />
            <RiskMetricLabel
              label="Calmar"
              value={risk.calmar_ratio ? risk.calmar_ratio.toFixed(2) : '—'}
              description="Return / MaxDD"
            />
          </div>

          {/* Risk level badge */}
          <div className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-green-500/10 border border-green-500/20 text-green-400">
            Risk Level: {risk_level}
          </div>

          {risk.source && (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 text-center">
              Source: {risk.source === 'database' ? 'Cached' : 'Calculated'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface RiskMetricLabelProps {
  label: string;
  value: string;
  description: string;
}

function RiskMetricLabel({ label, value, description }: RiskMetricLabelProps) {
  return (
    <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="font-mono font-semibold text-slate-100">{value}</p>
      <p className="text-xs text-slate-600 dark:text-slate-400">{description}</p>
    </div>
  );
}

/** Compact risk indicator for watchlist */
interface RiskIndicatorProps {
  risk: RiskMetrics | null;
}

export function RiskIndicator({ risk }: RiskIndicatorProps) {
  if (!risk) return null;

  const scoreColor = risk.risk_score < 25 ? 'text-green-400' : 
                     risk.risk_score < 50 ? 'text-yellow-400' : 
                     risk.risk_score < 75 ? 'text-orange-400' : 'text-red-400';

  return (
    <span className="px-2 py-0.5 rounded text-xs font-bold flex items-center gap-1" style={{ color: scoreColor }}>
      {Math.round(risk.risk_score)} Risk
    </span>
  );
}