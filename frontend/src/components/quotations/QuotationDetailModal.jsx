import { lazy, Suspense, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Flag,
  GitCompare,
  Mail,
  Phone,
} from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { ErrorBanner } from '../common/StateFeedback';
import { formatCurrency, getQuoteKey, getStatusVariant } from '../../utils/formatters';

const PdfDocumentPreview = lazy(() => import('../common/PdfDocumentPreview'));

export default function QuotationDetailModal({
  quotation,
  localPdfFile = null,
  isOpen,
  onClose,
  onUpdateStatus,
  onCompareRequest,
}) {
  const [docMode, setDocMode] = useState('sheet');
  const [updatingStatus, setUpdatingStatus] = useState('');
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    setDocMode(localPdfFile ? 'pdf' : 'sheet');
    setUpdatingStatus('');
    setStatusError('');
  }, [quotation?.id, localPdfFile, isOpen]);

  if (!quotation) return null;

  const quoteKey = getQuoteKey(quotation);
  const subtotal = Number(quotation.quantity || 0) * Number(quotation.unitPrice || 0);
  const anomalies = quotation.anomalies || [];

  const handleStatusAction = async (nextStatus) => {
    if (updatingStatus || !quoteKey) return;
    setUpdatingStatus(nextStatus);
    setStatusError('');
    try {
      await onUpdateStatus(quoteKey, nextStatus);
    } catch (err) {
      setStatusError(err?.message || `Could not mark quotation as ${nextStatus}.`);
    } finally {
      setUpdatingStatus('');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${quotation.id} — ${quotation.vendorName}`}
      subtitle={`Ref: ${quotation.referenceNumber} • Linked to ${quotation.requestId}`}
      maxWidth="max-w-4xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {quotation.status !== 'Verified' && (
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleStatusAction('Verified')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3.5 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4] disabled:opacity-55"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {updatingStatus === 'Verified' ? 'Updating…' : 'Mark Verified'}
              </button>
            )}
            {quotation.status !== 'Flagged' && (
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleStatusAction('Flagged')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 disabled:opacity-55"
              >
                <Flag className="h-3.5 w-3.5" />
                {updatingStatus === 'Flagged' ? 'Flagging…' : 'Flag Quotation'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onCompareRequest(quotation.requestId);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] hover:bg-[#2DD4BF]/20"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare Bids for {quotation.requestId}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {statusError && <ErrorBanner title="Status update failed" message={statusError} />}
        {anomalies.length > 0 && (
          <div className="space-y-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                <AlertTriangle className="h-4 w-4 text-rose-400" />
                Price Discrepancy &amp; Anomaly Warnings ({anomalies.length})
              </div>
              <span className="rounded-full border border-rose-500/30 bg-[#06070A] px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                Validation finding
              </span>
            </div>
            <ul className="space-y-1.5">
              {anomalies.map((flag, idx) => (
                <li key={idx} className="rounded-xl border border-rose-500/20 bg-[#06070A] px-3 py-2 text-xs text-rose-200">
                  <strong className="font-semibold text-white">{flag.title}:</strong> {flag.explanation}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left Column */}
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Supplier &amp; Request Info
                </span>
                <Badge variant={getStatusVariant(quotation.status)} dot>
                  {quotation.status}
                </Badge>
              </div>
              <div className="space-y-1.5">
                <p className="flex items-center gap-2 font-bold text-white">
                  <Building2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  {quotation.vendorName}
                </p>
                <p className="flex items-center gap-2 text-slate-400">
                  <Mail className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  {quotation.vendorEmail || 'Email not on file'}
                </p>
                <p className="flex items-center gap-2 text-slate-400">
                  <Phone className="h-3.5 w-3.5 text-[#A78BFA]" />
                  {quotation.vendorPhone || 'Phone not on file'}
                </p>
              </div>
              <div className="border-t border-white/[0.08] pt-2.5">
                <p className="text-[11px] text-slate-500">Purchase Request</p>
                <p className="font-semibold text-white">
                  <span className="font-mono text-[#2DD4BF]">{quotation.requestId}</span> — {quotation.requestTitle}
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Commercial &amp; Line-Item Details
              </p>
              <div>
                <span className="block text-slate-500">Product / Service Details</span>
                <p className="mt-0.5 font-medium text-white">{quotation.productDetails}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.07] bg-[#0D0F14] p-3 tabular-nums">
                <div>
                  <span className="block text-slate-500">Quantity</span>
                  <span className="font-bold text-white">{quotation.quantity} units</span>
                </div>
                <div>
                  <span className="block text-slate-500">Unit Price</span>
                  <span className="font-bold text-white">{formatCurrency(quotation.unitPrice, false, quotation.currency)}</span>
                </div>
                <div>
                  <span className="block text-slate-500">Tax</span>
                  <span className={`font-bold ${quotation.tax === null ? 'text-rose-400' : 'text-white'}`}>
                    {quotation.tax === null ? 'Missing' : formatCurrency(quotation.tax, false, quotation.currency)}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Delivery Charges</span>
                  <span className={`font-bold ${quotation.deliveryCharges === null ? 'text-rose-400' : 'text-white'}`}>
                    {quotation.deliveryCharges === null ? 'Missing' : formatCurrency(quotation.deliveryCharges, false, quotation.currency)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="block text-slate-500">Delivery Timeline</span>
                  <span className="font-semibold text-white">{quotation.deliveryTimeline}</span>
                </div>
                <div>
                  <span className="block text-slate-500">Payment Terms</span>
                  <span className={`font-semibold ${!quotation.paymentTerms ? 'text-rose-400' : 'text-white'}`}>
                    {quotation.paymentTerms || 'Missing'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Submission Date</span>
                  <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                    <Calendar className="h-3 w-3 text-[#2DD4BF]" />
                    {quotation.submissionDate}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Quotation Validity</span>
                  <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                    <Calendar className="h-3 w-3 text-[#A78BFA]" />
                    {quotation.validityDate}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Document Preview */}
          <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <FileText className="h-4 w-4 text-[#2DD4BF]" />
                {quotation.fileName}
              </span>
              <div className="flex items-center gap-2">
                {localPdfFile && (
                  <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0D0F14] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setDocMode('pdf')}
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        docMode === 'pdf' ? 'bg-[#2DD4BF]/20 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      PDF Viewer
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocMode('sheet')}
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        docMode === 'sheet' ? 'bg-[#2DD4BF]/20 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Summary Sheet
                    </button>
                  </div>
                )}
                <span className="rounded-full border border-white/10 bg-[#0D0F14] px-2.5 py-0.5 text-[10px] font-semibold text-slate-400">
                  {quotation.fileSizeKb ? `${quotation.fileSizeKb} KB` : 'File size N/A'}
                </span>
              </div>
            </div>

            {localPdfFile && docMode === 'pdf' ? (
              <Suspense fallback={<p className="py-8 text-center text-xs text-slate-400">Loading PDF preview…</p>}>
                <PdfDocumentPreview file={localPdfFile} width={360} />
              </Suspense>
            ) : (
            <div className="flex-1 space-y-4 rounded-xl border border-white/[0.08] bg-[#0D0F14] p-5 text-xs">
              <div className="flex items-start justify-between border-b border-white/[0.08] pb-3">
                <div>
                  <p className="font-display text-sm font-extrabold text-white">{quotation.vendorName}</p>
                  <p className="text-[11px] text-slate-400">Saved supplier quotation details</p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-[11px] font-bold text-[#2DD4BF]">{quotation.referenceNumber}</p>
                  <p className="text-[10px] text-slate-500">Date: {quotation.submissionDate}</p>
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#06070A] p-3 text-[11px] text-slate-400">
                <p className="font-semibold text-white">Prepared for procurement review</p>
                <p>Requisition Ref: {quotation.requestId}</p>
                <p>Valid Until: {quotation.validityDate}</p>
              </div>

              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-white/[0.08] text-slate-500">
                  <tr>
                    <th className="pb-1.5">Description</th>
                    <th className="pb-1.5 text-right">Qty</th>
                    <th className="pb-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  <tr>
                    <td className="py-2 pr-2 font-medium text-white">{quotation.productDetails}</td>
                    <td className="py-2 text-right tabular-nums text-slate-300">{quotation.quantity}</td>
                    <td className="py-2 text-right font-semibold tabular-nums text-white">
                      {formatCurrency(subtotal, false, quotation.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="space-y-1 border-t border-white/[0.08] pt-3 text-[11px] tabular-nums">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal, false, quotation.currency)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tax</span>
                  <span>
                    {quotation.tax === null ? 'Not Specified' : formatCurrency(quotation.tax, false, quotation.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Charges</span>
                  <span>
                    {quotation.deliveryCharges === null
                      ? 'Not Specified'
                      : formatCurrency(quotation.deliveryCharges, false, quotation.currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/[0.08] pt-2 text-sm font-extrabold text-white">
                  <span>Total Quoted Amount</span>
                  <span className="text-[#2DD4BF]">{formatCurrency(quotation.totalAmount, false, quotation.currency)}</span>
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-white/10 bg-[#06070A] px-3 py-2 text-[10px] text-slate-400">
                Terms: {quotation.paymentTerms || 'Not Stated'} • Lead Time: {quotation.deliveryTimeline}
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
