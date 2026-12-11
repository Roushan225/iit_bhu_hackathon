import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingSkeleton } from './StateFeedback';

export default function DataTable({
  columns,
  data,
  keyField = 'id',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  onRowClick,
  ariaLabel = 'Data table',
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const sortedData = useMemo(() => {
    if (!data || !sortConfig.key) return data || [];
    const col = columns.find((c) => c.key === sortConfig.key);
    const getVal = col?.sortValue || ((row) => row[sortConfig.key]);

    return [...data].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortConfig]);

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

  const toggleSort = (key) => {
    setSortConfig((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
  };

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
      className="overflow-x-auto focus-visible:rounded-b-[18px]"
    >
      <table className="w-full border-separate border-spacing-0 text-left">
        <thead className="sticky top-0 z-10">
          <tr className="bg-[#F6F8F7]">
            {columns.map((col) => {
              const isSorted = sortConfig.key === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={`border-b border-[#E5EAE7] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.07em] text-[#5E6D67] ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.headerClassName || ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 rounded-md py-0.5 text-left uppercase transition-colors hover:text-[#16231E] ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortConfig.direction === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#175240]" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#175240]" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-45" aria-hidden="true" />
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
        <tbody className="text-sm">
          {sortedData.map((row, idx) => (
            <tr
              key={row[keyField] ?? idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`group transition-colors duration-150 ${
                onRowClick
                  ? 'cursor-pointer hover:bg-[#EAF3EF]/60'
                  : 'hover:bg-[#F5F8F6]'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`border-b border-[#EEF2EF] px-5 py-4 align-middle text-[#2A3934] group-last:border-b-0 ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.cellClassName || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
