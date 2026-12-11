import { NavLink, Link } from 'react-router-dom';
import { CheckCircle2, Cpu, FilePlus2, RefreshCw, Zap } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';

export const PRIMARY_TABS = [
  { step: '1', label: 'Create Request', shortLabel: '1. Create', to: '/', end: true, icon: FilePlus2 },
  { step: '2', label: 'AI Evaluates', shortLabel: '2. Evaluate', to: '/evaluate', end: false, icon: Cpu },
  { step: '3', label: 'Review & Approve', shortLabel: '3. Approve', to: '/review', end: false, icon: CheckCircle2 },
];

export default function TopNav() {
  const {
    workflows,
    workflowsError,
    requestsError,
    requestsErrorStatus,
    vendorsError,
    inventoryError,
    quotationsError,
    refreshAll,
  } = useProcurement();

  const latestByRequest = new Map();
  for (const run of workflows) {
    if (!latestByRequest.has(run.requestId)) latestByRequest.set(run.requestId, run);
  }
  const pendingApprovalCount = Array.from(latestByRequest.values()).filter(
    (run) => run.status === 'awaiting_human_approval'
  ).length;

  const hasApiError = Boolean(
    requestsError || vendorsError || inventoryError || quotationsError || workflowsError
  );

  const statusLabel =
    requestsErrorStatus === 500 ? 'API 500' : hasApiError ? 'Degraded' : 'Connected';

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#06070A]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-[#2DD4BF]"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#06070A] shadow-[0_0_18px_rgba(45,212,191,0.22)]">
            <Zap className="h-4 w-4 stroke-[2.5]" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white">
            ProcurePilot
          </span>
        </Link>

        {/* Desktop 3-Tab Workflow Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 md:flex">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    isActive
                      ? 'border-[#2DD4BF]/45 bg-[#2DD4BF]/12 text-white shadow-[0_0_18px_rgba(45,212,191,0.14)]'
                      : 'border-transparent text-slate-400 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#2DD4BF] text-[#06070A]'
                          : 'border border-white/[0.12] bg-[#0D0F14] text-slate-400'
                      }`}
                    >
                      {tab.step}
                    </span>
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        isActive
                          ? 'text-[#2DD4BF]'
                          : tab.step === '2'
                          ? 'text-[#A78BFA]/85'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.step === '3' && !workflowsError && pendingApprovalCount > 0 && (
                      <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-amber-300 tabular-nums">
                        {pendingApprovalCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Minimal Connection Status */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold ${
              hasApiError
                ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
                : 'border-white/[0.08] bg-[#0D0F14] text-slate-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasApiError ? 'bg-amber-400' : 'bg-[#2DD4BF] status-glow-teal'
              }`}
            />
            <span>{statusLabel}</span>
          </div>
          {hasApiError && (
            <button
              type="button"
              onClick={() => refreshAll()}
              aria-label="Retry API connection"
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-200 transition hover:bg-amber-400/20"
            >
              <RefreshCw className="h-3 w-3" />
              <span className="hidden sm:inline">Retry</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile 3-Tab Bar */}
      <nav
        aria-label="Primary navigation mobile"
        className="grid grid-cols-3 gap-1 border-t border-white/[0.06] bg-[#06070A] px-2.5 py-2 md:hidden"
      >
        {PRIMARY_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            aria-label={tab.label}
            className={({ isActive }) =>
              `flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                isActive
                  ? 'border-[#2DD4BF]/45 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`
            }
          >
            <span className="truncate">{tab.shortLabel}</span>
            {tab.step === '3' && !workflowsError && pendingApprovalCount > 0 && (
              <span className="rounded-full bg-amber-400/20 px-1 font-mono text-[9px] font-bold text-amber-300">
                {pendingApprovalCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
