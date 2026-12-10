import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search, Terminal } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import { formatTimestamp } from '../utils/formatters';

export default function ActivityLogs() {
  const { activityLogs, workflows, workflowsLoading, workflowsError, loadWorkflows } = useProcurement();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');

  const combinedLogs = useMemo(() => {
    const sessionEntries = activityLogs.map((log) => ({
      ...log,
      source: 'Session',
    }));

    const workflowEntries = workflows.map((wf) => {
      const resp = wf.response || {};
      const status = wf.status || '';
      const severity =
        status === 'mock_purchase_order_created' || status === 'internal_inventory_available'
          ? 'success'
          : status === 'specialist_failure' || status === 'approval_rejected'
          ? 'warning'
          : 'info';

      return {
        id: wf.workflowId,
        timestamp: formatTimestamp(wf.createdAt) || 'Timestamp unavailable',
        actor: 'Procurement Orchestrator',
        action: `Workflow ${status.replaceAll('_', ' ')}`,
        target: wf.requestId,
        details: resp.rationale || `Workflow ${wf.workflowId} evaluated request ${wf.requestId}.`,
        severity,
        source: 'Workflow DB',
        route: `/ai-workspace?request=${encodeURIComponent(wf.requestId)}`,
      };
    });

    return [...sessionEntries, ...workflowEntries];
  }, [activityLogs, workflows]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedLogs.filter((log) => {
      const matchesSeverity = severityFilter === 'All' || log.severity === severityFilter.toLowerCase();
      const matchesQuery =
        !q ||
        (log.action || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q) ||
        (log.target || '').toLowerCase().includes(q) ||
        (log.actor || '').toLowerCase().includes(q);
      return matchesSeverity && matchesQuery;
    });
  }, [combinedLogs, search, severityFilter]);

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            EXECUTION STREAM
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Activity Logs</h1>
          <p className="mt-1 text-sm text-slate-400">
            Session user actions and persisted AI orchestrator execution events.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadWorkflows()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${workflowsLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {workflowsError && (
        <ErrorBanner title="Workflow audit stream unavailable" message={workflowsError} onRetry={() => loadWorkflows()} />
      )}

      <Card>
        <CardHeader
          title="Execution & Audit Stream"
          subtitle={`Showing ${filteredLogs.length} of ${combinedLogs.length} recorded event(s)`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter logs..."
                  className="w-full rounded-xl border border-white/[0.09] bg-[#06070A] py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#2DD4BF]/50 focus:outline-none"
                />
              </div>
              <div className="flex gap-1">
                {['All', 'Success', 'Warning', 'Info'].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeverityFilter(lvl)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      severityFilter === lvl
                        ? 'bg-[#2DD4BF] text-[#06070A]'
                        : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        {workflowsLoading && combinedLogs.length === 0 ? (
          <LoadingSkeleton rows={5} />
        ) : filteredLogs.length === 0 ? (
          <EmptyState
            icon={Terminal}
            title="No activity recorded yet"
            description="Create a request, update a vendor, or run an AI workflow evaluation to populate the audit stream."
          />
        ) : (
          <ol className="divide-y divide-white/[0.04] px-6">
            {filteredLogs.map((log) => {
              const badgeVariant =
                log.severity === 'success' ? 'teal' : log.severity === 'warning' ? 'amber' : 'violet';
              return (
                <li key={log.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={badgeVariant} dot>
                        {log.source}
                      </Badge>
                      <strong className="text-sm text-white">{log.action}</strong>
                    </div>
                    <time className="font-mono text-xs text-slate-500">{log.timestamp}</time>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{log.details}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {log.actor}
                      {log.target ? ` · ${log.target}` : ''}
                    </span>
                    {log.route && (
                      <Link to={log.route} className="font-semibold text-[#2DD4BF] hover:underline">
                        Inspect →
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </section>
  );
}
