/** Skeleton loading components */

import { cn } from '../../lib/utils';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export function Skeleton({ className, variant = 'text', width, height, ...props }: SkeletonProps) {
  const baseStyles = 'animate-pulse bg-slate-700/50 rounded';
  
  const variantStyles = {
    text: 'h-4 w-full',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  return (
    <div
      className={cn(baseStyles, variantStyles[variant], className)}
      style={{
        width: width ?? (variant === 'circular' ? 40 : undefined),
        height: height ?? (variant === 'text' ? 16 : variant === 'circular' ? 40 : 120),
      }}
      {...props}
    />
  );
}

export function SkeletonText({ lines = 3, className, ...props }: { lines?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)} {...props}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} variant="text" width={i === lines - 1 ? '60%' : '100%'} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className, ...props }: { className?: string }) {
  return (
    <div className={cn('bg-slate-800/50 border border-slate-800 rounded-xl p-5 space-y-4', className)} {...props}>
      <Skeleton variant="text" width="30%" />
      <Skeleton variant="rectangular" height={200} />
      <div className="grid grid-cols-3 gap-4">
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" />
      </div>
    </div>
  );
}

export function SkeletonChart({ height = 400, className, ...props }: { height?: number; className?: string }) {
  return (
    <div className={cn('bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden', className)} {...props}>
      <div style={{ height }} className="flex items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-slate-500">
          <div className="w-8 h-8 border-4 border-slate-700 border-t-green-500 rounded-full animate-spin" />
          <span className="text-sm">Loading chart...</span>
        </div>
      </div>
    </div>
  );
}

export function SkeletonWatchlist({ items = 5, className, ...props }: { items?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg animate-pulse">
          <Skeleton variant="circular" />
          <div className="flex-1 space-y-2">
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="60%" />
          </div>
          <Skeleton variant="text" width="80px" />
          <Skeleton variant="text" width="80px" />
          <Skeleton variant="circular" width={32} height={32} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonStat({ className, ...props }: { className?: string }) {
  return (
    <div className={cn('bg-slate-800/50 rounded-lg p-3', className)} {...props}>
      <Skeleton variant="text" width="30%" />
      <Skeleton variant="text" width="50%" />
    </div>
  );
}