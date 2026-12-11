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
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function QuotationDetailModal({
  quotation,
  isOpen,
  onClose,
  onUpdateStatus,
  onCompareRequest,
}) {
  if (!quotation) return null;

  const subtotal = Number(quotation.quantity || 0) * Number(quotation.unitPrice || 0);
  const anomalies = quotation.anomalies || [];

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
                onClick={() => onUpdateStatus(quotation.id, 'Verified')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-105"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Verified
              </button>
            )}
            {quotation.status !== 'Flagged' && (
              <button
                type="button"
                onClick={() => onUpdateStatus(quotation.id, 'Flagged')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Flag className="h-3.5 w-3.5" />
                Flag Quotation
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onCompareRequest(quotation.requestId);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F3F0FF] px-3.5 py-2 text-xs font-semibold text-[#5B21B6] hover:bg-[#EDE9FE]"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare Bids for {quotation.requestId}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E4E6F1] bg-white px-4 py-2 text-xs font-semibold text-[#1E1B4B] hover:bg-[#F8F7FC]"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Anomaly Warning Panel (if any) */}
        {anomalies.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                Price Discrepancy &amp; Anomaly Warnings ({anomalies.length})
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                Validation finding
              </span>
            </div>
            <ul className="space-y-1.5">
              {anomalies.map((flag, idx) => (
                <li key={idx} className="rounded-xl bg-white/85 px-3 py-2 text-xs text-rose-900">
                  <strong className="font-semibold">{flag.title}:</strong> {flag.explanation}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left Column: Structured Metadata */}
          <div className="space-y-4">
            {/* Vendor & Request Info */}
            <div className="rounded-2xl border border-[#E6E8F2] bg-[#F9F8FC] p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                  Supplier &amp; Request Info
                </span>
                <Badge variant={getStatusVariant(quotation.status)} dot>
                  {quotation.status}
                </Badge>
              </div>
              <div className="space-y-1.5">
                <p className="flex items-center gap-2 font-bold text-[#1E1B4B]">
                  <Building2 className="h-3.5 w-3.5 text-[#4F46E5]" />
                  {quotation.vendorName}
                </p>
                <p className="flex items-center gap-2 text-slate-600">
                  <Mail className="h-3.5 w-3.5 text-[#4F46E5]" />
                  {quotation.vendorEmail || 'N/A'}
                </p>
                <p className="flex items-center gap-2 text-slate-600">
                  <Phone className="h-3.5 w-3.5 text-[#14B8A6]" />
                  {quotation.vendorPhone || 'N/A'}
                </p>
              </div>
              <div className="border-t border-[#E5EFFA] pt-2.5">
                <p className="text-[11px] text-slate-400">Purchase Request</p>
                <p className="font-semibold text-[#1E1B4B]">
                  <span className="font-mono text-[#5B21B6]">{quotation.requestId}</span> — {quotation.requestTitle}
                </p>
              </div>
            </div>

            {/* Commercial Breakdown */}
            <div className="rounded-2xl border border-[#E6E8F2] bg-white p-4 space-y-3 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                Commercial &amp; Line-Item Details
              </p>
              <div>
                <span className="text-slate-400 block">Product / Service Details</span>
                <p className="mt-0.5 font-medium text-[#1E1B4B]">{quotation.productDetails}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAF9FD] p-3 tabular-nums">
                <div>
                  <span className="text-slate-400 block">Quantity</span>
                  <span className="font-bold text-[#1E1B4B]">{quotation.quantity} units</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Unit Price</span>
                  <span className="font-bold text-[#1E1B4B]">{formatCurrency(quotation.unitPrice, false, quotation.currency)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Tax</span>
                  <span className={`font-bold ${quotation.tax === null ? 'text-rose-600' : 'text-[#1E1B4B]'}`}>
                    {quotation.tax === null ? 'Missing' : formatCurrency(quotation.tax, false, quotation.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Delivery Charges</span>
                  <span
                    className={`font-bold ${quotation.deliveryCharges === null ? 'text-rose-600' : 'text-[#1E1B4B]'}`}
                  >
                    {quotation.deliveryCharges === null ? 'Missing' : formatCurrency(quotation.deliveryCharges, false, quotation.currency)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-slate-400 block">Delivery Timeline</span>
                  <span className="font-semibold text-[#1E1B4B]">{quotation.deliveryTimeline}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment Terms</span>
                  <span className={`font-semibold ${!quotation.paymentTerms ? 'text-rose-600' : 'text-[#1E1B4B]'}`}>
                    {quotation.paymentTerms || 'Missing'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Submission Date</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#1E1B4B]">
                    <Calendar className="h-3 w-3 text-[#4F46E5]" />
                    {quotation.submissionDate}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Quotation Validity</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#1E1B4B]">
                    <Calendar className="h-3 w-3 text-[#14B8A6]" />
                    {quotation.validityDate}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Attractive Document Preview */}
          <div className="flex flex-col rounded-2xl border border-[#E4E6F1] bg-[#F8F7FC] p-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#1E1B4B]">
                <FileText className="h-4 w-4 text-[#5B21B6]" />
                {quotation.fileName}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                {quotation.fileSizeKb ? `${quotation.fileSizeKb} KB` : 'File size unavailable'} · Manually entered quotation details
              </span>
            </div>

            {/* Structured fields extracted from the saved quotation */}
            <div className="flex-1 rounded-xl border border-[#E4E6F1] bg-white p-5 shadow-xs space-y-4 text-xs">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="font-display text-sm font-extrabold text-[#1E1B4B]">{quotation.vendorName}</p>
                  <p className="text-[11px] text-slate-400">Saved supplier quotation details</p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-[11px] font-bold text-[#5B21B6]">{quotation.referenceNumber}</p>
                  <p className="text-[10px] text-slate-400">Date: {quotation.submissionDate}</p>
                </div>
              </div>

              <div className="rounded-lg bg-[#FAF9FD] p-3 text-[11px] text-slate-600">
                <p className="font-semibold text-[#1E1B4B]">Prepared for procurement review</p>
                <p>Requisition Ref: {quotation.requestId}</p>
                <p>Valid Until: {quotation.validityDate}</p>
              </div>

              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-slate-200 text-slate-400">
                  <tr>
                    <th className="pb-1.5">Description</th>
                    <th className="pb-1.5 text-right">Qty</th>
                    <th className="pb-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 pr-2 font-medium text-[#1E1B4B]">{quotation.productDetails}</td>
                    <td className="py-2 text-right tabular-nums">{quotation.quantity}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">{formatCurrency(subtotal, false, quotation.currency)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="space-y-1 border-t border-slate-100 pt-3 text-[11px] tabular-nums">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal, false, quotation.currency)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Tax</span>
                  <span>{quotation.tax === null ? 'Not Specified' : formatCurrency(quotation.tax, false, quotation.currency)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Delivery Charges</span>
                  <span>
                    {quotation.deliveryCharges === null ? 'Not Specified' : formatCurrency(quotation.deliveryCharges, false, quotation.currency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#1E1B4B]">
                  <span>Total Quoted Amount</span>
                  <span className="text-[#5B21B6]">{formatCurrency(quotation.totalAmount, false, quotation.currency)}</span>
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-[#E4E6F1] bg-[#FAFBFD] px-3 py-2 text-[10px] text-slate-500">
                Terms: {quotation.paymentTerms || 'Not Stated'} • Lead Time: {quotation.deliveryTimeline}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
