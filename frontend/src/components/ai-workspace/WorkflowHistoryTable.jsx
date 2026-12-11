import { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { TextInput } from '../common/FormControls';
import { getStatusVariant } from '../../utils/formatters';

export default function WorkflowHistoryTable({
  workflows,
  activeWorkflowId,
  onSelectWorkflow,
  onViewRecommendation,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((w) => {
      const matchesSearch =
        !q ||
        w.workflowId.toLowerCase().includes(q) ||
        w.requestId.toLowerCase().includes(q) ||
        w.requestTitle.toLowerCase().includes(q) ||
        w.finalRecommendation.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || w.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [workflows, search, statusFilter]);

  const columns = [
    {
      key: 'workflowId',
      label: 'Workflow ID',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-[#175240]">
          {row.workflowId}
          {row.workflowId === activeWorkflowId && (
            <span className="ml-1.5 rounded-full bg-[#EAF3EF] px-2 py-0.5 text-[10px] font-semibold">Active</span>
          )}
        </span>
      ),
    },
    {
      key: 'requestTitle',
      label: 'Purchase Request',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#16231E]">{row.requestTitle}</p>
          <p className="font-mono text-[11px] text-slate-400">{row.requestId}</p>
        </div>
      ),
    },
    {
      key: 'startedDate',
      label: 'Started Date',
      render: (row) => <span className="font-mono text-xs text-slate-600">{row.startedDate}</span>,
    },
    {
      key: 'agentsInvolved',
      label: 'Agents',
      align: 'right',
      render: (row) => <span className="font-semibold text-[#16231E] tabular-nums">{row.agentsInvolved}</span>,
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
      key: 'finalRecommendation',
      label: 'Final Recommendation',
      render: (row) => <span className="text-xs font-medium text-slate-700">{row.finalRecommendation}</span>,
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
              onSelectWorkflow(row.workflowId);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE3DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#16231E] hover:bg-[#F5F8F6]"
          >
            <Eye className="h-3.5 w-3.5 text-[#1B5E4A]" />
            Timeline
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewRecommendation(row.workflowId);
            }}
            className="rounded-xl bg-[#EAF3EF] px-2.5 py-1.5 text-xs font-semibold text-[#175240] hover:bg-[#E2EFE9]"
          >
            Report
          </button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Saved Workflow History"
        subtitle={`Showing ${filtered.length} of ${workflows.length} workflow run(s) saved in Postgres`}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <TextInput
                placeholder="Search workflow, PR, vendor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {['All', 'Completed', 'Awaiting Approval', 'Needs Attention', 'Rejected'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === tab
                      ? 'bg-[#16231E] text-white'
                      : 'border border-[#DCE3DF] bg-white text-slate-600 hover:bg-[#EAF3EF]'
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
        data={filtered}
        keyField="workflowId"
        onRowClick={(row) => onSelectWorkflow(row.workflowId)}
        emptyTitle="No workflows match your filters"
        emptyDescription="Clear your search query or change the workflow status filter."
      />
    </Card>
  );
}
