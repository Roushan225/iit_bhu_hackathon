import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Boxes,
  ClipboardList,
  FilePlus2,
  RefreshCw,
  Store,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { AgentCoreEmblem } from '../components/common/Illustrations';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

function getTimeGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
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

  const hasDirectoryError = Boolean(vendorsError || inventoryError || quotationsError);

  const handleRetryDirectories = () => {
    loadPurchaseRequests();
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
        <span className="font-mono text-xs font-bold text-[#5B21B6]">{row.requestId}</span>
      ),
    },
    {
      key: 'title',
      label: 'Request',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.itemName} · Qty {row.quantity}
          </p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Estimated Total',
      align: 'right',
      sortable: true,
      sortValue: (row) => Number(row.estimatedTotalCost) || 0,
      render: (row) => (
        <span className="font-semibold tabular-nums text-[#0F172A]">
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
    <div className="space-y-7">
      {/* Centered Hero Launcher */}
      <section className="pt-2 pb-1 text-center">
        <div className="mx-auto w-fit transition-transform duration-300 hover:scale-105 motion-reduce:hover:scale-100">
          <AgentCoreEmblem className="h-16 w-16 drop-shadow-[0_12px_24px_rgba(91,33,182,0.2)]" />
        </div>
        <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-[34px]">
          {getTimeGreeting()} — Procurement Overview
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
          Submit a request — agents check internal stock, discover supplier offers, and pause only for missing info or final approval.
        </p>

        {/* Halo Prompt Launcher */}
        <div className="mx-auto mt-6 max-w-2xl text-left">
          <div className="pp-halo-frame">
            <form onSubmit={launchPrompt} className="overflow-hidden rounded-[22px] bg-white">
              <div className="flex items-center gap-3 px-4 py-3">
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder="Start a purchase request… e.g. 10 laptops with 16GB RAM, budget ₹75,000/unit"
                  aria-label="Start a purchase request"
                  className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Open in intake assistant"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5B21B6] text-white shadow-[0_4px_12px_rgba(91,33,182,0.28)] transition-all duration-150 hover:bg-[#4338CA] hover:scale-105 active:scale-95 motion-reduce:hover:scale-100"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Essential Actions Only */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadPurchaseRequests()}
            loading={requestsLoading}
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#5B21B6] ${requestsLoading ? 'hidden' : ''}`} />
            Sync requests
          </Button>
          <Button to="/vendors" variant="secondary" size="sm">
            Suppliers &amp; CSV
          </Button>
          <Button to="/requests/new" variant="primary" size="sm">
            <FilePlus2 className="h-3.5 w-3.5" />
            New request
          </Button>
        </div>
      </section>

      {hasDirectoryError && (
        <ErrorBanner
          title="Some directory counts could not be loaded"
          message={vendorsError || inventoryError || quotationsError}
          onRetry={handleRetryDirectories}
        />
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Purchase Requests"
          value={requestsError ? '—' : requestsLoading ? '…' : purchaseRequests.length}
          subtitle={`${pendingRequests} pending or under review`}
          icon={ClipboardList}
          accent="navy"
        />
        <StatCard
          title="Vendors"
          value={vendorsError ? '—' : vendorsLoading ? '…' : vendors.length}
          subtitle="Registered supplier records"
          icon={Store}
          accent="teal"
        />
        <StatCard
          title="Inventory Items"
          value={inventoryError ? '—' : inventoryLoading ? '…' : inventory.length}
          subtitle="Active warehouse SKUs"
          icon={Boxes}
          accent="sky"
        />
        <StatCard
          title="Quotations"
          value={quotationsError ? '—' : quotationsLoading ? '…' : quotations.length}
          subtitle="Saved vendor quote offers"
          icon={FilePlus2}
          accent="amber"
        />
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
                className="group inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#5B21B6] transition-colors hover:bg-[#F3F0FF]"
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
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#5B21B6] transition-colors hover:bg-[#F3F0FF]"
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
              <div className="divide-y divide-[#EEF2F7]">
                {vendors.slice(0, 5).map((vendor) => (
                  <div
                    key={vendor._id || vendor.id}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-[#F8FAFD]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        {vendor.companyName || vendor.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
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
              <div className="divide-y divide-[#EEF2F7] px-6">
                {activityLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="py-3.5">
                    <p className="text-xs font-semibold text-[#0F172A]">{log.action}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">{log.timestamp}</p>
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
