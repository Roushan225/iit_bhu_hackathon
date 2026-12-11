import { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function ComplianceReviewCenter({ reviews, onSelectReview }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchesSearch =
        !q ||
        r.requestId.toLowerCase().includes(q) ||
        r.purchaseItem.toLowerCase().includes(q) ||
        r.vendor.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || r.overallResult === statusFilter;
      const matchesSeverity = severityFilter === 'All' || r.severity === severityFilter;
      return matchesSearch && matchesStatus && matchesSeverity;
    });
  }, [reviews, search, statusFilter, severityFilter]);

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-bold text-[#5B21B6]">{row.requestId}</span>,
    },
    {
      key: 'purchaseItem',
      label: 'Purchase Item & Dept',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#1E1B4B]">{row.purchaseItem}</p>
          <p className="text-[11px] text-slate-500">{row.department}</p>
        </div>
      ),
    },
    {
      key: 'vendor',
      label: 'Vendor',
      render: (row) => <span className="text-xs font-medium text-[#1E1B4B]">{row.vendor}</span>,
    },
    {
      key: 'quotationAmount',
      label: 'Quote Amount',
      align: 'right',
      render: (row) => <span className="font-bold text-[#1E1B4B] tabular-nums">{formatINR(row.quotationAmount)}</span>,
    },
    {
      key: 'vendorEligibilityStatus',
      label: 'Vendor Eligibility',
      render: (row) => (
        <Badge variant={getStatusVariant(row.vendorEligibilityStatus)}>{row.vendorEligibilityStatus}</Badge>
      ),
    },
    {
      key: 'requiredDocumentsStatus',
      label: 'Required Docs',
      render: (row) => (
        <Badge variant={getStatusVariant(row.requiredDocumentsStatus)}>{row.requiredDocumentsStatus}</Badge>
      ),
    },
    {
      key: 'policyVerificationStatus',
      label: 'Policy Check',
      render: (row) => (
        <Badge variant={getStatusVariant(row.policyVerificationStatus)}>{row.policyVerificationStatus}</Badge>
      ),
    },
    {
      key: 'overallResult',
      label: 'Compliance Result',
      render: (row) => (
        <Badge variant={getStatusVariant(row.overallResult)} dot>
          {row.overallResult}
        </Badge>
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
          className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-[#F3F0FF]"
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
        title="Compliance Review Center"
        subtitle={`Showing ${filtered.length} of ${reviews.length} purchase compliance review(s) (demo)`}
      />

      <div className="flex flex-wrap items-center gap-3 border-b border-[#EDF3FA] bg-[#FAF9FD] px-6 py-3.5">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <TextInput
            placeholder="Search request, item, vendor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 py-2 text-xs"
          />
        </div>

        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-48 py-2 text-xs"
          aria-label="Filter by compliance status"
        >
          <option value="All">All Compliance Statuses</option>
          <option value="Compliant">Compliant</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Requires Attention">Requires Attention</option>
          <option value="Non-Compliant">Non-Compliant</option>
          <option value="High Risk">High Risk</option>
        </SelectInput>

        <SelectInput
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="w-full sm:w-44 py-2 text-xs"
          aria-label="Filter by severity"
        >
          <option value="All">All Severities</option>
          <option value="Low">Low Severity</option>
          <option value="Medium">Medium Severity</option>
          <option value="High">High Severity</option>
          <option value="Critical">Critical Severity</option>
        </SelectInput>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        onRowClick={onSelectReview}
        emptyTitle="No compliance reviews match your filters"
        emptyDescription="Clear your search query or select a different status/severity filter."
      />
    </Card>
  );
}
