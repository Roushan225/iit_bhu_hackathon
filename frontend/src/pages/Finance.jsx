import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CreditCard, RefreshCw, Search, Wallet } from 'lucide-react';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import Badge from '../components/common/Badge';
import { Card, StatCard } from '../components/common/Card';
import { TextInput } from '../components/common/FormControls';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

const BUDGET_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'within_budget', label: 'Within Budget' },
  { key: 'over_budget', label: 'Over Budget' },
  { key: 'unavailable', label: 'Unavailable' },
];

export default function Finance() {
  const { workflows, loading, error, load } = useWorkflowHistory();
  const [search, setSearch] = useState('');
  const [budgetFilter, setBudgetFilter] = useState('All');

  const reports = useMemo(
    () =>
      workflows
        .filter((item) => item.response?.finance)
        .map((item) => ({
          id: item.workflowId,
          request: item.response.purchase_request_id || item.requestId,
          finance: item.response.finance,
        })),
    [workflows]
  );

  const withinBudgetCount = useMemo(
    () => reports.filter((r) => r.finance.budget?.status === 'within_budget').length,
    [reports]
  );
  const warningCount = useMemo(
    () => reports.reduce((acc, r) => acc + (r.finance.warnings?.length || 0), 0),
    [reports]
  );

  const filterCounts = useMemo(() => {
    const counts = { All: reports.length };
    for (const r of reports) {
      const st = r.finance.budget?.status || 'unavailable';
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter(({ id, request, finance }) => {
      const st = finance.budget?.status || 'unavailable';
      const matchesStatus = budgetFilter === 'All' || st === budgetFilter;
      const matchesSearch =
        !q ||
        String(id).toLowerCase().includes(q) ||
        String(request).toLowerCase().includes(q) ||
        String(finance.lowest_cost_vendor || '').toLowerCase().includes(q) ||
        (finance.quotes || []).some((quote) => String(quote.vendor_name || '').toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [reports, search, budgetFilter]);

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#A78BFA]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#A78BFA]" />
            FINANCIAL VERIFICATION
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Finance Guard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Budget utilization and landed-cost discrepancy checks from saved procurement evaluations.
          </p>
        </div>
        <button
          onClick={load}
          type="button"
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Financial Audits"
          value={loading ? '…' : error ? 'Unavailable' : reports.length}
          subtitle="Evaluated request budgets"
          icon={Wallet}
          accent="teal"
        />
        <StatCard
          title="Within Budget"
          value={loading ? '…' : error ? 'Unavailable' : withinBudgetCount}
          subtitle="Cleared budget ceiling"
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Finance Warnings"
          value={loading ? '…' : error ? 'Unavailable' : warningCount}
          subtitle="Discrepancies or alerts"
          icon={AlertTriangle}
          accent="amber"
        />
      </div>

      {error && <ErrorBanner title="Finance load failed" message={error} onRetry={load} />}

      {!error && !loading && reports.length > 0 && (
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <TextInput
                placeholder="Search PR, workflow, vendor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="py-2 pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {BUDGET_FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBudgetFilter(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    budgetFilter === key
                      ? 'bg-[#2DD4BF] text-[#06070A]'
                      : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                  }`}
                >
                  {label} ({filterCounts[key] || 0})
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-400">
            Showing {filteredReports.length} of {reports.length} financial audit(s)
          </p>
        </Card>
      )}

      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <LoadingSkeleton rows={4} />
        </div>
      ) : error ? null : reports.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <EmptyState
            icon={CreditCard}
            title="No finance evaluations saved yet"
            description="Run a procurement workflow in AI Workspace to populate budget and quote calculations."
          />
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <EmptyState
            icon={CreditCard}
            title="No finance audits match your filters"
            description="Clear your search query or select a different budget status filter."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setBudgetFilter('All');
                }}
                className="rounded-xl border border-white/[0.1] bg-[#06070A] px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] hover:border-[#2DD4BF]/40"
              >
                Reset Filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          {filteredReports.map(({ id, request, finance }) => {
            const budgetStatus = finance.budget?.status || 'unavailable';
            const isOk = budgetStatus === 'within_budget';
            const isOver = budgetStatus === 'over_budget';

            return (
              <article key={id} className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
                  <div className="flex items-center gap-3">
                    <Link
                      className="font-display text-base font-bold text-[#2DD4BF] hover:underline"
                      to={'/ai-workspace?request=' + encodeURIComponent(request)}
                    >
                      Request {request}
                    </Link>
                    <Badge variant={isOk ? 'teal' : isOver ? 'rose' : 'amber'} dot>
                      {budgetStatus.replaceAll('_', ' ')}
                    </Badge>
                  </div>
                  <span className="font-mono text-xs text-slate-400">{id}</span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <Metric label="Budget status" value={budgetStatus.replaceAll('_', ' ')} />
                  <Metric
                    label="Remaining budget"
                    value={
                      finance.budget?.remaining_amount != null
                        ? formatCurrency(finance.budget.remaining_amount, false, finance.budget.currency)
                        : 'Unavailable'
                    }
                  />
                  <Metric label="Lowest cost vendor" value={finance.lowest_cost_vendor || 'Not identified'} accent />
                </div>

                {finance.warnings?.length > 0 && (
                  <ul className="mt-4 list-disc space-y-1 rounded-xl border border-amber-400/25 bg-amber-400/10 py-3 pl-8 pr-4 text-xs text-amber-200">
                    {finance.warnings.map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#06070A]">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead className="border-b border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Vendor</th>
                        <th className="px-4 py-3 text-right">Calculated total</th>
                        <th className="px-4 py-3 text-right">Stated total</th>
                        <th className="px-4 py-3">Checks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {(finance.quotes || []).map((quote, i) => (
                        <tr key={`${quote.vendor_name}-${i}`} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-semibold text-white">{quote.vendor_name}</td>
                          <td className="px-4 py-3 text-right font-mono text-[#2DD4BF] tabular-nums">
                            {formatCurrency(quote.calculated_total, false, quote.currency)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-300 tabular-nums">
                            {formatCurrency(quote.stated_total, false, quote.currency)}
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            {quote.discrepancies?.length ? (
                              <span className="text-rose-400">{quote.discrepancies.join('; ')}</span>
                            ) : (
                              'No discrepancy reported'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Metric({ label, value, accent = false }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#06070A] p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-sm font-bold tabular-nums ${accent ? 'text-[#2DD4BF]' : 'text-white'}`}>{value}</p>
    </div>
  );
}
