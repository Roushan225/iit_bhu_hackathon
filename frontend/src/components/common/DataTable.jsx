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
  onRowClick,
}) {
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
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#E8F0FA] bg-[#F6FAFF]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${
                  col.align === 'right' ? 'text-right' : ''
                } ${col.headerClassName || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFF5FC] text-sm">
          {data.map((row) => (
            <tr
              key={row[keyField]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors duration-150 ${
                onRowClick ? 'cursor-pointer hover:bg-[#F3F8FE]' : 'hover:bg-[#F7FAFF]'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-5 py-4 align-middle text-slate-700 ${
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
