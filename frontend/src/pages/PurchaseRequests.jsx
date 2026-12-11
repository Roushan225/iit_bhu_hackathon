import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, RefreshCw, Search } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { TextInput } from '../components/common/FormControls';
import PageHeader from '../components/common/PageHeader';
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
        (req.requestedBy || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [purchaseRequests, statusFilter, search]);

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      sortable: true,
      render: (row) => <span className="font-mono text-xs font-bold text-[#5B21B6]">{row.requestId}</span>,
    },
    {
      key: 'title',
      label: 'Title & Product',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-[#1E1B4B]">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.itemName} · {row.category}
          </p>
        </div>
      ),
    },
    {
      key: 'requestedBy',
      label: 'Requester',
      sortable: true,
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-[#1E1B4B]">{row.requestedBy}</p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Qty & Est. Total',
      align: 'right',
      sortable: true,
      sortValue: (row) => Number(row.estimatedTotalCost) || 0,
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="font-bold text-[#1E1B4B]">{formatCurrency(row.estimatedTotalCost, false, row.currency)}</p>
          <p className="text-[11px] text-slate-500">
            {row.quantity} × {formatCurrency(row.estimatedUnitPrice, false, row.currency)}
          </p>
        </div>
      ),
    },
    {
      key: 'requiredDeliveryDate',
      label: 'Target Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">
          {String(row.requiredDeliveryDate).slice(0, 10)}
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
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            to={'/ai-workspace?request=' + encodeURIComponent(row.requestId)}
            variant="ghost"
            size="sm"
            onClick={(e) => e.stopPropagation()}
          >
            Evaluation
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRequestId(row._id);
            }}
          >
            <Eye className="h-3.5 w-3.5 text-[#4F46E5]" />
            Manage
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Requisition Ledger"
        title="Purchase Requests"
        subtitle="All purchase requisitions stored in the procurement database. Click any row to inspect or update its status."
        actions={
          <>
            <Button variant="secondary" onClick={() => loadPurchaseRequests()} loading={requestsLoading}>
              <RefreshCw className={`h-3.5 w-3.5 text-[#4F46E5] ${requestsLoading ? 'hidden' : ''}`} />
              Refresh
            </Button>
            <Button to="/requests/new" variant="primary">
              <FilePlus2 className="h-4 w-4" />
              New Purchase Request
            </Button>
          </>
        }
      />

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
                        ? 'bg-[#1E1B4B] text-white'
                        : 'bg-[#F8F7FC] text-slate-600 hover:bg-[#E4EFFB]'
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
