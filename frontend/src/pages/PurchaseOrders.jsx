import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, FileCheck, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import Badge from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import { ErrorBanner } from '../components/common/StateFeedback';
import { formatCurrency, formatCurrencyGroups, groupMonetaryTotals } from '../utils/formatters';

export default function PurchaseOrders() {
  const { workflows, loading, error, load } = useWorkflowHistory();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedParam = searchParams.get('selected');
  const [selectedOrderId, setSelectedOrderId] = useState(selectedParam);

  useEffect(() => {
    if (selectedParam) setSelectedOrderId(selectedParam);
  }, [selectedParam]);

  const orders = useMemo(
    () =>
      workflows
        .map(({ response, workflowId }) => ({
          id: response?.mock_purchase_order?.order_id || workflowId,
          order: response?.mock_purchase_order,
          request: response?.purchase_request_id,
          requestDetails: response?.request_details,
          finance: response?.finance,
          compliance: response?.compliance,
          rationale: response?.rationale,
          workflowId,
        }))
        .filter(({ order }) => order),
    [workflows]
  );

  const selectedOrder = useMemo(
    () => orders.find((o) => o.order?.order_id === selectedOrderId || o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const closeOrderModal = () => {
    setSelectedOrderId(null);
    if (searchParams.has('selected')) {
      const next = new URLSearchParams(searchParams);
      next.delete('selected');
      setSearchParams(next, { replace: true });
    }
  };

  const committedByCurrency = useMemo(
    () =>
      groupMonetaryTotals(
        orders,
        ({ order }) => order.amount,
        ({ order }) => order.currency || 'INR'
      ),
    [orders]
  );

  const columns = [
    {
      key: 'id',
      label: 'Order ID',
      sortValue: (row) => row.order.order_id,
      render: (row) => <span className="font-mono text-xs font-bold text-[#2DD4BF]">{row.order.order_id}</span>,
    },
    {
      key: 'request',
      label: 'Purchase Request',
      render: (row) => (
        <Link
          className="font-mono text-xs font-semibold text-white hover:text-[#2DD4BF] hover:underline"
          to={'/ai-workspace?request=' + encodeURIComponent(row.request)}
          onClick={(e) => e.stopPropagation()}
        >
          {row.request}
        </Link>
      ),
    },
    {
      key: 'vendor',
      label: 'Vendor',
      sortValue: (row) => row.order.vendor_name,
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-white">{row.order.vendor_name}</p>
          <p className="text-[11px] text-slate-400 line-clamp-1">
            {row.requestDetails?.item_description || 'Approved procurement item'}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      sortValue: (row) => Number(row.order.amount || 0),
      render: (row) => (
        <span className="font-bold text-white tabular-nums">
          {formatCurrency(row.order.amount, false, row.order.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (row) => row.order.status,
      render: (row) => (
        <Badge variant="teal" dot>
          Simulated ({row.order.status.replaceAll('_', ' ')})
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Report / PO',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrderId(row.order.order_id);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <Printer className="h-3 w-3 text-[#2DD4BF]" />
          View PO &amp; Report
        </button>
      ),
    },
  ];

  const handleExportReport = (row) => {
    const report = {
      order_id: row.order.order_id,
      workflow_id: row.workflowId,
      purchase_request_id: row.request,
      vendor_name: row.order.vendor_name,
      amount: row.order.amount,
      currency: row.order.currency,
      status: row.order.status,
      item_description: row.requestDetails?.item_description || null,
      quantity: row.requestDetails?.quantity || null,
      rationale: row.rationale || null,
      finance_budget_status: row.finance?.budget?.status || null,
      compliance_status: row.compliance?.overall_status || null,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${row.order.order_id}-procurement-report.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported report for ${row.order.order_id}.`);
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            ORDER REGISTRY
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Purchase Orders &amp; Reports</h1>
          <p className="mt-1 text-sm text-slate-400">
            Simulated (mock) purchase orders and auditable procurement reports issued after human-in-the-loop approval.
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
          title="Generated POs"
          value={error ? 'Unavailable' : orders.length}
          subtitle="Approved mock orders"
          icon={FileCheck}
          accent="teal"
        />
        <StatCard
          title="Committed PO Value"
          value={error ? 'Unavailable' : formatCurrencyGroups(committedByCurrency, true)}
          subtitle={committedByCurrency.length > 1 ? 'Grouped by currency' : 'Across approved orders'}
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Approval Gate"
          value="100%"
          subtitle="Human-verified issuance"
          icon={ShieldCheck}
          accent="sky"
        />
      </div>

      {error && <ErrorBanner title="Purchase orders load failed" message={error} onRetry={load} />}

      <Card>
        <CardHeader
          title="Approved Order Registry"
          subtitle={`Showing ${orders.length} approved mock purchase order(s)`}
        />
        <DataTable
          columns={columns}
          data={orders}
          keyField="id"
          loading={loading}
          error={error}
          onRetry={load}
          searchable
          searchPlaceholder="Filter by PO ID, vendor, PR..."
          emptyTitle="No purchase orders created yet"
          emptyDescription="Run a procurement evaluation in AI Workspace and approve its recommendation to issue a mock order."
          onRowClick={(row) => setSelectedOrderId(row.order.order_id)}
        />
      </Card>

      {/* Printable Purchase Order & Procurement Report Modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={closeOrderModal}
        title={selectedOrder ? `Simulated Purchase Order — ${selectedOrder.order.order_id}` : 'Simulated Purchase Order'}
        subtitle="Print-ready simulated (mock) purchase order and multi-agent audit summary"
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={closeOrderModal}
              className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Close
            </button>
            {selectedOrder && (
              <button
                type="button"
                onClick={() => handleExportReport(selectedOrder)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A78BFA]/35 bg-[#A78BFA]/15 px-4 py-2 text-xs font-semibold text-[#A78BFA] hover:bg-[#A78BFA]/25 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON Report
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </>
        }
      >
        {selectedOrder && (
          <div id="po-print-sheet" className="space-y-5 rounded-xl border border-white/[0.08] bg-[#06070A] p-6 text-xs">
            <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Simulated Purchase Order (Mock Record) — Not a Live Financial Transaction
            </div>
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <p className="font-display text-lg font-bold text-white">ProcurePilot Simulated Purchase Order &amp; Audit</p>
                <p className="text-slate-400">Authorized via Human-in-the-Loop Gate</p>
              </div>
              <div className="text-right font-mono">
                <p className="font-bold text-[#2DD4BF]">{selectedOrder.order.order_id}</p>
                <p className="text-slate-400">Workflow: {selectedOrder.workflowId}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Supplier</p>
                <p className="mt-1 text-sm font-bold text-white">{selectedOrder.order.vendor_name}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Linked Requisition</p>
                <p className="mt-1 font-mono text-sm font-semibold text-white">{selectedOrder.request}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Target Deadline</p>
                <p className="mt-1 font-mono text-sm text-slate-200">
                  {selectedOrder.requestDetails?.deadline || 'Standard SLA'}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Item &amp; Quantity</p>
              <p className="text-sm font-semibold text-white">
                {selectedOrder.requestDetails?.item_description || selectedOrder.request}
              </p>
              <p className="text-slate-400">
                Quantity: <strong className="text-white">{selectedOrder.requestDetails?.quantity || 'As quoted'}</strong>
              </p>
            </div>

            {/* Agent Verification Summary */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#2DD4BF]">Finance Guard Verification</p>
                <p className="mt-1 text-slate-300">
                  Budget Status:{' '}
                  <strong className="text-white">
                    {selectedOrder.finance?.budget?.status?.replaceAll('_', ' ') || 'Verified'}
                  </strong>
                </p>
                {selectedOrder.finance?.budget?.remaining_amount != null && (
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Remaining:{' '}
                    {formatCurrency(
                      selectedOrder.finance.budget.remaining_amount,
                      false,
                      selectedOrder.finance.budget.currency
                    )}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#A78BFA]">
                  Compliance Sentinel Audit
                </p>
                <p className="mt-1 text-slate-300">
                  Policy Status:{' '}
                  <strong className="text-white">
                    {selectedOrder.compliance?.overall_status?.replaceAll('_', ' ') || 'Compliant'}
                  </strong>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {selectedOrder.compliance?.findings?.length || 0} policy check(s) recorded
                </p>
              </div>
            </div>

            {selectedOrder.rationale && (
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Decision Rationale</p>
                <p className="mt-1 leading-relaxed text-slate-300">{selectedOrder.rationale}</p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm font-bold">
              <span className="text-slate-300">Approved Order Total</span>
              <span className="font-mono text-lg text-[#2DD4BF]">
                {formatCurrency(selectedOrder.order.amount, false, selectedOrder.order.currency)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
