import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput } from '../common/FormControls';
import { getStatusVariant } from '../../utils/formatters';

function getActorBadgeVariant(actorType) {
  if (actorType === 'User') return 'teal';
  if (actorType === 'System') return 'navy';
  return 'sky';
}

export default function ActivityLogDirectoryTable({
  logs = [],
  totalCount = 0,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onInspectLog,
}) {
  const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const paginated = logs.slice(start, start + pageSize);

  const columns = [
    {
      key: 'eventId',
      label: 'Event ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2563EB]">{row.eventId}</span>,
    },
    {
      key: 'timestamp',
      label: 'Date & Time',
      render: (row) => <span className="font-mono text-xs text-slate-600 tabular-nums">{row.timestamp}</span>,
    },
    {
      key: 'actorName',
      label: 'Actor Name',
      render: (row) => <span className="text-xs font-semibold text-[#13294B]">{row.actorName}</span>,
    },
    {
      key: 'actorType',
      label: 'Actor Type',
      render: (row) => <Badge variant={getActorBadgeVariant(row.actorType)}>{row.actorType}</Badge>,
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => <span className="text-xs font-semibold text-[#13294B]">{row.action}</span>,
    },
    {
      key: 'module',
      label: 'Module',
      render: (row) => (
        <span className="rounded-lg border border-[#E2ECF7] bg-[#F8FBFF] px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {row.module}
        </span>
      ),
    },
    {
      key: 'relatedEntityId',
      label: 'Related Entity ID',
      render: (row) => <span className="font-mono text-xs font-medium text-[#2563EB]">{row.relatedEntityId}</span>,
    },
    {
      key: 'description',
      label: 'Description',
      render: (row) => (
        <span className="block max-w-[240px] truncate text-xs text-slate-600" title={row.description}>
          {row.description}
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
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspectLog?.(row);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EBF4FF]"
        >
          <Eye className="h-3.5 w-3.5" />
          Details
        </button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Activity Log Directory"
        subtitle={`Showing ${logs.length} matching events out of ${totalCount} total records`}
        action={
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Rows:</span>
            <SelectInput
              value={pageSize}
              onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
              className="w-20 py-1.5 text-xs"
            >
              <option value={6}>6</option>
              <option value={12}>12</option>
              <option value={20}>20</option>
            </SelectInput>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={paginated}
        keyField="eventId"
        onRowClick={(row) => onInspectLog?.(row)}
        emptyTitle="No matching activity events"
        emptyDescription="Adjust your search query, actor type, module, status, or date range filters."
      />

      {logs.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#EDF3FA] px-6 py-3.5 text-xs text-slate-500 sm:flex-row">
          <span>
            Page <strong className="text-[#13294B]">{safePage}</strong> of{' '}
            <strong className="text-[#13294B]">{totalPages}</strong> ({logs.length} matching events)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1.5 font-semibold text-[#13294B] transition hover:bg-[#F2F7FD] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => onPageChange?.(num)}
                className={`h-7 min-w-7 rounded-lg px-2 font-semibold transition ${
                  num === safePage
                    ? 'bg-[#13294B] text-white'
                    : 'border border-[#DCE7F5] bg-white text-slate-600 hover:bg-[#F2F7FD]'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange?.(Math.min(totalPages, safePage + 1))}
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
