import { Edit3, Eye, Search } from 'lucide-react';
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
  const columns = [
    {
      key: 'id',
      label: 'Item ID',
      sortValue: (row) => row.id || row.sku || '',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2DD4BF]">{row.id || row.sku}</span>,
    },
    {
      key: 'productName',
      label: 'Product & Category',
      sortValue: (row) => row.productName || '',
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.productName}</p>
          <p className="text-[11px] text-slate-400">
            {row.category} • {row.storageLocation}
          </p>
        </div>
      ),
    },
    {
      key: 'sku',
      label: 'SKU',
      sortValue: (row) => row.sku || '',
      render: (row) => (
        <span className="rounded-full border border-white/[0.09] bg-[#06070A] px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-200">
          {row.sku}
        </span>
      ),
    },
    {
      key: 'availableQuantity',
      label: 'Available',
      align: 'right',
      sortValue: (row) => Number(row.availableQuantity || 0),
      render: (row) => (
        <span className="font-bold text-white tabular-nums">
          {row.availableQuantity} <span className="text-[11px] font-normal text-slate-500">{row.unitOfMeasurement}</span>
        </span>
      ),
    },
    {
      key: 'reservedQuantity',
      label: 'Reserved',
      align: 'right',
      sortValue: (row) => Number(row.reservedQuantity || 0),
      render: (row) => <span className="tabular-nums text-slate-400">{row.reservedQuantity}</span>,
    },
    {
      key: 'minimumStockLevel',
      label: 'Min Level',
      align: 'right',
      sortValue: (row) => Number(row.minimumStockLevel || 0),
      render: (row) => <span className="tabular-nums text-slate-400">{row.minimumStockLevel}</span>,
    },
    {
      key: 'unitPrice',
      label: 'Unit Price',
      align: 'right',
      sortValue: (row) => Number(row.unitPrice || 0),
      render: (row) => <span className="tabular-nums text-slate-200">{formatCurrency(row.unitPrice)}</span>,
    },
    {
      key: 'totalValue',
      label: 'Total Value',
      align: 'right',
      sortValue: (row) => Number(row.totalValue || 0),
      render: (row) => <span className="font-bold text-white tabular-nums">{formatCurrency(row.totalValue)}</span>,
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
      render: (row) => <span className="font-mono text-xs text-slate-400">{row.lastUpdated}</span>,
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
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <Eye className="h-3.5 w-3.5 text-[#2DD4BF]" />
            View
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditItem(row);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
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
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] bg-[#06070A]/50 px-6 py-3.5">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <TextInput
            placeholder="Search product name or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="py-2 pl-9 text-xs"
          />
        </div>

        <SelectInput
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full py-2 text-xs sm:w-48"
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
                  ? 'bg-[#2DD4BF] text-[#06070A]'
                  : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={items}
        keyField="sku"
        loading={loading}
        pageSize={PAGE_SIZE}
        resetPageKey={`${search}|${categoryFilter}|${statusFilter}|${sortBy}`}
        onRowClick={onViewItem}
        emptyTitle="No inventory items match your filters"
        emptyDescription="Clear your search query or change the selected category/status filter."
      />
    </Card>
  );
}
