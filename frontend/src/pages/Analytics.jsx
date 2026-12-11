import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart3, Boxes, ClipboardList, Clock, RefreshCw, Wallet } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import { ErrorBanner } from '../components/common/StateFeedback';
import { useProcurement } from '../context/ProcurementContext';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function Analytics() {
  const {
    purchaseRequests,
    vendors,
    inventory,
    quotations,
    requestsLoading,
    vendorsLoading,
    inventoryLoading,
    quotationsLoading,
    requestsError,
    vendorsError,
    inventoryError,
    quotationsError,
  } = useProcurement();
  const { workflows, loading, error, load } = useWorkflowHistory();

  const recordsLoading = requestsLoading || vendorsLoading || inventoryLoading || quotationsLoading;
  const recordsError = requestsError || vendorsError || inventoryError || quotationsError;
  const pending = purchaseRequests.filter((r) => ['Pending', 'Under Review'].includes(r.status)).length;

  const estimates = {};
  for (const request of purchaseRequests) {
    const currency = request.currency || 'USD';
    estimates[currency] = (estimates[currency] || 0) + Number(request.estimatedTotalCost || 0);
  }
  const estimatedValue =
    Object.entries(estimates)
      .map(([currency, total]) => formatCurrency(total, false, currency))
      .join(' · ') || '—';

  const columns = [
    {
      key: 'workflowId',
      label: 'Workflow ID',
      sortable: true,
      render: (row) => <span className="font-mono text-xs font-semibold text-[#0F172A]">{row.workflowId}</span>,
    },
    {
      key: 'requestId',
      label: 'Request',
      sortable: true,
      render: (row) => (
        <Link
          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#5B21B6] hover:underline"
          to={'/ai-workspace?request=' + encodeURIComponent(row.requestId)}
        >
          {row.requestId}
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'Workflow Status',
      sortable: true,
      render: (row) => {
        const label = (row.status || 'unknown').replaceAll('_', ' ');
        return (
          <Badge variant={getStatusVariant(label)} dot>
            {label}
          </Badge>
        );
      },
    },
    {
      key: 'recommendation',
      label: 'Recommendation',
      render: (row) => (
        <span className="font-medium text-[#0F172A]">
          {row.response?.recommended_vendor || 'No recommendation'}
        </span>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Operational Insights"
        title="Procurement Analytics"
        badge={
          !loading && !error ? (
            <Badge variant="navy" dot>
              {workflows.length} runs
            </Badge>
          ) : null
        }
        subtitle="Live operational totals calculated from saved database records and agent workflow history."
        actions={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className={`h-3.5 w-3.5 text-[#5B21B6] ${loading ? 'hidden' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && <ErrorBanner title="Could not load workflow history" message={error} onRetry={load} />}
      {recordsError && <ErrorBanner title="Some database counts failed to load" message={recordsError} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Purchase Requests"
          value={recordsLoading ? '…' : recordsError ? '—' : purchaseRequests.length}
          subtitle="Total saved requisitions"
          icon={ClipboardList}
          accent="navy"
        />
        <StatCard
          title="Estimated Request Value"
          value={recordsLoading ? '…' : recordsError ? '—' : estimatedValue}
          subtitle="Across active currencies"
          icon={Wallet}
          accent="sky"
        />
        <StatCard
          title="Pending Requests"
          value={recordsLoading ? '…' : recordsError ? '—' : pending}
          subtitle="Pending or under review"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Vendors / Stock / Quotes"
          value={
            recordsLoading
              ? '…'
              : recordsError
              ? '—'
              : `${vendors.length} / ${inventory.length} / ${quotations.length}`
          }
          subtitle="Directory & catalogue records"
          icon={Boxes}
          accent="teal"
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Saved Workflow Evaluations"
          subtitle="Historical multi-agent evaluation runs and vendor recommendations"
          action={<BarChart3 className="h-4 w-4 text-slate-400" aria-hidden="true" />}
        />
        <DataTable
          columns={columns}
          data={workflows}
          keyField="workflowId"
          loading={loading}
          error={error}
          onRetry={load}
          emptyTitle="No workflow history saved yet"
          emptyDescription="Run an AI evaluation on a purchase request to populate analytics here."
          ariaLabel="Saved workflow evaluations"
        />
      </Card>
    </section>
  );
}
