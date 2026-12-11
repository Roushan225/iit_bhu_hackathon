import { AlertTriangle, RefreshCw } from 'lucide-react';
import { EmptyQueueIllustration } from './Illustrations';

export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3.5 p-6" role="status" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4">
          <div className="pp-skeleton-bar h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="pp-skeleton-bar h-3.5 w-2/3 rounded-full" />
            <div className="pp-skeleton-bar h-2.5 w-1/3 rounded-full opacity-75" />
          </div>
          <div className="pp-skeleton-bar h-6 w-20 shrink-0 rounded-full opacity-80" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading page">
      <div className="rounded-[20px] border border-[#E6E8F2] bg-white p-6 shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
        <div className="pp-skeleton-bar h-3 w-24 rounded-full" />
        <div className="pp-skeleton-bar mt-3 h-7 w-64 rounded-lg" />
        <div className="pp-skeleton-bar mt-2.5 h-3.5 w-96 max-w-full rounded-full opacity-75" />
      </div>
      <div className="rounded-[18px] border border-[#E6E8F2] bg-white shadow-[0_4px_20px_rgba(30,27,75,0.04)]">
        <LoadingSkeleton rows={4} />
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon ? (
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F3F0FF] to-[#EEF2FF] text-[#5B21B6] shadow-[0_6px_18px_rgba(91,33,182,0.08)]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      ) : (
        <EmptyQueueIllustration className="h-16 w-16" />
      )}
      <h3 className="font-display mt-4 text-sm font-bold text-[#1E1B4B]">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  title = 'Unable to load data',
  message = 'An unexpected error occurred while fetching procurement records.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50/90 to-white p-4 shadow-[0_4px_14px_rgba(190,18,60,0.05)] sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-rose-900">{title}</h4>
          <p className="mt-0.5 text-xs leading-relaxed text-rose-700">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-rose-50 active:translate-y-0 motion-reduce:hover:translate-y-0"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
