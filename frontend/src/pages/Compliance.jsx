import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import Badge from '../components/common/Badge';
import { Card, StatCard } from '../components/common/Card';
import { TextInput } from '../components/common/FormControls';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';

const STATUS_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'compliant', label: 'Compliant' },
  { key: 'action_required', label: 'Action Required' },
  { key: 'non_compliant', label: 'Non-Compliant' },
];

export default function Compliance() {
  const { workflows, loading, error, load } = useWorkflowHistory();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const reports = useMemo(
    () =>
      workflows
        .filter((item) => item.response?.compliance)
        .map((item) => ({
          id: item.workflowId,
          request: item.response.purchase_request_id || item.requestId,
          compliance: item.response.compliance,
        })),
    [workflows]
  );

  const compliantCount = useMemo(
    () => reports.filter((r) => r.compliance.overall_status === 'compliant').length,
    [reports]
  );
  const findingsCount = useMemo(
    () => reports.reduce((acc, r) => acc + (r.compliance.findings?.length || 0), 0),
    [reports]
  );

  const statusCounts = useMemo(() => {
    const counts = { All: reports.length };
    for (const r of reports) {
      const st = r.compliance.overall_status || 'unknown';
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter(({ id, request, compliance }) => {
      const status = compliance.overall_status || 'unknown';
      const matchesStatus = statusFilter === 'All' || status === statusFilter;
      const matchesSearch =
        !q ||
        String(id).toLowerCase().includes(q) ||
        String(request).toLowerCase().includes(q) ||
        String(compliance.policy_reference || '').toLowerCase().includes(q) ||
        (compliance.findings || []).some(
          (f) =>
            String(f.code || '').toLowerCase().includes(q) ||
            String(f.message || '').toLowerCase().includes(q) ||
            String(f.vendor_name || '').toLowerCase().includes(q)
        );
      return matchesStatus && matchesSearch;
    });
  }, [reports, search, statusFilter]);

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            POLICY &amp; GUARDRAILS
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Compliance Sentinel</h1>
          <p className="mt-1 text-sm text-slate-400">
            Policy findings, multi-quote verification, and RAG evidence returned by saved evaluations.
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
          title="Compliance Audits"
          value={loading ? '…' : error ? 'Unavailable' : reports.length}
          subtitle="Saved policy reviews"
          icon={ShieldCheck}
          accent="teal"
        />
        <StatCard
          title="Compliant Evaluations"
          value={loading ? '…' : error ? 'Unavailable' : compliantCount}
          subtitle="Passed all guardrails"
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Policy Findings"
          value={loading ? '…' : error ? 'Unavailable' : findingsCount}
          subtitle="Cited rules & evidence"
          icon={AlertTriangle}
          accent="amber"
        />
      </div>

      {error && <ErrorBanner title="Compliance load failed" message={error} onRetry={load} />}

      {!error && !loading && reports.length > 0 && (
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <TextInput
                placeholder="Search PR, workflow, policy, vendor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="py-2 pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === key
                      ? 'bg-[#2DD4BF] text-[#06070A]'
                      : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                  }`}
                >
                  {label} ({statusCounts[key] || 0})
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-400">
            Showing {filteredReports.length} of {reports.length} compliance audit(s)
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
            icon={ShieldCheck}
            title="No compliance assessments saved yet"
            description="Run a procurement workflow in AI Workspace to populate policy findings and evidence."
          />
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <EmptyState
            icon={ShieldCheck}
            title="No compliance audits match your filters"
            description="Clear your search query or select a different status filter."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All');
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
          {filteredReports.map(({ id, request, compliance }) => {
            const status = compliance.overall_status || 'unknown';
            const badgeVar = status === 'compliant' ? 'teal' : status === 'non_compliant' ? 'rose' : 'amber';

            return (
              <article key={id} className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-6">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">
                      <Link
                        className="text-[#2DD4BF] hover:underline"
                        to={'/ai-workspace?request=' + encodeURIComponent(request)}
                      >
                        Request {request}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Policy reference: {compliance.policy_reference || 'Standard Procurement Policy'} ·{' '}
                      <span className="font-mono text-slate-400">{id}</span>
                    </p>
                  </div>
                  <Badge variant={badgeVar} dot>
                    {status.replaceAll('_', ' ')}
                  </Badge>
                </div>

                <ul className="mt-4 space-y-3">
                  {(compliance.findings || []).map((finding, i) => (
                    <li key={`${finding.code}-${i}`} className="rounded-xl border border-white/[0.07] bg-[#06070A] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-xs font-bold text-white">{finding.code || 'Finding'}</strong>
                        <Badge
                          variant={
                            finding.status === 'passed'
                              ? 'teal'
                              : finding.status === 'failed'
                              ? 'rose'
                              : 'amber'
                          }
                        >
                          {finding.status}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{finding.message}</p>
                      {finding.vendor_name && (
                        <p className="mt-1 text-[11px] text-slate-400">Vendor: {finding.vendor_name}</p>
                      )}
                      {(finding.evidence || []).map((evidence, index) => (
                        <blockquote
                          key={index}
                          className="mt-2.5 rounded-r-lg border-l-2 border-[#2DD4BF] bg-[#0D0F14] px-3 py-2 text-xs text-slate-300"
                        >
                          {evidence.filename
                            ? `${evidence.filename}${evidence.page_number ? `, page ${evidence.page_number}` : ''}: `
                            : ''}
                          {evidence.excerpt}
                        </blockquote>
                      ))}
                    </li>
                  ))}
                </ul>

                {(compliance.warnings || []).length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-xs text-amber-200">
                    {compliance.warnings.map((warning, i) => (
                      <p key={i}>{warning}</p>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
