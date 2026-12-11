import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  History,
  Lock,
  Printer,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { calculatePoTotals, DEMO_COMPANY_INFO } from '../../data/purchaseOrderData';
import { formatINR, getStatusVariant } from '../../utils/formatters';

const WORKFLOW_STEPS = ['Draft', 'Awaiting Approval', 'Approved', 'Submitted'];

function downloadPrintableHtml(po, totals) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${po.poNumber} - Purchase Order</title>
<style>
  body { font-family: Arial, sans-serif; color: #16231E; margin: 32px; line-height: 1.5; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #16231E; padding-bottom: 16px; margin-bottom: 20px; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #EAF3EF; color: #175240; font-size: 12px; font-weight: bold; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
  .box { border: 1px solid #DCE3DF; border-radius: 8px; padding: 12px; background: #F8FAF9; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
  th, td { border: 1px solid #DCE3DF; padding: 10px; text-align: left; }
  th { background: #F5F8F6; }
  .right { text-align: right; }
  .summary { width: 320px; margin-left: auto; margin-top: 16px; font-size: 13px; }
  .summary-row { display: flex; justify-content: space-between; padding: 4px 0; }
  .total { font-size: 16px; font-weight: bold; border-top: 2px solid #16231E; padding-top: 8px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h2 style="margin:0;">${DEMO_COMPANY_INFO.name}</h2>
      <div style="font-size:12px;color:#475569;">GSTIN: ${DEMO_COMPANY_INFO.gstin} • ${DEMO_COMPANY_INFO.email}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:20px;font-weight:bold;">PURCHASE ORDER</div>
      <div class="badge">${po.poNumber} • ${po.status}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <strong>Vendor Details</strong><br/>
      ${po.vendorName}<br/>
      GSTIN: ${po.vendorGstin || 'N/A'}<br/>
      ${po.vendorAddress || ''}<br/>
      ${po.vendorEmail || ''}
    </div>
    <div class="box">
      <strong>Order Metadata</strong><br/>
      PO Date: ${po.poDate}<br/>
      Expected Delivery: ${po.expectedDeliveryDate}<br/>
      Purchase Request: ${po.requestId}<br/>
      Department: ${po.department} (Req: ${po.requestedBy})
    </div>
    <div class="box"><strong>Billing Address</strong><br/>${po.billingAddress}</div>
    <div class="box"><strong>Shipping Address</strong><br/>${po.deliveryAddress}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>SKU</th>
        <th>Item &amp; Description</th>
        <th class="right">Qty</th>
        <th class="right">Unit Price</th>
        <th class="right">Line Base</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${po.sku || '—'}</td>
        <td><strong>${po.itemName}</strong><br/><span style="color:#475569;">${po.description || ''}</span></td>
        <td class="right">${po.quantity}</td>
        <td class="right">₹${Number(po.unitPrice).toLocaleString('en-IN')}</td>
        <td class="right">₹${totals.subtotal.toLocaleString('en-IN')}</td>
      </tr>
    </tbody>
  </table>
  <div class="summary">
    <div class="summary-row"><span>Subtotal</span><span>₹${totals.subtotal.toLocaleString('en-IN')}</span></div>
    <div class="summary-row"><span>Discount (${po.discountPercent || 0}%)</span><span>-₹${totals.discountAmount.toLocaleString('en-IN')}</span></div>
    <div class="summary-row"><span>GST (${po.gstPercent || 0}%)</span><span>+₹${totals.gstAmount.toLocaleString('en-IN')}</span></div>
    <div class="summary-row"><span>Shipping Charges</span><span>+₹${totals.shippingCharges.toLocaleString('en-IN')}</span></div>
    <div class="summary-row total"><span>Final Payable</span><span>₹${totals.finalTotal.toLocaleString('en-IN')}</span></div>
  </div>
  <div class="box" style="margin-top:20px;">
    <strong>Payment Terms:</strong> ${po.paymentTerms} | <strong>Delivery Terms:</strong> ${po.deliveryTerms}<br/>
    <strong>Additional Notes:</strong> ${po.additionalNotes || 'None'}
  </div>
  <p style="font-size:11px;color:#64748B;margin-top:24px;">Generated from ProcurePilot Frontend Demo. Not a live tax/ERP dispatch.</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${po.poNumber}_PurchaseOrder.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function PurchaseOrderDetailModal({
  po,
  isOpen,
  onClose,
  onEditDraft,
  onDuplicatePO,
  onSendForApproval,
  onSimulateApprove,
  onSimulateReject,
  onSubmitPO,
  onCancelPO,
  onDownloadNotice,
}) {
  const [activeView, setActiveView] = useState('preview');
  const [submissionError, setSubmissionError] = useState('');

  if (!po) return null;

  const totals = calculatePoTotals({
    quantity: po.quantity,
    unitPrice: po.unitPrice,
    discountPercent: po.discountPercent,
    gstPercent: po.gstPercent,
    shippingCharges: po.shippingCharges,
  });

  const isDraft = po.status === 'Draft';
  const isAwaiting = po.status === 'Awaiting Approval';
  const isApproved = po.status === 'Approved';
  const isSubmitted = po.status === 'Submitted';
  const isTerminalClosed = isSubmitted || po.status === 'Cancelled';

  const handleSubmitAttempt = () => {
    if (!isApproved) {
      const msg = `Submission Blocked: ${po.poNumber} cannot be submitted until it has been Approved through the Approval Center (current status: ${po.status}).`;
      setSubmissionError(msg);
      onSubmitPO?.(po.id);
      return;
    }
    setSubmissionError('');
    onSubmitPO?.(po.id);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setSubmissionError('');
        onClose();
      }}
      title={`Purchase Order ${po.poNumber}`}
      subtitle={`${po.requestId} • ${po.vendorName} • ${po.department}`}
      maxWidth="max-w-5xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#16231E] transition hover:bg-[#F5F8F6]"
            >
              <Printer className="h-3.5 w-3.5 text-[#175240]" />
              Print PO
            </button>

            <button
              type="button"
              onClick={() => {
                downloadPrintableHtml(po, totals);
                onDownloadNotice?.(po.poNumber);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#16231E] transition hover:bg-[#F5F8F6]"
            >
              <Download className="h-3.5 w-3.5 text-[#175240]" />
              Download Printable PO
            </button>

            <button
              type="button"
              onClick={() => onDuplicatePO?.(po)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-[#F5F8F6]"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate as Draft
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmissionError('');
              onClose();
            }}
            className="rounded-xl bg-[#16231E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3c6d]"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Workflow Stepper & Status Action Controls */}
        <div className="rounded-2xl border border-[#DCE3DF] bg-[#F8FAF9] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#16231E]">PO Workflow Status:</span>
              <Badge variant={getStatusVariant(po.status)} dot>
                {po.status}
              </Badge>
              {isSubmitted && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE3DF] bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                  <Lock className="h-3 w-3" />
                  Locked (Submitted PO cannot be edited)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDraft && (
                <button
                  type="button"
                  onClick={() => onEditDraft?.(po)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5E2D4] bg-[#EAF3EF] px-3 py-1.5 text-xs font-semibold text-[#134234] hover:bg-[#D8EDE4]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Draft
                </button>
              )}

              {isDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setSubmissionError('');
                    onSendForApproval?.(po.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#175240] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#134234]"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Send for Approval (Demo)
                </button>
              )}

              {isAwaiting && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmissionError('');
                      onSimulateApprove?.(po.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#175240] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#134234]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Simulate Approval Center: Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmissionError('');
                      onSimulateReject?.(po.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-semibold text-[#BE123C] hover:bg-[#FFE4E6]"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Simulate Reject
                  </button>
                </>
              )}

              {!isTerminalClosed && (
                <button
                  type="button"
                  onClick={handleSubmitAttempt}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isApproved
                      ? 'bg-gradient-to-r from-[#175240] to-[#175240] text-white hover:brightness-105'
                      : 'border border-[#FDE2B8] bg-[#FFF7E8] text-[#B45309] hover:bg-[#FFEFD1]'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit PO (Demo)
                </button>
              )}

              {(isDraft || isAwaiting) && (
                <button
                  type="button"
                  onClick={() => {
                    setSubmissionError('');
                    onCancelPO?.(po.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Cancel PO
                </button>
              )}
            </div>
          </div>

          {/* 4-Stage Visual Pipeline */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WORKFLOW_STEPS.map((step, idx) => {
              const currentIdx = WORKFLOW_STEPS.indexOf(po.status);
              const reached = currentIdx >= idx;
              const isCurrent = po.status === step;
              return (
                <div
                  key={step}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    isCurrent
                      ? 'border-[#1B5E4A] bg-[#EAF3EF] font-bold text-[#16231E]'
                      : reached
                      ? 'border-[#C5E2D4] bg-[#EAF3EF] font-semibold text-[#134234]'
                      : 'border-[#E5EAE7] bg-white text-slate-400'
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px]">0{idx + 1}.</span>
                  {step}
                </div>
              );
            })}
          </div>

          {/* Governance Rule Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CEE2D8] bg-white px-3.5 py-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#175240]" />
              <span>
                <strong>Approval Rule:</strong> Purchase orders cannot be submitted until approved through the{' '}
                <Link to="/approvals" className="inline-flex items-center gap-0.5 font-semibold text-[#175240] hover:underline">
                  Approval Center
                  <ExternalLink className="h-3 w-3" />
                </Link>
                .
              </span>
            </div>
            {po.approvedBy && (
              <span className="font-medium text-[#134234]">
                Approved by {po.approvedBy} ({po.approvedAt})
              </span>
            )}
          </div>

          {submissionError && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-semibold text-[#BE123C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submissionError}</span>
            </div>
          )}
        </div>

        {/* Sub-tabs: Formal Document Preview vs Activity History */}
        <div className="flex items-center gap-2 border-b border-[#E8EFEA] pb-2">
          <button
            type="button"
            onClick={() => setActiveView('preview')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeView === 'preview'
                ? 'bg-[#16231E] text-white'
                : 'bg-[#F5F8F6] text-slate-600 hover:text-[#16231E]'
            }`}
          >
            Formal Purchase Order Preview
          </button>
          <button
            type="button"
            onClick={() => setActiveView('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeView === 'history'
                ? 'bg-[#16231E] text-white'
                : 'bg-[#F5F8F6] text-slate-600 hover:text-[#16231E]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Activity History ({po.activityHistory?.length || 0})
          </button>
        </div>

        {activeView === 'preview' ? (
          /* Formal Printable Purchase Order Sheet */
          <div
            id="po-print-sheet"
            className="rounded-2xl border border-[#D8E7FA] bg-white p-6 shadow-xs space-y-6 text-xs text-[#16231E]"
          >
            {/* Document Letterhead */}
            <div className="flex flex-col justify-between gap-4 border-b-2 border-[#16231E] pb-4 sm:flex-row sm:items-start">
              <div>
                <p className="font-display text-lg font-extrabold tracking-tight text-[#16231E]">
                  {DEMO_COMPANY_INFO.name}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{DEMO_COMPANY_INFO.billingAddress}</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  GSTIN: {DEMO_COMPANY_INFO.gstin} • PAN: {DEMO_COMPANY_INFO.pan} • {DEMO_COMPANY_INFO.email}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="font-display text-xl font-black tracking-wide text-[#175240]">PURCHASE ORDER</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-[#16231E]">{po.poNumber}</p>
                <div className="mt-1.5 flex sm:justify-end">
                  <Badge variant={getStatusVariant(po.status)} dot>
                    {po.status}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Metadata & Party Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-3.5 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vendor / Supplier</p>
                <p className="text-sm font-bold text-[#16231E]">{po.vendorName}</p>
                <p className="text-slate-600">{po.vendorAddress || 'Registered Supplier Address'}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  GSTIN: {po.vendorGstin || 'N/A'} {po.vendorEmail ? `• ${po.vendorEmail}` : ''}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-3.5 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">PO Date</span>
                  <p className="font-mono font-semibold text-[#16231E]">{po.poDate}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Expected Delivery</span>
                  <p className="font-mono font-semibold text-[#16231E]">{po.expectedDeliveryDate}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Purchase Request</span>
                  <p className="font-mono font-semibold text-[#175240]">{po.requestId}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Quotation Ref</span>
                  <p className="font-mono font-semibold text-[#16231E]">{po.quotationId || 'Direct PO'}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Department &amp; Requester</span>
                  <p className="font-semibold text-[#16231E]">
                    {po.department} — Requested by {po.requestedBy}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5EAE7] bg-white p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billing Address</p>
                <p className="mt-1 text-slate-700">{po.billingAddress}</p>
              </div>

              <div className="rounded-xl border border-[#E5EAE7] bg-white p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shipping / Delivery Address</p>
                <p className="mt-1 text-slate-700">{po.deliveryAddress}</p>
              </div>
            </div>

            {/* Line Item Table */}
            <div className="overflow-hidden rounded-xl border border-[#DCE3DF]">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#F5F8F6] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Item &amp; Specifications</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Unit Price</th>
                    <th className="px-4 py-3 text-right">Line Base</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF]">
                  <tr>
                    <td className="px-4 py-3 font-mono text-slate-500">{po.sku || '—'}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#16231E]">{po.itemName}</p>
                      {po.description && <p className="mt-0.5 text-[11px] text-slate-500">{po.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{po.quantity}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatINR(po.unitPrice)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatINR(totals.subtotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Totals & Commercial Terms */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-7 rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-4 space-y-2">
                <div className="flex flex-wrap gap-x-6 gap-y-1">
                  <p>
                    <span className="font-semibold text-slate-500">Payment Terms:</span>{' '}
                    <strong className="text-[#16231E]">{po.paymentTerms}</strong>
                  </p>
                  <p>
                    <span className="font-semibold text-slate-500">Delivery Terms:</span>{' '}
                    <strong className="text-[#16231E]">{po.deliveryTerms}</strong>
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Additional Notes:</p>
                  <p className="mt-0.5 text-slate-700">{po.additionalNotes || 'No special instructions recorded.'}</p>
                </div>
              </div>

              <div className="md:col-span-5 rounded-xl border border-[#DCE3DF] bg-white p-4 space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium tabular-nums">{formatINR(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#134234]">
                  <span>Discount ({po.discountPercent || 0}%)</span>
                  <span className="font-medium tabular-nums">-{formatINR(totals.discountAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST ({po.gstPercent || 0}%)</span>
                  <span className="font-medium tabular-nums">+{formatINR(totals.gstAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping / Freight</span>
                  <span className="font-medium tabular-nums">+{formatINR(totals.shippingCharges)}</span>
                </div>
                <div className="flex items-center justify-between border-t-2 border-[#16231E] pt-2.5">
                  <span className="font-display text-sm font-bold text-[#16231E]">Final Payable Amount</span>
                  <span className="font-display text-lg font-extrabold text-[#175240] tabular-nums">
                    {formatINR(totals.finalTotal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#D8E7FA] pt-3 text-[11px] text-slate-400">
              <span>ProcurePilot Frontend Demo Document • Subject to standard corporate PO terms &amp; conditions.</span>
              <span>
                {po.approvedBy ? `Digitally Authorized (Demo): ${po.approvedBy}` : 'Pending Authorization Signature'}
              </span>
            </div>
          </div>
        ) : (
          /* Activity History Timeline */
          <div className="rounded-2xl border border-[#E5EAE7] bg-white p-5">
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-[#16231E]">
              Purchase Order Lifecycle Timeline
            </h4>
            <div className="space-y-4">
              {(po.activityHistory || []).map((entry, idx) => (
                <div key={entry.id || idx} className="relative flex gap-3.5 pl-2">
                  <div className="flex flex-col items-center">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#175240] ring-4 ring-[#EAF3EF]" />
                    {idx < (po.activityHistory?.length || 0) - 1 && (
                      <span className="mt-1 h-full w-0.5 bg-[#DCE3DF]" />
                    )}
                  </div>
                  <div className="flex-1 rounded-xl border border-[#E8EFEA] bg-[#F8FAF9] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#16231E]">{entry.title}</span>
                      <span className="font-mono text-[11px] text-slate-500">{entry.timestamp}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{entry.description}</p>
                    <p className="mt-1.5 text-[11px] font-medium text-[#175240]">Actor: {entry.actor}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
