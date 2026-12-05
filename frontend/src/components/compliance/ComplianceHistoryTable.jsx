import { useMemo, useState } from 'react';
import { Eye, FileCheck2, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import Modal from '../common/Modal';
import { getStatusVariant } from '../../utils/formatters';

export default function ComplianceHistoryTable({ history = [] }) {
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('All');
  const [selectedAudit, setSelectedAudit] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((entry) => {
      const matchesSearch =
        !q ||
        entry.reviewId.toLowerCase().includes(q) ||
        entry.requestId.toLowerCase().includes(q) ||
        entry.reviewedBy.toLowerCase().includes(q) ||
        entry.issuesIdentified.toLowerCase().includes(q) ||
        entry.actionTaken.toLowerCase().includes(q);
      const matchesResult = resultFilter === 'All' || entry.complianceResult === resultFilter;
      return matchesSearch && matchesResult;
    });
  }, [history, search, resultFilter]);

  const columns = [
    {
      key: 'reviewId',
      label: 'Audit ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2563EB]">{row.reviewId}</span>,
    },
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-semibold text-[#13294B]">{row.requestId}</span>,
    },
    {
      key: 'reviewedBy',
      label: 'Reviewed By',
      render: (row) => <span className="text-xs font-medium text-[#13294B]">{row.reviewedBy}</span>,
    },
    {
      key: 'reviewDate',
      label: 'Review Date',
      render: (row) => <span className="text-xs text-slate-600 tabular-nums">{row.reviewDate}</span>,
    },
    {
      key: 'complianceResult',
      label: 'Result',
      render: (row) => (
        <Badge variant={getStatusVariant(row.complianceResult)} dot>
          {row.complianceResult}
        </Badge>
      ),
    },
    {
      key: 'issuesIdentified',
      label: 'Issues Identified',
      render: (row) => <span className="block max-w-xs truncate text-xs text-slate-600">{row.issuesIdentified}</span>,
    },
    {
      key: 'actionTaken',
      label: 'Action Taken',
      render: (row) => <span className="block max-w-xs truncate text-xs font-medium text-[#13294B]">{row.actionTaken}</span>,
    },
    {
      key: 'actions',
      label: 'Evidence',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedAudit(row);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#D8E7FA] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#EBF4FF]"
        >
          <Eye className="h-3.5 w-3.5" />
          Audit Log
        </button>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader
          title="Audit Evidence & Review History"
          subtitle="Immutable-style demonstration log of completed compliance decisions and evidence notes"
          action={<Badge variant="navy">{history.length} Recorded Reviews</Badge>}
        />

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search audit ID, PR number, reviewer, or action taken..."
              className="pl-9"
            />
          </div>
          <SelectInput value={resultFilter} onChange={(e) => setResultFilter(e.target.value)}>
            <option value="All">All Compliance Results</option>
            <option value="Compliant">Compliant</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Non-Compliant">Non-Compliant</option>
            <option value="High Risk">High Risk</option>
          </SelectInput>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          keyField="reviewId"
          onRowClick={(row) => setSelectedAudit(row)}
          emptyTitle="No matching audit records"
          emptyDescription="Adjust your search query or result filter to view historical compliance reviews."
        />
      </Card>

      <Modal
        isOpen={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        title={selectedAudit ? `Audit Record ${selectedAudit.reviewId}` : 'Audit Evidence'}
        subtitle={selectedAudit ? `Purchase Request ${selectedAudit.requestId} • Reviewed ${selectedAudit.reviewDate}` : undefined}
        maxWidth="max-w-lg"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedAudit(null)}
              className="rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3c6d]"
            >
              Close
            </button>
          </div>
        }
      >
        {selectedAudit && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#DCE8F8] bg-[#F8FBFF] p-3.5">
              <div>
                <p className="text-slate-500">Reviewed By</p>
                <p className="mt-1 font-semibold text-[#13294B]">{selectedAudit.reviewedBy}</p>
              </div>
              <div>
                <p className="text-slate-500">Compliance Result</p>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedAudit.complianceResult)} dot>
                    {selectedAudit.complianceResult}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2ECF7] bg-white p-3.5">
              <p className="font-semibold text-[#13294B]">Issues Identified</p>
              <p className="mt-1 text-slate-600">{selectedAudit.issuesIdentified}</p>
            </div>

            <div className="rounded-xl border border-[#E2ECF7] bg-white p-3.5">
              <p className="font-semibold text-[#13294B]">Action Taken</p>
              <p className="mt-1 text-slate-600">{selectedAudit.actionTaken}</p>
            </div>

            <div className="rounded-xl border border-[#BDECE4] bg-[#E6F8F5] p-3.5">
              <p className="flex items-center gap-1.5 font-semibold text-[#0F766E]">
                <FileCheck2 className="h-3.5 w-3.5" />
                Audit Evidence Notes
              </p>
              <p className="mt-1 text-[#0F766E]">{selectedAudit.evidenceNotes}</p>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
