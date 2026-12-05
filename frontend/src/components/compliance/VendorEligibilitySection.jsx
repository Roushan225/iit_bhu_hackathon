import { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Eye, Search, ShieldCheck } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { SelectInput, TextInput } from '../common/FormControls';
import Modal from '../common/Modal';
import { getStatusVariant } from '../../utils/formatters';

export default function VendorEligibilitySection({ vendors = [] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedVendor, setSelectedVendor] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesSearch =
        !q ||
        v.vendorName.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.gstStatus.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || v.verificationStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [vendors, search, statusFilter]);

  const counts = useMemo(
    () => ({
      verified: vendors.filter((v) => v.verificationStatus === 'Verified').length,
      pending: vendors.filter((v) => v.verificationStatus === 'Pending Review').length,
      flagged: vendors.filter((v) => v.verificationStatus === 'Non-Compliant' || v.verificationStatus === 'High Risk').length,
    }),
    [vendors]
  );

  const columns = [
    {
      key: 'vendorName',
      label: 'Supplier',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.vendorName}</p>
          <p className="font-mono text-[11px] text-slate-500">{row.id}</p>
        </div>
      ),
    },
    {
      key: 'gstStatus',
      label: 'GST Status',
      render: (row) => <Badge variant={getStatusVariant(row.gstStatus)}>{row.gstStatus}</Badge>,
    },
    {
      key: 'businessRegStatus',
      label: 'Business Registration',
      render: (row) => <Badge variant={getStatusVariant(row.businessRegStatus)}>{row.businessRegStatus}</Badge>,
    },
    {
      key: 'requiredDocuments',
      label: 'Required Docs',
      render: (row) => (
        <span className="text-xs font-medium text-slate-600">{row.requiredDocuments?.length || 0} on file</span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Nearest Expiry',
      render: (row) => <span className="text-xs font-medium text-[#13294B] tabular-nums">{row.expiryDate}</span>,
    },
    {
      key: 'verificationStatus',
      label: 'Verification Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.verificationStatus)} dot>
          {row.verificationStatus}
        </Badge>
      ),
    },
    {
      key: 'riskIndicators',
      label: 'Risk Indicators',
      render: (row) =>
        row.riskIndicators?.length ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#BE123C]">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {row.riskIndicators.length} {row.riskIndicators.length === 1 ? 'issue' : 'issues'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Clear
          </span>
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
            setSelectedVendor(row);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#D8E7FA] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#EBF4FF]"
        >
          <Eye className="h-3.5 w-3.5" />
          Details
        </button>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader
          title="Vendor Eligibility Verification"
          subtitle="Supplier KYC, GST, and registration compliance across demo vendor records"
          action={
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="teal" dot>{counts.verified} Verified</Badge>
              <Badge variant="amber" dot>{counts.pending} Pending</Badge>
              <Badge variant="rose" dot>{counts.flagged} Flagged</Badge>
            </div>
          }
        />

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier name, ID, or GST status..."
              className="pl-9"
            />
          </div>
          <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Verification Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Non-Compliant">Non-Compliant</option>
            <option value="High Risk">High Risk</option>
          </SelectInput>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          keyField="id"
          onRowClick={(row) => setSelectedVendor(row)}
          emptyTitle="No matching vendors"
          emptyDescription="Adjust your search or status filter to inspect supplier compliance records."
        />
      </Card>

      <Modal
        isOpen={Boolean(selectedVendor)}
        onClose={() => setSelectedVendor(null)}
        title={selectedVendor ? selectedVendor.vendorName : 'Vendor Compliance Details'}
        subtitle={selectedVendor ? `${selectedVendor.id} • Simulated vendor compliance inspection` : undefined}
        maxWidth="max-w-xl"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedVendor(null)}
              className="rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1e3c6d]"
            >
              Close
            </button>
          </div>
        }
      >
        {selectedVendor && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2ECF7] bg-[#F8FBFF] p-3.5 text-xs">
              <div>
                <p className="text-slate-500">Verification Status</p>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedVendor.verificationStatus)} dot>
                    {selectedVendor.verificationStatus}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-slate-500">Nearest Expiry Date</p>
                <p className="mt-1 font-semibold text-[#13294B]">{selectedVendor.expiryDate}</p>
              </div>
              <div>
                <p className="text-slate-500">GST Registration</p>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedVendor.gstStatus)}>{selectedVendor.gstStatus}</Badge>
                </div>
              </div>
              <div>
                <p className="text-slate-500">Business Incorporation</p>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedVendor.businessRegStatus)}>
                    {selectedVendor.businessRegStatus}
                  </Badge>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#13294B] uppercase">
                <Building2 className="h-3.5 w-3.5 text-[#3B82F6]" />
                Documents Recorded
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedVendor.requiredDocuments?.map((doc) => (
                  <span
                    key={doc}
                    className="rounded-lg border border-[#D8E7FA] bg-[#F2F7FD] px-2.5 py-1 text-xs font-medium text-[#13294B]"
                  >
                    {doc}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#13294B] uppercase">
                <ShieldCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
                Risk Indicators
              </h4>
              {selectedVendor.riskIndicators?.length ? (
                <ul className="space-y-1.5">
                  {selectedVendor.riskIndicators.map((risk) => (
                    <li
                      key={risk}
                      className="flex items-start gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-[#BDECE4] bg-[#E6F8F5] px-3 py-2 text-xs font-medium text-[#0F766E]">
                  No compliance risk indicators flagged for this vendor.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E2ECF7] bg-white p-3 text-xs text-slate-600">
              <span className="font-semibold text-[#13294B]">Demo Note: </span>
              {selectedVendor.scenarioNote}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
