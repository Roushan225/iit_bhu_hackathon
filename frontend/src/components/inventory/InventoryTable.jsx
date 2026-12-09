import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

const PAGE_SIZE = 6;

export default function InventoryTable({
  items,
  totalCount,
  categories,
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  sortBy,
  setSortBy,
  loading,
  onViewItem,
  onEditItem,
}) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter, sortBy]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginatedItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const columns = [
    {
      key: 'id',
      label: 'Item ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2563EB]">{row.id}</span>,
    },
    {
      key: 'productName',
      label: 'Product & Category',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.productName}</p>
          <p className="text-[11px] text-slate-500">
            {row.category} • {row.storageLocation}
          </p>
        </div>
      ),
    },
    {
      key: 'sku',
      label: 'SKU',
      render: (row) => (
        <span className="rounded-full border border-[#DCE7F5] bg-[#F5F9FF] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#13294B]">
          {row.sku}
        </span>
      ),
    },
    {
      key: 'availableQuantity',
      label: 'Available',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-[#13294B] tabular-nums">
          {row.availableQuantity} <span className="text-[11px] font-normal text-slate-400">{row.unitOfMeasurement}</span>
        </span>
      ),
    },
    {
      key: 'reservedQuantity',
      label: 'Reserved',
      align: 'right',
      render: (row) => <span className="tabular-nums text-slate-600">{row.reservedQuantity}</span>,
    },
    {
      key: 'minimumStockLevel',
      label: 'Min Level',
      align: 'right',
      render: (row) => <span className="tabular-nums text-slate-500">{row.minimumStockLevel}</span>,
    },
    {
      key: 'unitPrice',
      label: 'Unit Price',
      align: 'right',
      render: (row) => <span className="tabular-nums text-[#13294B]">{formatCurrency(row.unitPrice)}</span>,
    },
    {
      key: 'totalValue',
      label: 'Total Value',
      align: 'right',
      render: (row) => <span className="font-bold text-[#13294B] tabular-nums">{formatCurrency(row.totalValue)}</span>,
    },
    {
      key: 'stockStatus',
      label: 'Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.stockStatus)} dot>
          {row.stockStatus}
        </Badge>
      ),
    },
    {
      key: 'lastUpdated',
      label: 'Updated',
      render: (row) => <span className="font-mono text-xs text-slate-500">{row.lastUpdated}</span>,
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
              onViewItem(row);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#13294B] hover:bg-[#F2F7FD]"
          >
            <Eye className="h-3.5 w-3.5 text-[#3B82F6]" />
            View
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditItem(row);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#F2F7FD]"
            aria-label={`Edit ${row.productName}`}
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Inventory Directory"
        subtitle={`Showing ${items.length} of ${totalCount} saved inventory item(s)`}
        action={
          <SelectInput
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-48 py-2 text-xs"
            aria-label="Sort inventory items"
          >
            <option value="updated_desc">Recently Updated</option>
            <option value="name_asc">Product Name (A–Z)</option>
            <option value="stock_asc">Available Stock (Low–High)</option>
            <option value="value_desc">Total Value (High–Low)</option>
          </SelectInput>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[#EDF3FA] bg-[#F8FBFF] px-6 py-3.5">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <TextInput
            placeholder="Search product name or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 py-2 text-xs"
          />
        </div>

        <SelectInput
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-48 py-2 text-xs"
          aria-label="Filter by category"
        >
          <option value="All">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </SelectInput>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === status
                  ? 'bg-[#13294B] text-white'
                  : 'border border-[#DCE7F5] bg-white text-slate-600 hover:bg-[#EBF4FF]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={paginatedItems}
        loading={loading}
        onRowClick={onViewItem}
        emptyTitle="No inventory items match your filters"
        emptyDescription="Clear your search query or change the selected category/status filter."
      />

      {/* Pagination Footer */}
      {items.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-[#EDF3FA] px-6 py-3.5 text-xs text-slate-500">
          <span>
            Page <strong className="text-[#13294B]">{page}</strong> of{' '}
            <strong className="text-[#13294B]">{totalPages}</strong> ({items.length} items)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 font-semibold text-[#13294B] hover:bg-[#F2F7FD] disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 font-semibold text-[#13294B] hover:bg-[#F2F7FD] disabled:opacity-45"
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
