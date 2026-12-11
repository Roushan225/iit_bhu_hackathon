import { Link } from 'react-router-dom';
import { ArrowUpRight, Bot, ClipboardCheck, ReceiptText, RefreshCw } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function PurchaseOrders() {
  const { workflows, loading, error, load } = useWorkflowHistory();

  const orders = workflows
    .map(({ response, workflowId }) => ({
      order: response?.mock_purchase_order,
      splitPlan: response?.split_plan,
      request: response?.purchase_request_id,
      workflowId,
    }))
    .filter(({ order }) => order)
    .map(({ order, splitPlan, request, workflowId }) => ({
      id: order.order_id || workflowId,
      orderId: order.order_id,
      request,
      vendorName: order.vendor_name,
      isSplit: Boolean(order.is_split || splitPlan?.is_split),
      allocations: order.allocations?.length ? order.allocations : splitPlan?.allocations || [],
      amount: order.amount,
      currency: order.currency,
      status: order.status || 'PO Generated',
    }));

  const columns = [
    {
      key: 'orderId',
      label: 'Order ID',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-[#1E1B4B]">{row.orderId}</span>
      ),
    },
    {
      key: 'request',
      label: 'Request',
      sortable: true,
      render: (row) => (
        <Link
          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#5B21B6] transition-colors hover:text-[#4338CA] hover:underline"
          to={'/ai-workspace?request=' + encodeURIComponent(row.request)}
        >
          {row.request}
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor',
      sortable: true,
      render: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[#1E1B4B]">{row.vendorName}</span>
            {row.isSplit && <Badge variant="violet">Split Order</Badge>}
          </div>
          {row.allocations?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {row.allocations.map((alloc) => (
                <span
                  key={alloc.vendor_name}
                  className="rounded-md bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-medium text-[#5B21B6]"
                >
                  {alloc.vendor_name}: {alloc.allocated_quantity}u ({formatCurrency(alloc.total_cost, false, alloc.currency)})
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Order Amount',
      align: 'right',
      sortable: true,
      sortValue: (row) => Number(row.amount) || 0,
      render: (row) => (
        <span className="font-bold tabular-nums text-[#1E1B4B]">
          {formatCurrency(row.amount, false, row.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Fulfillment Ledger"
        title="Purchase Orders"
        badge={
          !loading && !error ? (
            <Badge variant="navy" dot>
              {orders.length} issued
            </Badge>
          ) : null
        }
        subtitle="Mock purchase orders automatically recorded after human approval."
        actions={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className={`h-3.5 w-3.5 text-[#4F46E5] ${loading ? 'hidden' : ''}`} />
            Refresh
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          data={orders}
          keyField="id"
          loading={loading}
          error={error}
          onRetry={load}
          ariaLabel="Purchase orders table"
          emptyTitle="No purchase orders created yet"
          emptyDescription="Run an agent procurement evaluation and approve its recommendation to generate a purchase order."
          emptyAction={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button to="/approvals" variant="secondary" size="sm">
                <ClipboardCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                Review Approvals
              </Button>
              <Button to="/ai-workspace" variant="primary" size="sm">
                <Bot className="h-3.5 w-3.5" />
                Open AI Workspace
              </Button>
            </div>
          }
        />
      </Card>
    </section>
  );
}
