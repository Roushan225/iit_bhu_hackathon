import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3.5 p-6" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 animate-pulse">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-white/[0.06]" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 rounded-full bg-white/[0.06]" />
            <div className="h-2.5 w-1/3 rounded-full bg-white/[0.04]" />
          </div>
          <div className="h-6 w-20 shrink-0 rounded-full bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-[#06070A] text-[#2DD4BF]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-display mt-3.5 text-sm font-bold text-white">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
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
      className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/[0.08] p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-rose-200">{title}</h4>
          <p className="mt-0.5 text-xs text-rose-300/90">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-[#06070A] px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
