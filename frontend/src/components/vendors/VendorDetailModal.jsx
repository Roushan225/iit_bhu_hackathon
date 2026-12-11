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
import { formatShortDate, getStatusVariant, getVendorKey } from '../../utils/formatters';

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
      const updated = await changeVendorStatus(getVendorKey(vendor), newStatus);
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
      const res = await removeVendor(getVendorKey(vendor), `${vendor.vendorId} — ${vendor.companyName}`);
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
          <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 font-display text-sm font-bold text-[#2DD4BF]">
                {vendor.companyName
                  .split(' ')
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#2DD4BF]">{vendor.vendorId}</span>
                  <Badge variant={getStatusVariant(vendor.status)} dot>
                    {vendor.status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {formatShortDate(vendor.createdAt)
                    ? `Registered ${formatShortDate(vendor.createdAt)}`
                    : `${vendor.category || 'Registered Supplier'}`}
                  {vendor.gstNumber ? ` • GST: ${vendor.gstNumber}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-400">Status:</span>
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
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                Supplier Information (Manually Entered)
              </h4>
              <span className="rounded-full border border-white/10 bg-[#06070A] px-2.5 py-0.5 text-[10px] font-semibold text-slate-400">
                Declared Profile
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs sm:grid-cols-2">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-slate-300">
                  <User className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>
                    Contact: <strong className="text-white">{vendor.contactPerson}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Mail className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>{vendor.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Phone className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>{vendor.phone}</span>
                </div>
                <div className="flex items-start gap-2 text-slate-300">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>{vendor.address}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-slate-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  <span>
                    Payment Terms: <strong className="text-white">{vendor.paymentTerms}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>
                    Stated Delivery Time: <strong className="text-white">{vendor.deliveryTime}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <Globe className="h-3.5 w-3.5 text-slate-500" />
                  <span>{vendor.website || 'No website provided'}</span>
                </div>
                {vendor.notes && (
                  <p className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-2.5 text-[11px] text-slate-400">
                    {vendor.notes}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section B: Historical Performance Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-[#2DD4BF]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                  Historical Performance (System-Tracked)
                </h4>
              </div>
              <Badge variant={isEvaluated ? 'teal' : 'slate'}>
                {isEvaluated ? 'Evaluated from Order History' : 'Not Evaluated'}
              </Badge>
            </div>

            <div className="space-y-4 rounded-2xl border border-[#2DD4BF]/20 bg-[#06070A] p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">Reliability</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-white tabular-nums">
                    {isEvaluated && hist?.reliabilityScore !== null ? `${hist.reliabilityScore}/100` : 'N/A'}
                  </span>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">Total Orders</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-white tabular-nums">
                    {hist?.totalOrders ?? 0}
                  </span>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">Successful</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-[#2DD4BF] tabular-nums">
                    {hist?.successfulDeliveries ?? 0}
                  </span>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">Success Rate</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-white tabular-nums">
                    {hist?.deliverySuccessRate !== null && hist?.deliverySuccessRate !== undefined
                      ? `${hist.deliverySuccessRate}%`
                      : 'N/A'}
                  </span>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3">
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">Avg Delivery</span>
                  <span className="mt-1 block font-display text-base font-extrabold text-white tabular-nums">
                    {hist?.averageDeliveryDays !== null && hist?.averageDeliveryDays !== undefined
                      ? `${hist.averageDeliveryDays} days`
                      : 'N/A'}
                  </span>
                </div>
              </div>

              {!isEvaluated && (
                <div className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-[#0D0F14] px-3.5 py-2.5 text-[11px] text-slate-400">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
                  <span>
                    This supplier has <strong className="text-white">0 completed orders</strong>. ProcurePilot does
                    not fabricate scores — reliability and delivery metrics populate automatically from verified order outcomes.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Vendor
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5">
                <span className="text-xs font-semibold text-rose-300">Confirm permanent deletion?</span>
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
                  className="rounded-lg bg-[#06070A] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => onEdit(vendor)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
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
