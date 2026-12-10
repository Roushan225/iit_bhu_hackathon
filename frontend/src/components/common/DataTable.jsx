import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingSkeleton } from './StateFeedback';
import { cn } from '../../lib/utils';

function getDefaultSortValue(row, col) {
  if (typeof col.sortValue === 'function') return col.sortValue(row);
  const raw = row?.[col.key];
  if (raw == null) return '';
  if (typeof raw === 'number') return raw;
  return String(raw).toLowerCase();
}

export default function DataTable({
  columns,
  data = [],
  keyField = 'id',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  onRowClick,
  searchable = false,
  searchPlaceholder = 'Search table...',
  defaultSort = null,
  pageSize = 0,
  resetPageKey = '',
  className = '',
}) {
  const [sortState, setSortState] = useState(defaultSort); // { key, dir: 'asc' | 'desc' }
  const [localSearch, setLocalSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetPageKey, localSearch, sortState]);

  const filteredData = useMemo(() => {
    if (!searchable || !localSearch.trim()) return data;
    const q = localSearch.trim().toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        if (col.key === 'actions') return false;
        const val = typeof col.sortValue === 'function' ? col.sortValue(row) : row?.[col.key];
        return val != null && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, searchable, localSearch, columns]);

  const sortedData = useMemo(() => {
    if (!sortState?.key) return filteredData;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col) return filteredData;

    return [...filteredData].sort((a, b) => {
      const va = getDefaultSortValue(a, col);
      const vb = getDefaultSortValue(b, col);
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), undefined, { numeric: true });
      }
      return sortState.dir === 'asc' ? cmp : -cmp;
    });
  }, [filteredData, sortState, columns]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(sortedData.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const displayedData = useMemo(() => {
    if (!pageSize || pageSize <= 0) return sortedData;
    return sortedData.slice((safePage - 1) * pageSize, safePage * pageSize);
  }, [sortedData, pageSize, safePage]);

  const toggleSort = (col) => {
    if (col.sortable === false || col.key === 'actions' || !col.label) return;
    setSortState((prev) => {
      if (!prev || prev.key !== col.key) return { key: col.key, dir: 'asc' };
      if (prev.dir === 'asc') return { key: col.key, dir: 'desc' };
      return null;
    });
  };

  if (error) {
    return (
      <div className="p-5">
        <ErrorBanner message={error} onRetry={onRetry} />
      </div>
    );
  }

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className={cn('space-y-0', className)}>
      {searchable && (
        <div className="border-b border-white/[0.07] bg-[#06070A]/40 px-5 py-3">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-xl border border-white/[0.09] bg-[#06070A] py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#2DD4BF]/50 focus:outline-none"
            />
          </div>
        </div>
      )}

      {sortedData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#06070A]/60">
                {columns.map((col) => {
                  const isSortable = col.sortable !== false && col.key !== 'actions' && Boolean(col.label);
                  const isSorted = sortState?.key === col.key;
                  const ariaSort = isSorted
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : isSortable
                    ? 'none'
                    : undefined;

                  return (
                    <th
                      key={col.key}
                      aria-sort={ariaSort}
                      className={cn(
                        'px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 select-none',
                        col.align === 'right' && 'text-right',
                        col.headerClassName
                      )}
                    >
                      {isSortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col)}
                          className={cn(
                            'inline-flex items-center gap-1.5 transition hover:text-[#2DD4BF] focus-visible:outline-none focus-visible:text-[#2DD4BF]',
                            col.align === 'right' && 'flex-row-reverse'
                          )}
                        >
                          <span>{col.label}</span>
                          {isSorted ? (
                            sortState.dir === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-[#2DD4BF]" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-[#2DD4BF]" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-45" />
                          )}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {displayedData.map((row, idx) => (
                <tr
                  key={row[keyField] ?? row.sku ?? row._id ?? idx}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'transition-colors duration-150',
                    onRowClick
                      ? 'cursor-pointer hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:-outline-offset-2'
                      : 'hover:bg-white/[0.02]'
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'px-5 py-3.5 align-middle text-slate-300',
                        col.align === 'right' && 'text-right',
                        col.cellClassName
                      )}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pageSize > 0 && sortedData.length > pageSize && (
        <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-3.5 text-xs text-slate-400">
          <span>
            Page <strong className="text-white">{safePage}</strong> of <strong className="text-white">{totalPages}</strong> (
            {sortedData.length} items)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-white/[0.09] bg-[#06070A] px-3 py-1.5 font-semibold text-slate-200 hover:text-white disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-white/[0.09] bg-[#06070A] px-3 py-1.5 font-semibold text-slate-200 hover:text-white disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
