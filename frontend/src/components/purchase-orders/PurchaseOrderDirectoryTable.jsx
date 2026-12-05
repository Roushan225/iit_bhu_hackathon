import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  RotateCcw,
  Search,
} from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { PO_STATUSES } from '../../data/purchaseOrderData';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function PurchaseOrderDirectoryTable({
  orders = [],
  onViewDetails,
  onEditDraft,
  onDuplicatePO,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState('poDate');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const vendorNames = useMemo(
    () => Array.from(new Set(orders.map((o) => o.vendorName))).sort(),
    [orders]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = orders.filter((po) => {
      const matchesSearch =
        !q ||
        po.poNumber.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q) ||
        po.requestId.toLowerCase().includes(q) ||
        po.itemName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || po.status === statusFilter;
      const matchesVendor = vendorFilter === 'All' || po.vendorName === vendorFilter;
      const matchesDate = !dateFilter || po.poDate === dateFilter;
      return matchesSearch && matchesStatus && matchesVendor && matchesDate;
    });

    const sorted = [...filtered].sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === 'totalAmount' || sortBy === 'quantity') {
        valA = Number(valA) || 0;
        valB = Number(valB) || 0;
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }

      const strA = String(valA || '').toLowerCase();
      const strB = String(valB || '').toLowerCase();
      if (strA < strB) return sortDir === 'asc' ? -1 : 1;
      if (strA > strB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [orders, search, statusFilter, vendorFilter, dateFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setVendorFilter('All');
    setDateFilter('');
    setPage(1);
  };

  const renderSortHeader = (label, field, alignRight = false) => (
    <button
      type="button"
      onClick={() => handleSort(field)}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-[#13294B] ${
        alignRight ? 'ml-auto' : ''
      }`}
    >
      <span>{label}</span>
      <ArrowDownUp className={`h-3 w-3 ${sortBy === field ? 'text-[#2563EB]' : 'text-slate-400'}`} />
    </button>
  );

  const columns = [
    {
      key: 'poNumber',
      label: renderSortHeader('PO Number', 'poNumber'),
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-bold text-[#2563EB]">{row.poNumber}</span>
          {row.isRecommendedQuote && (
            <span className="mt-0.5 block text-[10px] font-semibold text-[#0F766E]">Recommended Quote</span>
          )}
        </div>
      ),
    },
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-medium text-[#13294B]">{row.requestId}</span>,
    },
    {
      key: 'vendorName',
      label: renderSortHeader('Vendor Name', 'vendorName'),
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-[#13294B]">{row.vendorName}</p>
          <p className="text-[11px] text-slate-500">{row.department}</p>
        </div>
      ),
    },
    {
      key: 'itemName',
      label: 'Purchase Item',
      render: (row) => (
        <div className="max-w-[210px]">
          <p className="truncate text-xs font-semibold text-[#13294B]" title={row.itemName}>
            {row.itemName}
          </p>
          {row.sku && <p className="font-mono text-[10px] text-slate-400">{row.sku}</p>}
        </div>
      ),
    },
    {
      key: 'quantity',
      label: renderSortHeader('Qty', 'quantity', true),
      align: 'right',
      render: (row) => <span className="text-xs font-semibold text-[#13294B] tabular-nums">{row.quantity}</span>,
    },
    {
      key: 'totalAmount',
      label: renderSortHeader('Total Amount', 'totalAmount', true),
      align: 'right',
      render: (row) => (
        <span className="text-xs font-bold text-[#13294B] tabular-nums">{formatINR(row.totalAmount)}</span>
      ),
    },
    {
      key: 'poDate',
      label: renderSortHeader('Created', 'poDate'),
      render: (row) => <span className="font-mono text-xs text-slate-600 tabular-nums">{row.poDate}</span>,
    },
    {
      key: 'expectedDeliveryDate',
      label: renderSortHeader('Expected Delivery', 'expectedDeliveryDate'),
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 tabular-nums">{row.expectedDeliveryDate}</span>
      ),
    },
    {
      key: 'status',
      label: renderSortHeader('PO Status', 'status'),
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails?.(row);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EBF4FF]"
            title="View PO Details & Preview"
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </button>

          {row.status === 'Draft' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditDraft?.(row);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#BDECE4] bg-[#E6F8F5] px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#D1F4EE]"
              title="Edit Draft PO"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicatePO?.(row);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2ECF7] bg-[#F8FBFF] px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-[#EDF4FC] hover:text-[#13294B]"
            title="Duplicate as Draft PO"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const hasActiveFilters = search || statusFilter !== 'All' || vendorFilter !== 'All' || dateFilter;

  return (
    <Card>
      <CardHeader
        title="Purchase Order Directory"
        subtitle={`Showing ${filteredAndSorted.length} of ${orders.length} purchase orders (click any row for formal PO preview)`}
        action={
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Rows:</span>
            <SelectInput
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="w-20 py-1.5 text-xs"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </SelectInput>
          </div>
        }
      />

      {/* Search & Filters Bar */}
      <div className="border-b border-[#EDF3FA] bg-[#FAFBFD] px-6 py-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search PO number, vendor, or PR ID..."
              className="pl-9"
            />
          </div>

          <div className="md:col-span-3">
            <SelectInput
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Statuses</option>
              {PO_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="md:col-span-3">
            <SelectInput
              value={vendorFilter}
              onChange={(e) => {
                setVendorFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Vendors</option>
              {vendorNames.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="flex items-center gap-2 md:col-span-2">
            <TextInput
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              title="Filter by Creation Date"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE7F5] bg-white px-2.5 text-slate-500 hover:bg-[#EBF4FF] hover:text-[#2563EB]"
                title="Reset Filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Directory Table */}
      <DataTable
        columns={columns}
        data={paginatedData}
        keyField="id"
        onRowClick={(row) => onViewDetails?.(row)}
        emptyTitle="No matching purchase orders"
        emptyDescription="Try clearing filters or create a new draft purchase order."
      />

      {/* Pagination Footer */}
      {filteredAndSorted.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#EDF3FA] px-6 py-3.5 text-xs text-slate-500 sm:flex-row">
          <span>
            Page <strong className="text-[#13294B]">{safePage}</strong> of{' '}
            <strong className="text-[#13294B]">{totalPages}</strong> ({filteredAndSorted.length} records)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1.5 font-semibold text-[#13294B] transition hover:bg-[#F2F7FD] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`h-7 min-w-7 rounded-lg px-2 font-semibold transition ${
                  pageNum === safePage
                    ? 'bg-[#13294B] text-white'
                    : 'border border-[#DCE7F5] bg-white text-slate-600 hover:bg-[#F2F7FD]'
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1.5 font-semibold text-[#13294B] transition hover:bg-[#F2F7FD] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
