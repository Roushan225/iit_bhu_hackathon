import { useEffect, useState } from 'react';
import {
  BarChart2,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { fetchVendorById, fetchVendorPerformance } from '../../services/vendorApi';
import { useProcurement } from '../../context/ProcurementContext';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { SelectInput } from '../common/FormControls';
import { ErrorBanner, LoadingSkeleton } from '../common/StateFeedback';
import { getStatusVariant } from '../../utils/formatters';

export default function VendorDetailModal({ vendorId, isOpen, onClose, onEdit, onDeleted, onStatusChanged }) {
  const { changeVendorStatus, removeVendor } = useProcurement();
  const [vendor, setVendor] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [statusUpdating, setStatusUpdating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadVendorDetails = async () => {
    if (!vendorId) return;
    setLoading(true);
    setError(null);
    setActionError('');
    setConfirmDelete(false);
    try {
      const [detailRes, perfRes] = await Promise.all([
        fetchVendorById(vendorId),
        fetchVendorPerformance(vendorId),
      ]);
      setVendor(detailRes.data);
      setPerformance(perfRes.data);
    } catch (err) {
      setError(err.message || 'Unable to load vendor details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && vendorId) {
      loadVendorDetails();
    }
  }, [isOpen, vendorId]);

  const handleStatusChange = async (newStatus) => {
    if (!vendor || newStatus === vendor.status) return;
    setStatusUpdating(true);
    setActionError('');
    try {
      const updated = await changeVendorStatus(vendor._id, newStatus);
      setVendor((prev) => ({ ...prev, status: updated.status }));
      if (onStatusChanged) onStatusChanged(updated);
    } catch (err) {
      setActionError(err.message || 'Unable to update vendor status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!vendor) return;
    setDeleting(true);
    setActionError('');
    try {
      const res = await removeVendor(vendor._id, `${vendor.vendorId} — ${vendor.companyName}`);
      if (onDeleted) onDeleted(res.message || `Vendor ${vendor.companyName} deleted.`);
      onClose();
    } catch (err) {
      setActionError(err.message || 'Unable to delete vendor.');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const hist = performance?.historicalMetrics;
  const isEvaluated = Boolean(performance?.evaluated);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={vendor ? `${vendor.companyName}` : 'Vendor Profile'}
      subtitle={vendor ? `${vendor.vendorId} • ${vendor.category}` : 'Loading supplier profile'}
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={loadVendorDetails} />
      ) : vendor ? (
        <div className="space-y-6">
          {actionError && <ErrorBanner title="Action failed" message={actionError} />}

          {/* Header Summary + Status Control */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#DCE3DF] bg-[#F7FAF8] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#CEE2D8] bg-gradient-to-br from-[#EAF3EF] to-[#EAF3EF] font-display text-sm font-bold text-[#16231E]">
                {vendor.companyName
                  .split(' ')
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#175240]">{vendor.vendorId}</span>
                  <Badge variant={getStatusVariant(vendor.status)} dot>
                    {vendor.status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Registered {String(vendor.createdAt).slice(0, 10)}
                  {vendor.gstNumber ? ` • GST: ${vendor.gstNumber}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Status:</span>
              <SelectInput
                value={vendor.status}
                disabled={statusUpdating}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="w-36 py-1.5 text-xs"
              >
                <option value="Active">Active</option>
                <option value="Under Review">Under Review</option>
                <option value="Inactive">Inactive</option>
              </SelectInput>
            </div>
          </div>

          {/* Section A: Manually Entered Supplier Profile */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#16231E]">
                Supplier Information (Manually Entered)
              </h4>
              <span className="rounded-full bg-[#F5F8F6] px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                Declared Profile
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E5EFFA] bg-white p-4 text-xs sm:grid-cols-2">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="h-3.5 w-3.5 text-[#1B5E4A]" />
                  <span>
                    Contact: <strong className="text-[#16231E]">{vendor.contactPerson}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="h-3.5 w-3.5 text-[#1B5E4A]" />
                  <span>{vendor.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-[#217A5E]" />
                  <span>{vendor.phone}</span>
                </div>
                <div className="flex items-start gap-2 text-slate-700">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{vendor.address}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-slate-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#217A5E]" />
                  <span>
                    Payment Terms: <strong className="text-[#16231E]">{vendor.paymentTerms}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-[#1B5E4A]" />
                  <span>
                    Stated Delivery Time: <strong className="text-[#16231E]">{vendor.deliveryTime}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  <span>{vendor.website || 'No website provided'}</span>
                </div>
                {vendor.notes && (
                  <p className="rounded-xl bg-[#F7FAF8] p-2.5 text-[11px] text-slate-600">{vendor.notes}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section B: Historical Performance Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-[#175240]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#16231E]">
                  Historical Performance (System-Tracked)
                </h4>
              </div>
              <Badge variant={isEvaluated ? 'teal' : 'slate'}>
                {isEvaluated ? 'Evaluated from Order History' : 'Not Evaluated'}
              </Badge>
            </div>

            <div className="rounded-2xl border border-[#CEE2D8] bg-gradient-to-br from-[#F4F9FF] to-[#EFFBF8] p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-white bg-white/90 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">Reliability</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#16231E] tabular-nums">
                    {isEvaluated && hist?.reliabilityScore !== null ? `${hist.reliabilityScore}/100` : 'Not Evaluated'}
                  </span>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">Total Orders</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#16231E] tabular-nums">
                    {hist?.totalOrders ?? 0}
                  </span>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">Successful</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#134234] tabular-nums">
                    {hist?.successfulDeliveries ?? 0}
                  </span>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">Success Rate</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#16231E] tabular-nums">
                    {hist?.deliverySuccessRate !== null && hist?.deliverySuccessRate !== undefined
                      ? `${hist.deliverySuccessRate}%`
                      : 'Not Evaluated'}
                  </span>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">Avg Delivery</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#16231E] tabular-nums">
                    {hist?.averageDeliveryDays !== null && hist?.averageDeliveryDays !== undefined
                      ? `${hist.averageDeliveryDays} days`
                      : 'Not Evaluated'}
                  </span>
                </div>
              </div>

              {!isEvaluated && (
                <div className="flex items-start gap-2 rounded-xl bg-white/80 px-3.5 py-2.5 text-[11px] text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E4A]" />
                  <span>
                    This supplier has <strong className="text-[#16231E]">0 completed orders</strong>. ProcurePilot does
                    not fabricate scores — reliability and delivery metrics will populate automatically from verified
                    order outcomes.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions: Edit & Delete with Confirmation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EFEA] pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Vendor
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5">
                <span className="text-xs font-semibold text-rose-800">Confirm permanent deletion?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#DCE3DF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8F6]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => onEdit(vendor)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Vendor
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
