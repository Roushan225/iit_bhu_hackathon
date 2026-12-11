import { useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, Eye, RotateCcw, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { APPROVAL_PRIORITIES, APPROVAL_STATUSES } from '../../data/approvalData';
import { formatINR, getStatusVariant } from '../../utils/formatters';

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

export default function ApprovalInboxTable({ approvals = [], onSelectApproval }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [sortBy, setSortBy] = useState('submissionDate');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const departments = useMemo(
    () => Array.from(new Set(approvals.map((a) => a.department))).sort(),
    [approvals]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = approvals.filter((item) => {
      const matchesSearch =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.poNumber.toLowerCase().includes(q) ||
        item.requestId.toLowerCase().includes(q) ||
        item.vendorName.toLowerCase().includes(q) ||
        item.itemName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || item.approvalStatus === statusFilter;
      const matchesPriority = priorityFilter === 'All' || item.priority === priorityFilter;
      const matchesDepartment = departmentFilter === 'All' || item.department === departmentFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesDepartment;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'requestedAmount') {
        const diff = (Number(a.requestedAmount) || 0) - (Number(b.requestedAmount) || 0);
        return sortDir === 'asc' ? diff : -diff;
      }
      if (sortBy === 'priority') {
        const diff = (PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0);
        return sortDir === 'asc' ? diff : -diff;
      }
      const strA = String(a[sortBy] || '').toLowerCase();
      const strB = String(b[sortBy] || '').toLowerCase();
      if (strA < strB) return sortDir === 'asc' ? -1 : 1;
      if (strA > strB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [approvals, search, statusFilter, priorityFilter, departmentFilter, sortBy, sortDir]);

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
      setSortDir(field === 'requestedAmount' || field === 'priority' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setDepartmentFilter('All');
    setPage(1);
  };

  const renderSortHeader = (label, field, alignRight = false) => (
    <button
      type="button"
      onClick={() => handleSort(field)}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-[#16231E] ${
        alignRight ? 'ml-auto' : ''
      }`}
    >
      <span>{label}</span>
      <ArrowDownUp className={`h-3 w-3 ${sortBy === field ? 'text-[#175240]' : 'text-slate-400'}`} />
    </button>
  );

  const columns = [
    {
      key: 'id',
      label: 'Approval ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#175240]">{row.id}</span>,
    },
    {
      key: 'poNumber',
      label: 'PO Number',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold text-[#16231E]">{row.poNumber}</span>
          <p className="text-[10px] text-slate-400">{row.poStatus}</p>
        </div>
      ),
    },
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs text-slate-600">{row.requestId}</span>,
    },
    {
      key: 'itemName',
      label: 'Purchase Item',
      render: (row) => (
        <div className="max-w-[200px]">
          <p className="truncate text-xs font-semibold text-[#16231E]" title={row.itemName}>
            {row.itemName}
          </p>
          <p className="text-[11px] text-slate-500">Qty: {row.quantity}</p>
        </div>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor Name',
      render: (row) => <span className="text-xs font-medium text-[#16231E]">{row.vendorName}</span>,
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) => <span className="text-xs text-slate-600">{row.department}</span>,
    },
    {
      key: 'requestedAmount',
      label: renderSortHeader('Requested Amount', 'requestedAmount', true),
      align: 'right',
      render: (row) => (
        <span className="text-xs font-bold text-[#16231E] tabular-nums">{formatINR(row.requestedAmount)}</span>
      ),
    },
    {
      key: 'submittedBy',
      label: 'Submitted By',
      render: (row) => <span className="text-xs text-slate-600">{row.submittedBy}</span>,
    },
    {
      key: 'submissionDate',
      label: renderSortHeader('Submission Date', 'submissionDate'),
      render: (row) => <span className="font-mono text-xs text-slate-600 tabular-nums">{row.submissionDate}</span>,
    },
    {
      key: 'priority',
      label: renderSortHeader('Priority', 'priority'),
      render: (row) => (
        <Badge variant={getStatusVariant(row.priority)} dot>
          {row.priority}
        </Badge>
      ),
    },
    {
      key: 'approvalStatus',
      label: 'Approval Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.approvalStatus)} dot>
          {row.approvalStatus}
        </Badge>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectApproval?.(row);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#175240] transition hover:bg-[#EAF3EF]"
        >
          <Eye className="h-3.5 w-3.5" />
          Review
        </button>
      ),
    },
  ];

  const hasFilters =
    search || statusFilter !== 'All' || priorityFilter !== 'All' || departmentFilter !== 'All';

  return (
    <Card>
      <CardHeader
        title="Approval Inbox"
        subtitle={`Showing ${filteredAndSorted.length} of ${approvals.length} authorization requests (click any row to inspect & decide)`}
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

      {/* Search & Filters */}
      <div className="border-b border-[#E8EFEA] bg-[#F7FAF8] px-6 py-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search PO number, PR ID, vendor, or item..."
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
              <option value="All">All Approval Statuses</option>
              {APPROVAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="md:col-span-2">
            <SelectInput
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Priorities</option>
              {APPROVAL_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="flex items-center gap-2 md:col-span-3">
            <SelectInput
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SelectInput>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE3DF] bg-white px-2.5 text-slate-500 hover:bg-[#EAF3EF] hover:text-[#175240]"
                title="Reset Filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={paginatedData}
        keyField="id"
        onRowClick={(row) => onSelectApproval?.(row)}
        emptyTitle="No matching approval requests"
        emptyDescription="Adjust your search query or filters to view other pending or reviewed approvals."
      />

      {filteredAndSorted.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E8EFEA] px-6 py-3.5 text-xs text-slate-500 sm:flex-row">
          <span>
            Page <strong className="text-[#16231E]">{safePage}</strong> of{' '}
            <strong className="text-[#16231E]">{totalPages}</strong> ({filteredAndSorted.length} requests)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2.5 py-1.5 font-semibold text-[#16231E] transition hover:bg-[#F5F8F6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`h-7 min-w-7 rounded-lg px-2 font-semibold transition ${
                  num === safePage
                    ? 'bg-[#16231E] text-white'
                    : 'border border-[#DCE3DF] bg-white text-slate-600 hover:bg-[#F5F8F6]'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE3DF] bg-white px-2.5 py-1.5 font-semibold text-[#16231E] transition hover:bg-[#F5F8F6] disabled:cursor-not-allowed disabled:opacity-45"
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
