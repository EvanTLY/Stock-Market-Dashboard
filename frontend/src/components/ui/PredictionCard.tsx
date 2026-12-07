/** AI Prediction Card Component */

import type { Prediction } from '../../types';
import { formatPercent, getSignalColor, getSignalIcon, cn, formatDate } from '../../lib/utils';

interface PredictionCardProps {
  prediction: Prediction | null;
  loading?: boolean;
  className?: string;
}

export function PredictionCard({ prediction, loading, className }: PredictionCardProps) {
  if (loading) {
    return (
      <div className={cn('p-5 rounded-xl bg-slate-800/50 border border-slate-700 animate-pulse', className)}>
        <div className="h-4 w-1/3 bg-slate-700 rounded mb-4" />
        <div className="h-8 w-1/2 bg-slate-700 rounded mb-4" />
        <div className="h-6 w-3/4 bg-slate-700 rounded" />
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className={cn('p-5 rounded-xl bg-slate-800/50 border border-slate-700 text-center', className)}>
        <p className="text-slate-500">No prediction available</p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Train model to generate predictions
        </p>
      </div>
    );
  }

  const signalColor = getSignalColor(prediction.signal);
  const signalIcon = getSignalIcon(prediction.signal);
  const confidencePercent = Math.round(prediction.confidence * 100);
  const probUp = prediction.prob_up ?? (prediction.signal === 'BUY' ? prediction.confidence : 1 - prediction.confidence);
  const probDown = prediction.prob_down ?? 1 - probUp;

  return (
    <div className={cn('p-5 rounded-xl border', signalColor, className)}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
            AI Prediction ({prediction.model_version})
          </p>
          <p className="text-sm text-slate-400">
            {formatDate(prediction.prediction_date)} • 5-day horizon
          </p>
        </div>
        <span className={cn('px-3 py-1 rounded-full text-sm font-bold flex items-center gap-1', signalColor)}>
          {signalIcon} {prediction.signal}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="text-center p-3 rounded-lg bg-slate-800/50">
          <p className="text-2xl font-bold font-mono text-green-400">
            {formatPercent(probUp)}
          </p>
          <p className="text-xs text-slate-500">Probability Up</p>
        </div>
        <div className="text-center p-3 rounded-lg bg-slate-800/50">
          <p className="text-2xl font-bold font-mono text-slate-100">
            {confidencePercent}%
          </p>
          <p className="text-xs text-slate-500">Confidence</p>
        </div>
        <div className="text-center p-3 rounded-lg bg-slate-800/50">
          <p className="text-2xl font-bold font-mono text-red-400">
            {formatPercent(probDown)}
          </p>
          <p className="text-xs text-slate-500">Probability Down</p>
        </div>
      </div>

      {/* Confidence bar */}
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-green-500 to-red-500 transition-all duration-500"
          style={{ width: `${probUp * 100}%` }}
        />
      </div>

      <div className="flex justify-between text-xs text-slate-500 mt-2">
        <span>Down</span>
        <span>Up</span>
      </div>

      {prediction.source && (
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 text-center">
          Source: {prediction.source === 'database' ? 'Cached' : 'Generated'}
        </p>
      )}
    </div>
  );
}

/** Compact prediction badge for watchlist */
interface PredictionBadgeProps {
  prediction: Prediction | null;
}

export function PredictionBadge({ prediction }: PredictionBadgeProps) {
  if (!prediction) return null;

  const signalColor = getSignalColor(prediction.signal);
  const signalIcon = getSignalIcon(prediction.signal);

  return (
    <span className={cn('px-2 py-0.5 rounded text-xs font-bold flex items-center gap-1', signalColor)}>
      {signalIcon} {prediction.signal} {Math.round(prediction.confidence * 100)}%
    </span>
  );
}