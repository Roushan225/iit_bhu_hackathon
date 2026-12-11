import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart3, ClipboardList, Cpu, RefreshCw, Store } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import Badge from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import { CategorySpendBarChart, WorkflowStatusBarChart } from '../components/charts/Charts';
import { ErrorBanner } from '../components/common/StateFeedback';
import { formatCurrencyGroups, groupMonetaryTotals } from '../utils/formatters';

export default function Analytics() {
  const navigate = useNavigate();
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
    refreshAll,
  } = useProcurement();
  const { workflows, loading, error, load } = useWorkflowHistory();
  const [statusFilter, setStatusFilter] = useState('All');
  const [chartCurrency, setChartCurrency] = useState('');

  const recordsLoading = requestsLoading || vendorsLoading || inventoryLoading || quotationsLoading;
  const recordsError = requestsError || vendorsError || inventoryError || quotationsError;
  const pending = purchaseRequests.filter((r) => ['Pending', 'Under Review'].includes(r.status)).length;

  const estimatedValue = formatCurrencyGroups(
    groupMonetaryTotals(
      purchaseRequests,
      (r) => r.estimatedTotalCost,
      (r) => r.currency || 'INR'
    ),
    true
  );

  const availableCurrencies = useMemo(() => {
    const counts = new Map();
    purchaseRequests.forEach((req) => {
      const c = (req.currency || 'INR').toUpperCase();
      counts.set(c, (counts.get(c) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c);
  }, [purchaseRequests]);

  const activeCurrency =
    chartCurrency && availableCurrencies.includes(chartCurrency)
      ? chartCurrency
      : availableCurrencies[0] || 'INR';

  const categorySpend = useMemo(() => {
    if (requestsError) return [];
    const map = new Map();
    purchaseRequests
      .filter((req) => (req.currency || 'INR').toUpperCase() === activeCurrency)
      .forEach((req) => {
        const cat = req.category || 'Other';
        map.set(cat, (map.get(cat) || 0) + Number(req.estimatedTotalCost || 0));
      });
    return Array.from(map.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);
  }, [purchaseRequests, requestsError, activeCurrency]);

  const workflowStatusSeries = useMemo(() => {
    const counts = new Map();
    workflows.forEach((wf) => {
      const st = wf.status || 'unknown';
      counts.set(st, (counts.get(st) || 0) + 1);
    });
    const colors = {
      mock_purchase_order_created: '#2DD4BF',
      internal_inventory_available: '#34D399',
      awaiting_human_approval: '#FBBF24',
      awaiting_supplier_quotes: '#A78BFA',
      specialist_failure: '#FB7185',
      approval_rejected: '#FB7185',
    };
    return Array.from(counts.entries()).map(([status, count]) => ({
      status,
      label: status.replaceAll('_', ' '),
      count,
      color: colors[status] || '#38BDF8',
    }));
  }, [workflows]);

  const statuses = useMemo(
    () => ['All', ...Array.from(new Set(workflows.map((w) => w.status).filter(Boolean)))],
    [workflows]
  );

  const filteredWorkflows = useMemo(
    () => workflows.filter((wf) => statusFilter === 'All' || wf.status === statusFilter),
    [workflows, statusFilter]
  );

  const columns = [
    {
      key: 'workflowId',
      label: 'Workflow ID',
      render: (wf) => <span className="font-mono text-xs font-bold text-[#2DD4BF]">{wf.workflowId}</span>,
    },
    {
      key: 'requestId',
      label: 'Request',
      render: (wf) => <span className="font-mono text-xs text-white">{wf.requestId}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (wf) => {
        const variant =
          wf.status === 'mock_purchase_order_created' || wf.status === 'internal_inventory_available'
            ? 'teal'
            : wf.status === 'awaiting_human_approval'
            ? 'amber'
            : wf.status === 'specialist_failure' || wf.status === 'approval_rejected'
            ? 'rose'
            : 'sky';
        return (
          <Badge variant={variant} dot>
            {wf.status?.replaceAll('_', ' ')}
          </Badge>
        );
      },
    },
    {
      key: 'recommendedVendor',
      label: 'Recommended Vendor',
      sortValue: (wf) => wf.response?.recommended_vendor || '',
      render: (wf) => (
        <span className="text-xs text-slate-300">
          {wf.response?.recommended_vendor || 'Pending / No recommendation'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Workspace',
      align: 'right',
      render: (wf) => (
        <Link
          className="text-xs font-semibold text-[#A78BFA] hover:underline"
          to={'/ai-workspace?request=' + encodeURIComponent(wf.requestId)}
          onClick={(e) => e.stopPropagation()}
        >
          Open →
        </Link>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#A78BFA]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#A78BFA]" />
            AGENT TELEMETRY
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Agent Runs &amp; Procurement Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live metrics computed from saved Supabase records and orchestrator workflow runs.
          </p>
        </div>
        <button
          onClick={() => {
            load();
            refreshAll();
          }}
          type="button"
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {error && <ErrorBanner title="Workflow history failed" message={error} onRetry={load} />}
      {recordsError && <ErrorBanner title="Some backend endpoints returned errors" message={recordsError} onRetry={refreshAll} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Purchase Requests"
          value={requestsLoading ? '…' : requestsError ? 'Unavailable' : purchaseRequests.length}
          subtitle={requestsError ? 'Request endpoint error' : `${pending} pending or under review`}
          icon={ClipboardList}
          accent="teal"
        />
        <StatCard
          title="Estimated Request Value"
          value={requestsLoading ? '…' : requestsError ? 'Unavailable' : estimatedValue}
          subtitle="Consolidated demand"
          icon={BarChart3}
          accent="violet"
        />
        <StatCard
          title="Saved Agent Runs"
          value={loading ? '…' : error ? 'Unavailable' : workflows.length}
          subtitle="Orchestrator executions"
          icon={Cpu}
          accent="sky"
        />
        <StatCard
          title="Vendors / SKUs / Quotes"
          value={
            recordsLoading
              ? '…'
              : `${vendorsError ? 'N/A' : vendors.length} / ${inventoryError ? 'N/A' : inventory.length} / ${
                  quotationsError ? 'N/A' : quotations.length
                }`
          }
          subtitle="Active database entities"
          icon={Store}
          accent="amber"
        />
      </div>

      {/* Recharts Visualizations */}
      {(categorySpend.length > 0 || workflowStatusSeries.length > 0) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {categorySpend.length > 0 && (
            <Card>
              <CardHeader
                title={`Spend Demand by Category (${activeCurrency})`}
                subtitle="Aggregated per currency from saved purchase requisitions"
                action={
                  availableCurrencies.length > 1 ? (
                    <div className="flex gap-1 rounded-lg border border-white/[0.08] bg-[#06070A] p-1">
                      {availableCurrencies.map((curr) => (
                        <button
                          key={curr}
                          type="button"
                          onClick={() => setChartCurrency(curr)}
                          className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold transition ${
                            activeCurrency === curr
                              ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]'
                              : 'text-slate-500 hover:text-white'
                          }`}
                        >
                          {curr}
                        </button>
                      ))}
                    </div>
                  ) : null
                }
              />
              <div className="p-5">
                <CategorySpendBarChart data={categorySpend} currency={activeCurrency} />
              </div>
            </Card>
          )}
          {workflowStatusSeries.length > 0 && (
            <Card>
              <CardHeader title="Workflow Outcome Distribution" subtitle="Breakdown of saved orchestrator evaluations" />
              <div className="p-5">
                <WorkflowStatusBarChart data={workflowStatusSeries} />
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Workflow Evaluations / Agent Runs Table (Searchable & Sortable) */}
      <Card>
        <CardHeader
          title="Saved Agent Workflow Runs"
          subtitle={`Showing ${filteredWorkflows.length} of ${workflows.length} persisted evaluation runs`}
          action={
            <div className="flex flex-wrap gap-1.5">
              {statuses.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    statusFilter === st
                      ? 'bg-[#2DD4BF] text-[#06070A]'
                      : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'All' ? 'All' : st.replaceAll('_', ' ')}
                </button>
              ))}
            </div>
          }
        />

        <DataTable
          columns={columns}
          data={filteredWorkflows}
          keyField="workflowId"
          loading={loading}
          error={error}
          onRetry={load}
          searchable
          searchPlaceholder="Filter runs by workflow ID, PR ID, vendor..."
          emptyTitle="No workflow history matches this filter"
          emptyDescription="Evaluate a purchase request in AI Workspace to populate orchestrator runs."
          onRowClick={(wf) => navigate(`/ai-workspace?request=${encodeURIComponent(wf.requestId)}`)}
        />
      </Card>
    </section>
  );
}
