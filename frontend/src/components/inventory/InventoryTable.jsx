import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Search,
} from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { SelectInput, TextInput } from '../common/FormControls';
import { EmptyState, LoadingSkeleton } from '../common/StateFeedback';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

const PAGE_SIZE_OPTIONS = [10, 25, 50];

function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  if (current > 3) pages.push('…');
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p += 1) {
    pages.push(p);
  }
  if (current < total - 2) pages.push('…');
  pages.push(total);
  return pages;
}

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
  const [pageSize, setPageSize] = useState(10);
  const [headerSort, setHeaderSort] = useState({ key: null, direction: 'asc' });

  const sortedItems = useMemo(() => {
    if (!headerSort.key) return items;
    const { key, direction } = headerSort;
    const factor = direction === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      if (key === 'availableQuantity' || key === 'totalValue') {
        return (Number(a[key] || 0) - Number(b[key] || 0)) * factor;
      }
      return String(a[key] || '').localeCompare(String(b[key] || ''), undefined, { numeric: true }) * factor;
    });
  }, [items, headerSort]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter, sortBy, pageSize, headerSort]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const startIndex = (page - 1) * pageSize;
  const paginatedItems = sortedItems.slice(startIndex, startIndex + pageSize);
  const hasActiveFilters = Boolean(search.trim() || categoryFilter !== 'All' || statusFilter !== 'All');

  const toggleHeaderSort = (key) => {
    setHeaderSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
  };

  const renderSortIcon = (key) => {
    if (headerSort.key !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-45" aria-hidden="true" />;
    }
    return headerSort.direction === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#5B21B6]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#5B21B6]" aria-hidden="true" />
    );
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setStatusFilter('All');
  };

  const pageNumbers = buildPageNumbers(page, totalPages);

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Inventory Directory"
        subtitle={`Showing ${sortedItems.length} of ${totalCount} saved inventory item(s)`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              value={sortBy}
              onChange={(e) => {
                setHeaderSort({ key: null, direction: 'asc' });
                setSortBy(e.target.value);
              }}
              className="w-full py-2 text-xs sm:w-48"
              aria-label="Sort inventory items"
            >
              <option value="updated_desc">Recently Updated</option>
              <option value="name_asc">Product Name (A–Z)</option>
              <option value="stock_asc">Available Stock (Low–High)</option>
              <option value="value_desc">Total Value (High–Low)</option>
            </SelectInput>
          </div>
        }
      />

      {/* Responsive Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-[#ECEEF6] bg-[#FAF9FD] px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <TextInput
              placeholder="Search product, SKU, location..."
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
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-[#1E1B4B] text-white'
                  : 'border border-[#E4E6F1] bg-white text-slate-600 hover:bg-[#F3F0FF]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : sortedItems.length === 0 ? (
        <EmptyState
          title="No inventory items match your filters"
          description="Clear your search query or change the selected category/status filter."
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl border border-[#E4E6F1] bg-white px-4 py-2 text-xs font-semibold text-[#1E1B4B] shadow-2xs transition hover:bg-[#F3F0FF]"
              >
                Clear filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {/* Mobile & Narrow Tablet Card List (< md) */}
          <div className="divide-y divide-[#F1F1F7] md:hidden">
            {paginatedItems.map((row) => (
              <div
                key={row.id}
                onClick={() => onViewItem(row)}
                className="cursor-pointer space-y-3 p-4 transition-colors hover:bg-[#FAF9FD]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[#5B21B6]">{row.id}</span>
                      <span className="rounded-full border border-[#E4E6F1] bg-[#F8F7FC] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1E1B4B]">
                        {row.sku}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-sm font-bold text-[#1E1B4B]">{row.productName}</h3>
                    <p className="truncate text-xs text-slate-500">
                      {row.category} · {row.storageLocation}
                    </p>
                  </div>
                  <Badge variant={getStatusVariant(row.stockStatus)} dot>
                    {row.stockStatus}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#ECEEF6] bg-[#FAF9FD] p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Available</p>
                    <p className="mt-0.5 font-bold tabular-nums text-[#1E1B4B]">
                      {row.availableQuantity}{' '}
                      <span className="text-[10px] font-normal text-slate-400">{row.unitOfMeasurement}</span>
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      Res {row.reservedQuantity} · Min {row.minimumStockLevel}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Unit Price</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-[#1E1B4B]">
                      {formatCurrency(row.unitPrice)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Total Value</p>
                    <p className="mt-0.5 font-bold tabular-nums text-[#1E1B4B]">
                      {formatCurrency(row.totalValue)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[11px] text-slate-400">Updated {row.lastUpdated}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewItem(row);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B4B] hover:bg-[#F8F7FC]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#4F46E5]" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditItem(row);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#F8F7FC]"
                      aria-label={`Edit ${row.productName}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop & Tablet Responsive Table (>= md) */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Inventory directory table"
            className="hidden overflow-x-auto md:block"
          >
            <table className="w-full border-separate border-spacing-0 text-left">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#F8F7FC]">
                  <th
                    scope="col"
                    className="border-b border-[#ECEEF6] px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHeaderSort('productName')}
                      className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1E1B4B]"
                    >
                      <span>Product &amp; SKU</span>
                      {renderSortIcon('productName')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#ECEEF6] px-4 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHeaderSort('availableQuantity')}
                      className="inline-flex flex-row-reverse items-center gap-1 uppercase transition-colors hover:text-[#1E1B4B]"
                    >
                      <span>Stock</span>
                      {renderSortIcon('availableQuantity')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#ECEEF6] px-4 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHeaderSort('totalValue')}
                      className="inline-flex flex-row-reverse items-center gap-1 uppercase transition-colors hover:text-[#1E1B4B]"
                    >
                      <span>Value</span>
                      {renderSortIcon('totalValue')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#ECEEF6] px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHeaderSort('stockStatus')}
                      className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1E1B4B]"
                    >
                      <span>Status</span>
                      {renderSortIcon('stockStatus')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="hidden border-b border-[#ECEEF6] px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap xl:table-cell"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHeaderSort('lastUpdated')}
                      className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1E1B4B]"
                    >
                      <span>Updated</span>
                      {renderSortIcon('lastUpdated')}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#ECEEF6] px-5 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {paginatedItems.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onViewItem(row)}
                    className="group cursor-pointer transition-colors duration-150 hover:bg-[#F5F3FF]/70"
                  >
                    <td className="border-b border-[#F1F1F7] px-5 py-4 align-middle group-last:border-b-0">
                      <div className="min-w-[180px] max-w-[320px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#5B21B6]">{row.id}</span>
                          <span className="rounded-full border border-[#E4E6F1] bg-[#F8F7FC] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1E1B4B]">
                            {row.sku}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-semibold text-[#1E1B4B]">{row.productName}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {row.category} · {row.storageLocation}
                        </p>
                      </div>
                    </td>

                    <td className="border-b border-[#F1F1F7] px-4 py-4 text-right align-middle whitespace-nowrap group-last:border-b-0">
                      <p className="font-bold tabular-nums text-[#1E1B4B]">
                        {row.availableQuantity}{' '}
                        <span className="text-[11px] font-normal text-slate-400">{row.unitOfMeasurement}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                        Res {row.reservedQuantity} · Min {row.minimumStockLevel}
                      </p>
                    </td>

                    <td className="border-b border-[#F1F1F7] px-4 py-4 text-right align-middle whitespace-nowrap group-last:border-b-0">
                      <p className="font-bold tabular-nums text-[#1E1B4B]">{formatCurrency(row.totalValue)}</p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                        {formatCurrency(row.unitPrice)} / unit
                      </p>
                    </td>

                    <td className="border-b border-[#F1F1F7] px-4 py-4 align-middle whitespace-nowrap group-last:border-b-0">
                      <Badge variant={getStatusVariant(row.stockStatus)} dot>
                        {row.stockStatus}
                      </Badge>
                    </td>

                    <td className="hidden border-b border-[#F1F1F7] px-4 py-4 align-middle whitespace-nowrap font-mono text-xs text-slate-500 group-last:border-b-0 xl:table-cell">
                      {row.lastUpdated}
                    </td>

                    <td className="border-b border-[#F1F1F7] px-5 py-4 text-right align-middle whitespace-nowrap group-last:border-b-0">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewItem(row);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E1B4B] transition-colors hover:bg-[#F3F0FF]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#4F46E5]" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditItem(row);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-[#F3F0FF] hover:text-[#1E1B4B]"
                          aria-label={`Edit ${row.productName}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Scalable Pagination & Rows-Per-Page Footer */}
          <div className="flex flex-col gap-3 border-t border-[#ECEEF6] bg-[#FAF9FD]/60 px-4 py-3.5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-[#1E1B4B] tabular-nums">
                  {startIndex + 1}–{Math.min(startIndex + pageSize, sortedItems.length)}
                </strong>{' '}
                of <strong className="text-[#1E1B4B] tabular-nums">{sortedItems.length}</strong> items
              </span>

              <label className="inline-flex items-center gap-1.5">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  aria-label="Rows per page"
                  className="rounded-lg border border-[#E4E6F1] bg-white px-2 py-1 text-xs font-semibold text-[#1E1B4B] focus:border-[#5B21B6] focus:outline-none"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-2.5 py-1.5 font-semibold text-[#1E1B4B] transition-colors hover:bg-[#F3F0FF] disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>

                <div className="hidden items-center gap-1 sm:flex">
                  {pageNumbers.map((num, idx) =>
                    num === '…' ? (
                      <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
                        …
                      </span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPage(num)}
                        aria-current={page === num ? 'page' : undefined}
                        className={`min-w-[30px] rounded-xl px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                          page === num
                            ? 'bg-[#1E1B4B] text-white'
                            : 'border border-[#E4E6F1] bg-white text-slate-600 hover:bg-[#F3F0FF] hover:text-[#1E1B4B]'
                        }`}
                      >
                        {num}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-2.5 py-1.5 font-semibold text-[#1E1B4B] transition-colors hover:bg-[#F3F0FF] disabled:opacity-45"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
