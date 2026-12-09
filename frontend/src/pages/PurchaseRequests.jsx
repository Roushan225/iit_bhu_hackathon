import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, RefreshCw, Search } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { TextInput } from '../components/common/FormControls';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

const STATUS_TABS = ['All', 'Pending', 'Under Review', 'Approved', 'Rejected'];

export default function PurchaseRequests() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests } = useProcurement();
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState(null);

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
      render: (row) => <span className="font-mono text-xs font-bold text-[#2563EB]">{row.requestId}</span>,
    },
    {
      key: 'title',
      label: 'Title & Product',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.title}</p>
          <p className="text-xs text-slate-500">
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
          <p className="font-medium text-[#13294B]">{row.department}</p>
          <p className="text-slate-500">{row.requestedBy}</p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Qty & Est. Total',
      align: 'right',
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="font-bold text-[#13294B]">{formatCurrency(row.estimatedTotalCost, false, row.currency)}</p>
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
        <span className="font-mono text-xs text-slate-600">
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
        <div className="flex items-center justify-end gap-3">
          <Link className="text-xs font-semibold text-blue-700" to={'/ai-workspace?request=' + encodeURIComponent(row.requestId)} onClick={(e) => e.stopPropagation()}>Evaluation</Link>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedRequestId(row._id);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#13294B] transition hover:bg-[#F2F7FD]"
        >
          <Eye className="h-3.5 w-3.5 text-[#3B82F6]" />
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
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Purchase Requests</h2>
          <p className="mt-1 text-sm text-slate-500">
            All purchase requisitions are stored in Supabase Postgres. Click a record to inspect or update its status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadPurchaseRequests()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#13294B] shadow-2xs transition hover:bg-[#F4F8FE]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#3B82F6] ${requestsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105"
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
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <TextInput
                  placeholder="Search ID, title, item..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 py-2 text-xs"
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
                        ? 'bg-[#13294B] text-white'
                        : 'bg-[#F2F7FD] text-slate-600 hover:bg-[#E4EFFB]'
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
          keyField="_id"
          loading={requestsLoading}
          error={requestsError}
          onRetry={() => loadPurchaseRequests()}
          emptyTitle="No purchase requests found"
          emptyDescription="Submit a new purchase request or clear your active status/search filters."
          onRowClick={(row) => setSelectedRequestId(row._id)}
        />
      </Card>

      <RequestDetailModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
