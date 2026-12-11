import { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { SelectInput, TextInput } from '../components/common/FormControls';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import VendorFormModal from '../components/vendors/VendorFormModal';
import VendorDetailModal from '../components/vendors/VendorDetailModal';
import SupplierCatalogue from '../components/vendors/SupplierCatalogue';
import { getStatusVariant } from '../utils/formatters';

const CATEGORIES = [
  'All',
  'IT Infrastructure',
  'Cloud & Networking',
  'R&D Equipment',
  'Workplace & Facilities',
  'Cybersecurity & Access',
  'Software & SaaS',
  'Other',
];

const STATUS_TABS = ['All', 'Active', 'Under Review', 'Inactive'];

export default function Vendors() {
  const { vendors, vendorsLoading, vendorsError, loadVendors, addVendor, editVendor } = useProcurement();

  const [viewMode, setViewMode] = useState('grid');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [formModalState, setFormModalState] = useState({ open: false, vendor: null });
  const [detailVendorId, setDetailVendorId] = useState(null);
  const [activeTab, setActiveTab] = useState('directory');
  const [successBanner, setSuccessBanner] = useState('');

  const showSuccess = (message) => {
    setSuccessBanner(message);
    toast.success(message);
    setTimeout(() => setSuccessBanner(''), 4500);
  };

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesSearch =
        !q ||
        (v.vendorId || '').toLowerCase().includes(q) ||
        (v.companyName || '').toLowerCase().includes(q) ||
        (v.contactPerson || '').toLowerCase().includes(q) ||
        (v.email || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'All' || v.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || v.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [vendors, search, categoryFilter, statusFilter]);

  const handleSaveVendor = async (payload) => {
    if (formModalState.vendor) {
      const updated = await editVendor(formModalState.vendor._id, payload);
      showSuccess(`Vendor "${updated.companyName}" (${updated.vendorId}) updated successfully.`);
    } else {
      const created = await addVendor(payload);
      showSuccess(`Vendor "${created.companyName}" (${created.vendorId}) registered successfully.`);
    }
  };

  const columns = [
    {
      key: 'companyName',
      label: 'Vendor',
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-bold text-[#2563EB]">{row.vendorId}</span>
            <p className="font-semibold text-[#13294B]">{row.companyName}</p>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {row.category} • {row.address}
          </p>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      label: 'Primary Contact',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-[#13294B]">{row.contactPerson}</p>
          <p className="text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'deliveryTime',
      label: 'Terms & SLA',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-[#13294B]">{row.deliveryTime}</p>
          <p className="text-slate-500">{row.paymentTerms}</p>
        </div>
      ),
    },
    {
      key: 'reliabilityScore',
      label: 'Reliability',
      render: (row) => {
        const evaluated = row.totalOrders > 0 && row.reliabilityScore !== null && row.reliabilityScore !== undefined;
        return evaluated ? (
          <div className="flex items-center gap-2.5">
            <div className="h-2 w-16 overflow-hidden rounded-full bg-[#EDF3FA]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]"
                style={{ width: `${row.reliabilityScore}%` }}
              />
            </div>
            <span className="text-xs font-bold tabular-nums text-[#13294B]">{row.reliabilityScore}/100</span>
          </div>
        ) : (
          <Badge variant="slate">Not Evaluated</Badge>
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
      label: '',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailVendorId(row._id);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#13294B] hover:bg-[#F2F7FD]"
          >
            <Eye className="h-3.5 w-3.5 text-[#3B82F6]" />
            View
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFormModalState({ open: true, vendor: row });
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#F2F7FD]"
            aria-label={`Edit ${row.companyName}`}
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Vendor Directory</h2>
          <p className="mt-1 text-sm text-slate-500">
            Register suppliers, manage commercial terms, and monitor verified historical performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#DCE7F5] bg-[#F5F9FF] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'directory' ? 'bg-white text-[#13294B] shadow-2xs' : 'text-slate-500'
              }`}
            >
              Supplier Directory
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catalogue')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'catalogue' ? 'bg-white text-[#13294B] shadow-2xs' : 'text-slate-500'
              }`}
            >
              CSV Import &amp; Offer Catalogue
            </button>
          </div>
          <button
            type="button"
            onClick={() => loadVendors()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#13294B] shadow-2xs transition hover:bg-[#F4F8FE]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#3B82F6] ${vendorsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, vendor: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            Add Vendor
          </button>
        </div>
      </div>

      {activeTab === 'catalogue' && (
        <SupplierCatalogue
          onImport={async () => {
            await loadVendors();
            showSuccess('CSV offers imported and directory refreshed.');
          }}
        />
      )}

      {successBanner && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
            <span>{successBanner}</span>
          </div>
          <button type="button" onClick={() => setSuccessBanner('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      {activeTab === 'directory' && (
        <>
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <TextInput
                placeholder="Search company, ID, contact, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <SelectInput
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-48"
              aria-label="Filter by category"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </SelectInput>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    statusFilter === tab
                      ? 'bg-[#13294B] text-white'
                      : 'bg-[#F2F7FD] text-slate-600 hover:bg-[#E4EFFB]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE7F5] bg-[#F5F9FF] p-1 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'grid' ? 'bg-white text-[#13294B] shadow-2xs' : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'table' ? 'bg-white text-[#13294B] shadow-2xs' : 'text-slate-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {vendorsError ? (
        <ErrorBanner message={vendorsError} onRetry={() => loadVendors()} />
      ) : viewMode === 'table' ? (
        <Card>
          <DataTable
            columns={columns}
            data={filteredVendors}
            keyField="_id"
            loading={vendorsLoading}
            emptyTitle="No vendors found"
            emptyDescription={
              vendors.length === 0
                ? 'Register your first supplier to build your Supabase vendor directory.'
                : 'Adjust your search, category, or status filter to view suppliers.'
            }
            onRowClick={(row) => setDetailVendorId(row._id)}
          />
        </Card>
      ) : vendorsLoading ? (
        <Card>
          <LoadingSkeleton rows={5} />
        </Card>
      ) : filteredVendors.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title={vendors.length === 0 ? 'No vendors registered yet' : 'No vendors match your filters'}
            description={
              vendors.length === 0
                ? 'Add suppliers to store contact details, commercial terms, and track historical reliability.'
                : 'Try adjusting your search query, category, or status filter.'
            }
            action={
              vendors.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setFormModalState({ open: true, vendor: null })}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Register First Vendor
                </button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredVendors.map((vendor) => {
            const initials = vendor.companyName
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('');
            const isEvaluated =
              vendor.totalOrders > 0 && vendor.reliabilityScore !== null && vendor.reliabilityScore !== undefined;

            return (
              <Card
                key={vendor._id}
                hover
                className="flex cursor-pointer flex-col justify-between p-6"
              >
                <div onClick={() => setDetailVendorId(vendor._id)}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#CFE2FA] bg-gradient-to-br from-[#EBF4FF] to-[#E6F8F5] font-display text-sm font-bold text-[#13294B]">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] font-bold text-[#2563EB]">{vendor.vendorId}</span>
                        <h3 className="truncate font-display text-sm font-bold text-[#13294B]">{vendor.companyName}</h3>
                        <p className="truncate text-xs text-slate-500">{vendor.category}</p>
                      </div>
                    </div>
                    <Badge variant={getStatusVariant(vendor.status)} dot>
                      {vendor.status}
                    </Badge>
                  </div>

                  {/* Performance Summary */}
                  <div className="mt-5 rounded-2xl border border-[#E8F0FA] bg-[#F7FAFF] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">Reliability Score</span>
                      {isEvaluated ? (
                        <span className="font-bold text-[#13294B] tabular-nums">{vendor.reliabilityScore} / 100</span>
                      ) : (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-500 border border-[#E2ECF7]">
                          Not Evaluated
                        </span>
                      )}
                    </div>

                    {isEvaluated && (
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E3ECF7]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]"
                          style={{ width: `${vendor.reliabilityScore}%` }}
                        />
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                      <div>
                        <span className="block text-slate-400">Orders</span>
                        <span className="font-bold text-[#13294B] tabular-nums">{vendor.totalOrders ?? 0}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Delivered</span>
                        <span className="font-bold text-[#0F766E] tabular-nums">
                          {vendor.successfulDeliveries ?? 0}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Stated SLA</span>
                        <span className="font-bold text-[#13294B] truncate block">{vendor.deliveryTime}</span>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2.5">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                      <span className="truncate">{vendor.email}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[#14B8A6]" />
                      <span>{vendor.phone}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{vendor.address}</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EDF3FA] pt-4">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
                    <span>{vendor.paymentTerms}</span>
                    {vendor.gstNumber && (
                      <>
                        <span>•</span>
                        <span className="font-mono text-[#13294B]">{vendor.gstNumber}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFormModalState({ open: true, vendor })}
                      className="rounded-xl border border-[#DCE7F5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-[#F2F7FD]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailVendorId(vendor._id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#EBF4FF] px-3 py-1.5 text-[11px] font-semibold text-[#2563EB] transition hover:bg-[#DCEBFF]"
                    >
                      <Clock className="h-3 w-3" />
                      Details
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Add / Edit Vendor Modal */}
      <VendorFormModal
        isOpen={formModalState.open}
        initialVendor={formModalState.vendor}
        onClose={() => setFormModalState({ open: false, vendor: null })}
        onSubmit={handleSaveVendor}
      />

      {/* Vendor Detail & Performance Modal */}
      <VendorDetailModal
        vendorId={detailVendorId}
        isOpen={Boolean(detailVendorId)}
        onClose={() => setDetailVendorId(null)}
        onEdit={(vendorToEdit) => {
          setDetailVendorId(null);
          setFormModalState({ open: true, vendor: vendorToEdit });
        }}
        onDeleted={(msg) => showSuccess(msg)}
        onStatusChanged={(updated) => showSuccess(`Vendor "${updated.companyName}" status updated to ${updated.status}.`)}
      />
    </div>
  );
}
