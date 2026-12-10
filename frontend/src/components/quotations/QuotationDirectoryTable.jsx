import { AlertTriangle, Eye, FileText, GitCompare, Search } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function QuotationDirectoryTable({
  quotations,
  totalCount,
  vendors,
  requests,
  search,
  setSearch,
  vendorFilter,
  setVendorFilter,
  requestFilter,
  setRequestFilter,
  statusFilter,
  setStatusFilter,
  sortBy,
  setSortBy,
  onViewDetails,
  onCompareRequest,
}) {
  const columns = [
    {
      key: 'id',
      label: 'Quotation ID',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-bold text-[#2DD4BF]">{row.id}</span>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
            <FileText className="h-3 w-3" />
            {row.referenceNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.vendorName}</p>
          <p className="text-[11px] text-slate-400">{row.deliveryTimeline}</p>
        </div>
      ),
    },
    {
      key: 'requestId',
      label: 'Purchase Request',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold text-slate-200">{row.requestId}</span>
          <p className="max-w-[200px] truncate text-[11px] text-slate-400">{row.requestTitle}</p>
        </div>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Quoted Amount',
      align: 'right',
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="font-bold text-white">{formatCurrency(row.totalAmount, false, row.currency)}</p>
          {row.anomalies?.length > 0 && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400">
              <AlertTriangle className="h-3 w-3" />
              {row.anomalies.length} flag{row.anomalies.length > 1 ? 's' : ''}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'submissionDate',
      label: 'Submitted',
      render: (row) => <span className="font-mono text-xs text-slate-400">{row.submissionDate}</span>,
    },
    {
      key: 'validityDate',
      label: 'Valid Until',
      render: (row) => {
        const isExpired = row.anomalies?.some((a) => a.code === 'EXPIRED');
        return (
          <span className={`font-mono text-xs ${isExpired ? 'font-bold text-rose-400' : 'text-slate-400'}`}>
            {row.validityDate}
          </span>
        );
      },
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
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(row);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <Eye className="h-3.5 w-3.5 text-[#2DD4BF]" />
            View
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompareRequest(row.requestId);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#2DD4BF]/10 px-2.5 py-1.5 text-xs font-semibold text-[#2DD4BF] hover:bg-[#2DD4BF]/20"
            title="Compare quotes for this request"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare
          </button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Quotation Directory"
        subtitle={`Showing ${quotations.length} of ${totalCount} supplier quotation(s)`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-48 py-2 text-xs"
              aria-label="Sort quotations"
            >
              <option value="submission_desc">Newest Submitted</option>
              <option value="amount_asc">Amount: Low to High</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="validity_asc">Earliest Expiry</option>
            </SelectInput>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] bg-[#06070A]/50 px-6 py-3.5">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <TextInput
            placeholder="Search ID, reference, vendor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="py-2 pl-9 text-xs"
          />
        </div>

        <SelectInput
          value={vendorFilter}
          onChange={(e) => setVendorFilter(e.target.value)}
          className="w-full py-2 text-xs sm:w-48"
          aria-label="Filter by vendor"
        >
          <option value="All">All Vendors</option>
          {vendors.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={requestFilter}
          onChange={(e) => setRequestFilter(e.target.value)}
          className="w-full py-2 text-xs sm:w-44"
          aria-label="Filter by purchase request"
        >
          <option value="All">All Requests</option>
          {requests.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </SelectInput>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Verified', 'Pending', 'Flagged'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab
                  ? 'bg-[#2DD4BF] text-[#06070A]'
                  : 'border border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={quotations}
        onRowClick={onViewDetails}
        emptyTitle="No quotations match your filters"
        emptyDescription="Try clearing your search query or selecting a different status filter."
      />
    </Card>
  );
}
