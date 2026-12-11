import { Link } from 'react-router-dom';
import { ArrowUpRight, Bot, Landmark, RefreshCw, AlertTriangle } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function Finance() {
  const { workflows, loading, error, load } = useWorkflowHistory();

  const reports = workflows
    .filter((item) => item.response?.finance)
    .map((item) => ({
      id: item.workflowId,
      request: item.response.purchase_request_id,
      finance: item.response.finance,
    }));

  const quoteColumns = [
    {
      key: 'vendor_name',
      label: 'Vendor',
      render: (row) => <span className="font-semibold text-[#0F172A]">{row.vendor_name}</span>,
    },
    {
      key: 'calculated_total',
      label: 'Calculated Total',
      align: 'right',
      render: (row) => (
        <span className="font-semibold tabular-nums text-[#0F172A]">
          {formatCurrency(row.calculated_total, false, row.currency)}
        </span>
      ),
    },
    {
      key: 'stated_total',
      label: 'Stated Total',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-slate-600">
          {formatCurrency(row.stated_total, false, row.currency)}
        </span>
      ),
    },
    {
      key: 'checks',
      label: 'Verification Checks',
      render: (row) =>
        row.discrepancies?.length ? (
          <Badge variant="amber" dot>
            {row.discrepancies.join('; ')}
          </Badge>
        ) : (
          <Badge variant="teal" dot>
            No discrepancy reported
          </Badge>
        ),
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Budget & Audit"
        title="Finance Reviews"
        badge={
          !loading && !error ? (
            <Badge variant="sky" dot>
              {reports.length} evaluations
            </Badge>
          ) : null
        }
        subtitle="Budget verification and quotation arithmetic checks from saved procurement evaluations."
        actions={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className={`h-3.5 w-3.5 text-[#5B21B6] ${loading ? 'hidden' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && <ErrorBanner title="Could not load finance results" message={error} onRetry={load} />}

      {!error && loading && (
        <Card>
          <LoadingSkeleton rows={4} />
        </Card>
      )}

      {!error && !loading && reports.length === 0 && (
        <Card>
          <EmptyState
            icon={Landmark}
            title="No finance evaluations saved yet"
            description="Run a procurement workflow evaluation to inspect budget headroom and vendor quote math checks here."
            action={
              <Button to="/ai-workspace" variant="primary" size="sm">
                <Bot className="h-3.5 w-3.5" />
                Open AI Workspace
              </Button>
            }
          />
        </Card>
      )}

      {!error && !loading && reports.length > 0 && (
        <div className="space-y-5">
          {reports.map(({ id, request, finance }) => {
            const budgetStatus = finance.budget?.status || 'Unavailable';
            const remainingText = finance.budget
              ? formatCurrency(finance.budget.remaining_amount, false, finance.budget.currency)
              : 'Unavailable';

            return (
              <Card key={id} hover className="overflow-hidden">
                <CardHeader
                  title={
                    <Link
                      to={'/ai-workspace?request=' + encodeURIComponent(request)}
                      className="inline-flex items-center gap-1.5 text-[#0F172A] transition-colors hover:text-[#5B21B6]"
                    >
                      <span>Request {request}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
                    </Link>
                  }
                  subtitle={`Workflow Run · ${id}`}
                  action={
                    <Badge variant={getStatusVariant(budgetStatus.replaceAll('_', ' '))} dot>
                      {budgetStatus.replaceAll('_', ' ')}
                    </Badge>
                  }
                />

                <div className="space-y-5 p-6">
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <Metric label="Budget Status" value={budgetStatus.replaceAll('_', ' ')} />
                    <Metric label="Remaining Budget" value={remainingText} />
                    <Metric label="Lowest Cost Vendor" value={finance.lowest_cost_vendor || 'Not identified'} />
                  </div>

                  {finance.warnings?.length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                      <div className="mb-1.5 flex items-center gap-2 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                        Finance Warnings
                      </div>
                      <ul className="list-disc space-y-1 pl-5 text-xs text-amber-800">
                        {finance.warnings.map((warning, i) => (
                          <li key={i}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="overflow-hidden rounded-2xl border border-[#E6ECF5]">
                    <DataTable
                      columns={quoteColumns}
                      data={(finance.quotes || []).map((q, idx) => ({ ...q, _key: `${q.vendor_name}-${idx}` }))}
                      keyField="_key"
                      emptyTitle="No quote checks recorded"
                      emptyDescription="No vendor quote breakdowns were attached to this finance check."
                      ariaLabel={`Quote checks for ${request}`}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-2xl border border-[#E6ECF5] bg-[#F8FAFD] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="font-display mt-1.5 text-base font-bold capitalize text-[#0F172A] tabular-nums">{value}</p>
    </div>
  );
}
