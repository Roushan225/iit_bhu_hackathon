import { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function PendingReviewsTable({ reviews, departments, onSelectReview }) {
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [validationFilter, setValidationFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = reviews.filter((r) => {
      const matchesSearch =
        !q ||
        r.requestId.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      const matchesDept = departmentFilter === 'All' || r.department === departmentFilter;
      const matchesVal = validationFilter === 'All' || r.budgetStatus === validationFilter;
      return matchesSearch && matchesDept && matchesVal;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'amount_desc') return b.requestedAmount - a.requestedAmount;
      if (sortBy === 'amount_asc') return a.requestedAmount - b.requestedAmount;
      return b.submissionDate.localeCompare(a.submissionDate);
    });
  }, [reviews, search, departmentFilter, validationFilter, sortBy]);

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#2563EB]">{row.requestId}</span>,
    },
    {
      key: 'itemName',
      label: 'Purchase Item',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.itemName}</p>
          <p className="text-[11px] text-slate-500">{row.vendorName}</p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) => <span className="text-xs font-medium text-[#13294B]">{row.department}</span>,
    },
    {
      key: 'requestedAmount',
      label: 'Requested Amount',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-[#13294B] tabular-nums">{formatINR(row.requestedAmount)}</span>
      ),
    },
    {
      key: 'availableBudget',
      label: 'Available Budget',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#0F766E] tabular-nums">{formatINR(row.availableBudget)}</span>
      ),
    },
    {
      key: 'submissionDate',
      label: 'Submitted',
      render: (row) => <span className="font-mono text-xs text-slate-500">{row.submissionDate}</span>,
    },
    {
      key: 'reviewStatus',
      label: 'Review Status',
      render: (row) => (
        <div className="flex flex-col gap-1 items-start">
          <Badge variant={getStatusVariant(row.reviewStatus)} dot>
            {row.reviewStatus}
          </Badge>
          <span className="text-[10px] font-medium text-slate-500">{row.budgetStatus}</span>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectReview(row);
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EBF4FF]"
        >
          <Eye className="h-3.5 w-3.5" />
          Review
        </button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Financial Reviews Queue"
        subtitle={`Showing ${filteredAndSorted.length} of ${reviews.length} financial review record(s)`}
        action={
          <SelectInput
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-44 py-2 text-xs"
            aria-label="Sort financial reviews"
          >
            <option value="date_desc">Newest First</option>
            <option value="amount_desc">Amount: High–Low</option>
            <option value="amount_asc">Amount: Low–High</option>
          </SelectInput>
        }
      />

      <div className="flex flex-wrap items-center gap-3 border-b border-[#EDF3FA] bg-[#F8FBFF] px-6 py-3.5">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <TextInput
            placeholder="Search ID, item, department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 py-2 text-xs"
          />
        </div>

        <SelectInput
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="w-full sm:w-48 py-2 text-xs"
          aria-label="Filter by department"
        >
          <option value="All">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={validationFilter}
          onChange={(e) => setValidationFilter(e.target.value)}
          className="w-full sm:w-48 py-2 text-xs"
          aria-label="Filter by validation status"
        >
          <option value="All">All Budget Statuses</option>
          <option value="Within Budget">Within Budget</option>
          <option value="Over Budget">Over Budget</option>
          <option value="Insufficient Budget">Insufficient Budget</option>
          <option value="Pending Validation">Pending Validation</option>
        </SelectInput>
      </div>

      <DataTable
        columns={columns}
        data={filteredAndSorted}
        onRowClick={onSelectReview}
        emptyTitle="No financial reviews match your filters"
        emptyDescription="Adjust your search query, department, or validation status filter."
      />
    </Card>
  );
}
