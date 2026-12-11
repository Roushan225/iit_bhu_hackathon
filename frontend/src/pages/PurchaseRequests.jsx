import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, FilePlus2, RefreshCw, Search } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { TextInput } from '../components/common/FormControls';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { formatCurrency, getRequestKey, getStatusVariant } from '../utils/formatters';

const STATUS_TABS = ['All', 'Pending', 'Under Review', 'Approved', 'Rejected'];

export default function PurchaseRequests() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests } = useProcurement();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState(() => searchParams.get('selected'));

  useEffect(() => {
    const paramSelected = searchParams.get('selected');
    if (paramSelected) {
      setSelectedRequestId(paramSelected);
    }
  }, [searchParams]);

  const closeModal = () => {
    setSelectedRequestId(null);
    if (searchParams.has('selected')) {
      const next = new URLSearchParams(searchParams);
      next.delete('selected');
      setSearchParams(next, { replace: true });
    }
  };

  const filteredRequests = useMemo(() => {
    return purchaseRequests.filter((req) => {
      const matchesStatus = statusFilter === 'All' || req.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (req.requestId || '').toLowerCase().includes(q) ||
        (req.title || '').toLowerCase().includes(q) ||
        (req.itemName || '').toLowerCase().includes(q) ||
        (req.department || '').toLowerCase().includes(q) ||
        (req.requestedBy || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [purchaseRequests, statusFilter, search]);

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2DD4BF]">{row.requestId}</span>,
    },
    {
      key: 'title',
      label: 'Title & Product',
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.title}</p>
          <p className="text-xs text-slate-400">
            {row.itemName} • {row.category}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department & Requester',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-200">{row.department}</p>
          <p className="text-slate-500">{row.requestedBy}</p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Qty & Est. Total',
      align: 'right',
      sortValue: (row) => Number(row.estimatedTotalCost || 0),
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="font-bold text-white">{formatCurrency(row.estimatedTotalCost, false, row.currency)}</p>
          <p className="text-[11px] text-slate-500">
            {row.quantity} × {formatCurrency(row.estimatedUnitPrice, false, row.currency)}
          </p>
        </div>
      ),
    },
    {
      key: 'requiredDeliveryDate',
      label: 'Target Date',
      render: (row) => (
        <span className="font-mono text-xs text-slate-400">
          {String(row.requiredDeliveryDate).slice(0, 10)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2.5">
          <Link
            className="text-xs font-semibold text-[#A78BFA] hover:underline"
            to={'/ai-workspace?request=' + encodeURIComponent(row.requestId)}
            onClick={(e) => e.stopPropagation()}
          >
            Evaluate
          </Link>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRequestId(getRequestKey(row));
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#06070A] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <Eye className="h-3.5 w-3.5 text-[#2DD4BF]" />
            Manage
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            REQUISITION REGISTRY
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Purchase Requests</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage requisitions stored in Supabase Postgres. Click a row to inspect details or launch AI evaluation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadPurchaseRequests()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${requestsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
          >
            <FilePlus2 className="h-4 w-4" />
            New Purchase Request
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Requisition Directory"
          subtitle={`Showing ${filteredRequests.length} of ${purchaseRequests.length} stored request(s)`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <TextInput
                  placeholder="Search ID, title, item..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="py-2 pl-9 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      statusFilter === tab
                        ? 'bg-[#2DD4BF] text-[#06070A]'
                        : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        <DataTable
          columns={columns}
          data={filteredRequests}
          keyField="requestId"
          loading={requestsLoading}
          error={requestsError}
          onRetry={() => loadPurchaseRequests()}
          emptyTitle="No purchase requests found"
          emptyDescription="Submit a new purchase request or clear your active status/search filters."
          onRowClick={(row) => setSelectedRequestId(getRequestKey(row))}
        />
      </Card>

      <RequestDetailModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        onClose={closeModal}
      />
    </div>
  );
}
