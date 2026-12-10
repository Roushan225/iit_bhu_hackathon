import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Package, User } from 'lucide-react';
import { fetchPurchaseRequestById } from '../../services/requestApi';
import { useProcurement } from '../../context/ProcurementContext';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput } from '../common/FormControls';
import { ErrorBanner, LoadingSkeleton } from '../common/StateFeedback';
import { formatCurrency, formatShortDate, getStatusVariant } from '../../utils/formatters';

const STATUS_OPTIONS = ['Pending', 'Under Review', 'Approved', 'Rejected'];

export default function RequestDetailModal({ requestId, isOpen, onClose }) {
  const { updateRequestStatus } = useProcurement();
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [nextStatus, setNextStatus] = useState('Pending');
  const [statusNotes, setStatusNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const submitInFlightRef = useRef(false);

  const loadDetail = async () => {
    if (!requestId) return;
    setLoading(true);
    setError(null);
    setSaveMessage('');
    setSaveError('');
    try {
      const response = await fetchPurchaseRequestById(requestId);
      setRequest(response.data);
      setNextStatus(response.data.status);
      setStatusNotes(response.data.statusNotes || '');
    } catch (err) {
      setError(err.message || 'Unable to load purchase request details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && requestId) {
      loadDetail();
    }
  }, [isOpen, requestId]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!request || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const updated = await updateRequestStatus(request.requestId || request._id, nextStatus, statusNotes);
      setRequest(updated);
      setSaveMessage(`Status updated to "${updated.status}".`);
    } catch (err) {
      setSaveError(err.message || 'Failed to update status.');
    } finally {
      submitInFlightRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={request ? `${request.requestId} — ${request.title}` : 'Purchase Request Details'}
      subtitle={request ? `${request.department} • Submitted by ${request.requestedBy}` : 'Fetching live record'}
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={loadDetail} />
      ) : request ? (
        <div className="space-y-5">
          {/* Top summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">{request.itemName}</p>
                <p className="text-[11px] text-slate-400">{request.category}</p>
              </div>
            </div>
            <Badge variant={getStatusVariant(request.status)} dot>
              {request.status}
            </Badge>
          </div>

          {/* Financials & dates */}
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs sm:grid-cols-4">
            <div>
              <span className="block text-slate-500">Quantity</span>
              <span className="mt-0.5 font-bold text-white tabular-nums">{request.quantity} units</span>
            </div>
            <div>
              <span className="block text-slate-500">Est. Unit Price</span>
              <span className="mt-0.5 font-bold text-white tabular-nums">
                {formatCurrency(request.estimatedUnitPrice, false, request.currency)}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Est. Total Cost</span>
              <span className="mt-0.5 font-display text-sm font-extrabold text-[#2DD4BF] tabular-nums">
                {formatCurrency(request.estimatedTotalCost, false, request.currency)}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Target Delivery</span>
              <span className="mt-0.5 inline-flex items-center gap-1 font-mono font-semibold text-slate-200">
                <Calendar className="h-3 w-3 text-[#2DD4BF]" />
                {String(request.requiredDeliveryDate).slice(0, 10)}
              </span>
            </div>
          </div>

          {/* Description & Justification */}
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Description</p>
              <p className="mt-1.5 leading-relaxed text-slate-300">{request.description}</p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Business Justification</p>
              <p className="mt-1.5 leading-relaxed text-slate-300">{request.justification}</p>
            </div>
          </div>

          {/* Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-[#2DD4BF]" />
              Requested by <strong className="text-white">{request.requestedBy}</strong>
            </span>
            {formatShortDate(request.createdAt) ? (
              <span className="font-mono">Created: {formatShortDate(request.createdAt)}</span>
            ) : (
              <span className="font-mono text-slate-500">ID: {request.requestId}</span>
            )}
          </div>

          <Link
            className="inline-block text-sm font-semibold text-[#2DD4BF] underline hover:text-[#5EEAD4]"
            onClick={onClose}
            to={'/ai-workspace?request=' + encodeURIComponent(request.requestId)}
          >
            Review evaluation and order approval →
          </Link>

          {/* Status Update Form */}
          <form onSubmit={handleStatusUpdate} className="space-y-3.5 border-t border-white/[0.08] pt-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Update request record status" hint="Order approvals are recorded in the evaluation workspace.">
                <SelectInput value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <FormField label="Review Notes (Optional)">
                <TextAreaInput
                  rows={1}
                  placeholder="Optional reviewer notes..."
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                />
              </FormField>
            </div>

            {saveError && <ErrorBanner title="Update failed" message={saveError} />}
            {saveMessage && (
              <div className="flex items-center gap-2 rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-3.5 py-2 text-xs font-semibold text-[#2DD4BF]">
                <CheckCircle2 className="h-4 w-4" />
                {saveMessage}
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-60"
              >
                {saving ? 'Updating Status...' : 'Save Status'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </Modal>
  );
}
