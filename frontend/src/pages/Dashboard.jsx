import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Bot,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  FilePlus2,
  ReceiptText,
  RefreshCw,
  Store,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { ProcurementHeroIllustration } from '../components/common/Illustrations';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatMetricCount(count, loading, error) {
  if (error) return '—';
  if (loading) return '…';
  return count;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    vendorsLoading,
    vendorsError,
    inventoryLoading,
    inventoryError,
    quotationsLoading,
    quotationsError,
    purchaseRequests,
    requestsLoading,
    requestsError,
    loadPurchaseRequests,
    loadVendors,
    loadInventory,
    loadQuotations,
    vendors,
    inventory,
    quotations,
    activityLogs,
  } = useProcurement();
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [quickPrompt, setQuickPrompt] = useState('');

  const pendingRequests = purchaseRequests.filter((request) =>
    ['Pending', 'Under Review'].includes(request.status)
  ).length;
  const activeVendors = vendors.filter((v) =>
    ['active', 'approved', 'preferred'].includes(String(v.status || '').toLowerCase())
  ).length;

  const hasDirectoryError = Boolean(requestsError || vendorsError || inventoryError || quotationsError);
  const directoryErrorMessage = requestsError || vendorsError || inventoryError || quotationsError;

  const handleRetryDirectories = () => {
    if (requestsError) loadPurchaseRequests();
    if (vendorsError) loadVendors();
    if (inventoryError) loadInventory();
    if (quotationsError) loadQuotations();
  };

  const launchPrompt = (e) => {
    e.preventDefault();
    const q = quickPrompt.trim();
    if (!q) {
      navigate('/requests/new');
      return;
    }
    navigate(`/requests/new?prompt=${encodeURIComponent(q)}`);
  };

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-[#175240]">{row.requestId}</span>
      ),
    },
    {
      key: 'title',
      label: 'Request',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-[#16231E]">{row.title}</p>
          <p className="text-xs text-[#5E6D67]">
            {row.itemName} · Qty {row.quantity}
          </p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Estimated',
      align: 'right',
      sortable: true,
      sortValue: (row) => Number(row.estimatedTotalCost) || 0,
      render: (row) => (
        <span className="font-semibold tabular-nums text-[#16231E]">
          {formatCurrency(row.estimatedTotalCost, false, row.currency)}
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
    <div className="space-y-6">
      {/* Split Architectural Hero Card */}
      <section className="rounded-2xl border border-[#E5EAE7] bg-white p-6 shadow-[0_1px_2px_rgba(21,34,29,0.03)] sm:p-7">
        <div className="grid items-center gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#5E6D67]">
                Autonomous Procurement &amp; Governance
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEE2D8] bg-[#EAF3EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#175240]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#175240]" aria-hidden="true" />
                Multi-Agent Pipeline Active
              </span>
            </div>

            <h1 className="font-editorial mt-3 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#16231E] sm:text-[36px]">
              {getTimeGreeting()} — Intelligent Sourcing &amp; Evidence-Backed Control
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#52635D]">
              Verify internal stock, evaluate supplier quotes with grounded policy citations, optimize split orders across scarce capacity, and capture auditable approvals.
            </p>

            {/* Quick Intake Launcher */}
            <div className="mt-5 max-w-xl">
              <div className="pp-halo-frame">
                <form onSubmit={launchPrompt} className="overflow-hidden rounded-[16.5px] bg-white">
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <input
                      type="text"
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder="Start a request… e.g. 80 laptops with 16GB RAM, budget ₹75,000/unit"
                      aria-label="Start a purchase request"
                      className="flex-1 bg-transparent text-sm text-[#16231E] placeholder:text-[#7D8C86] focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Open in intake assistant"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#175240] text-white shadow-[0_3px_10px_rgba(23,82,64,0.24)] transition-all duration-150 hover:bg-[#124133] hover:scale-105 active:scale-95 motion-reduce:hover:scale-100"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Essential Actions Only */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Button to="/requests/new" variant="primary" size="sm">
                <FilePlus2 className="h-3.5 w-3.5" />
                New request
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadPurchaseRequests()}
                loading={requestsLoading}
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#175240] ${requestsLoading ? 'hidden' : ''}`} />
                Sync requests
              </Button>
              <Button to="/vendors" variant="secondary" size="sm">
                Suppliers &amp; CSV
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#5E6D67]">
              <span>
                <strong
                  className={`font-bold tabular-nums ${vendorsError ? 'text-rose-700' : 'text-[#16231E]'}`}
                  title={vendorsError || undefined}
                >
                  {formatMetricCount(activeVendors, vendorsLoading, vendorsError)}
                </strong>{' '}
                Active vendors
              </span>
              <span>
                <strong
                  className={`font-bold tabular-nums ${requestsError ? 'text-rose-700' : 'text-[#16231E]'}`}
                  title={requestsError || undefined}
                >
                  {formatMetricCount(pendingRequests, requestsLoading, requestsError)}
                </strong>{' '}
                Pending reviews
              </span>
              <span>
                <strong
                  className={`font-bold tabular-nums ${inventoryError ? 'text-rose-700' : 'text-[#16231E]'}`}
                  title={inventoryError || undefined}
                >
                  {formatMetricCount(inventory.length, inventoryLoading, inventoryError)}
                </strong>{' '}
                Tracked SKUs
              </span>
            </div>
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-[#DFE8E3] bg-gradient-to-br from-[#F6FAF8] to-[#ECF3EF] p-4 sm:block">
            <ProcurementHeroIllustration className="mx-auto max-w-[360px]" />
          </div>
        </div>
      </section>

      {hasDirectoryError && (
        <ErrorBanner
          title="Some directory counts could not be loaded"
          message={directoryErrorMessage}
          onRetry={handleRetryDirectories}
        />
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Purchase Requests"
          value={formatMetricCount(purchaseRequests.length, requestsLoading, requestsError)}
          subtitle={
            requestsError
              ? 'Request status unavailable'
              : requestsLoading
              ? 'Loading request status…'
              : `${pendingRequests} pending or under review`
          }
          icon={ClipboardList}
          accent="navy"
        />
        <StatCard
          title="Vendors"
          value={formatMetricCount(vendors.length, vendorsLoading, vendorsError)}
          subtitle="Registered supplier records"
          icon={Store}
          accent="teal"
        />
        <StatCard
          title="Inventory Items"
          value={formatMetricCount(inventory.length, inventoryLoading, inventoryError)}
          subtitle="Active warehouse SKUs"
          icon={Boxes}
          accent="sky"
        />
        <StatCard
          title="Quotations"
          value={formatMetricCount(quotations.length, quotationsLoading, quotationsError)}
          subtitle="Saved vendor quote offers"
          icon={FilePlus2}
          accent="amber"
        />
      </div>

      {/* 3-Column Quick Flow Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card hover className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE3DA] bg-[#EAF3EF] text-[#175240]">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#66756F]">
                Multi-Agent Engine
              </p>
              <h2 className="font-display mt-0.5 text-sm font-bold text-[#16231E]">
                AI Agent Workspace
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E6D67]">
                Finance, compliance citations, and Branch-and-Bound split procurement in real time.
              </p>
              <Link
                to="/ai-workspace"
                className="group mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#175240] hover:underline"
              >
                Open workspace
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Card>

        <Card hover className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE3DA] bg-[#EAF3EF] text-[#175240]">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#66756F]">
                Governance Gate
              </p>
              <h2 className="font-display mt-0.5 text-sm font-bold text-[#16231E]">
                Approvals Queue
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E6D67]">
                Inspect evidence-backed vendor decisions and authorize or reject split recommendations.
              </p>
              <Link
                to="/approvals"
                className="group mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#175240] hover:underline"
              >
                Review approvals
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Card>

        <Card hover className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE3DA] bg-[#EAF3EF] text-[#175240]">
              <ReceiptText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#66756F]">
                Fulfillment Ledger
              </p>
              <h2 className="font-display mt-0.5 text-sm font-bold text-[#16231E]">
                Purchase Orders
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E6D67]">
                Track issued orders, multi-vendor quantity splits, and printable audit records.
              </p>
              <Link
                to="/purchase-orders"
                className="group mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#175240] hover:underline"
              >
                Inspect orders
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader
            title="Purchase Requests"
            subtitle="Recent requests saved in the procurement database"
            action={
              <Link
                to="/requests"
                className="group inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#175240] transition-colors hover:bg-[#EAF3EF]"
              >
                All requests
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            }
          />
          <DataTable
            columns={columns}
            data={purchaseRequests.slice(0, 6)}
            keyField="_id"
            loading={requestsLoading}
            error={requestsError}
            onRetry={() => loadPurchaseRequests()}
            emptyTitle="No purchase requests yet"
            emptyDescription="Create a request to see live agent evaluations and status tracking here."
            emptyAction={
              <Button to="/requests/new" variant="primary" size="sm">
                <FilePlus2 className="h-3.5 w-3.5" />
                Create request
              </Button>
            }
            onRowClick={(row) => setSelectedRequestId(row._id)}
            ariaLabel="Recent purchase requests"
          />
        </Card>

        <div className="space-y-6">
          <Card hover className="overflow-hidden">
            <CardHeader
              title="Vendors"
              subtitle="Registered suppliers"
              action={
                <Link
                  to="/vendors"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#175240] transition-colors hover:bg-[#EAF3EF]"
                >
                  View all
                </Link>
              }
            />
            {vendorsLoading ? (
              <LoadingSkeleton rows={3} />
            ) : vendorsError ? (
              <div className="p-4">
                <ErrorBanner title="Vendors unavailable" message={vendorsError} onRetry={() => loadVendors()} />
              </div>
            ) : vendors.length === 0 ? (
              <EmptyState
                icon={Store}
                title="No vendors saved yet"
                description="Register a supplier or import a CSV offer sheet."
              />
            ) : (
              <div className="divide-y divide-[#EDF1EE]">
                {vendors.slice(0, 5).map((vendor) => (
                  <div
                    key={vendor._id || vendor.id}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#F5F8F6]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#16231E]">
                        {vendor.companyName || vendor.name}
                      </p>
                      <p className="truncate text-xs text-[#5E6D67]">
                        {vendor.category || 'Category not set'}
                      </p>
                    </div>
                    <Badge variant={getStatusVariant(vendor.status)} dot>
                      {vendor.status || 'Unknown'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card hover className="overflow-hidden">
            <CardHeader
              title="Recent Session Activity"
              subtitle="Actions captured in this browser session"
            />
            {activityLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No session activity yet"
                description="Actions you take across requests, vendors, and approvals appear here."
              />
            ) : (
              <div className="divide-y divide-[#EDF1EE] px-6">
                {activityLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="py-3.5">
                    <p className="text-xs font-semibold text-[#16231E]">{log.action}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#7D8C86]">{log.timestamp}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <RequestDetailModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
