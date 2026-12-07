/** Metric row component for displaying label/value pairs */

import { cn } from '../../lib/utils';

interface MetricRowProps {
  label: string;
  value: string;
  className?: string;
}

export function MetricRow({ label, value, className }: MetricRowProps) {
  return (
    <div className={cn('flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700/50', className)}>
      <span className="text-sm font-medium text-slate-400">{label}</span>
      <span className="font-mono font-semibold text-slate-100 text-right">{value}</span>
    </div>
  );
}