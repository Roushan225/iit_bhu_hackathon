import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  History,
  IndianRupee,
  MessageSquareWarning,
  Package,
  Scale,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import Badge from '../common/Badge';
import { FormField, TextAreaInput } from '../common/FormControls';
import Modal from '../common/Modal';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function ApprovalDetailModal({
  approval,
  isOpen,
  onClose,
  onMarkUnderReview,
  onDecisionConfirm,
}) {
  const [confirmMode, setConfirmMode] = useState(null); // null | 'approve' | 'reject' | 'return'
  const [comment, setComment] = useState('');
  const [reasonError, setReasonError] = useState('');

  useEffect(() => {
    setConfirmMode(null);
    setComment('');
    setReasonError('');
  }, [approval?.id, isOpen]);

  if (!approval) return null;

  const {
    purchaseInfo,
    vendorInfo,
    quotationComparison = [],
    financialReview,
    complianceReview,
    aiRecommendation,
    decisionHistory = [],
  } = approval;

  const overBudget =
    financialReview.estimatedAmount > financialReview.availableBudget ||
    financialReview.financeValidationStatus === 'Over Budget' ||
    financialReview.financeValidationStatus === 'Insufficient Budget';

  const canMakeDecision = ['Pending', 'Under Review', 'Returned for Correction'].includes(
    approval.approvalStatus
  );

  const openConfirmPanel = (mode) => {
    setConfirmMode(mode);
    setComment('');
    setReasonError('');
  };

  const submitDecision = (e) => {
    e.preventDefault();
    const trimmed = comment.trim();
    if (confirmMode !== 'approve' && !trimmed) {
      setReasonError(
        confirmMode === 'reject'
          ? 'A rejection reason is required before rejecting this request.'
          : 'Please specify what corrections are needed before returning this request.'
      );
      return;
    }

    onDecisionConfirm?.(approval.id, confirmMode, trimmed);
    setConfirmMode(null);
    setComment('');
    setReasonError('');
  };

  const confirmConfig = {
    approve: {
      title: 'Confirm Approval & Authorize PO',
      description: `Approving ${approval.id} will set Approval Status to "Approved" and update Purchase Order ${approval.poNumber} status to "Approved" in local state.`,
      label: 'Approval Comment (Optional)',
      placeholder: 'Optional manager authorization note...',
      btnText: 'Confirm Approval',
      btnClass: 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white hover:brightness-105',
      required: false,
    },
    reject: {
      title: 'Confirm Rejection',
      description: `Rejecting ${approval.id} will set Approval Status to "Rejected" and update Purchase Order ${approval.poNumber} status to "Rejected".`,
      label: 'Rejection Reason',
      placeholder: 'Explain why this purchase approval request is rejected...',
      btnText: 'Confirm Rejection',
      btnClass: 'bg-rose-600 text-white hover:bg-rose-700',
      required: true,
    },
    return: {
      title: 'Return for Correction',
      description: `Returning ${approval.id} will update Approval Status to "Returned for Correction" and flag ${approval.poNumber} for revision.`,
      label: 'Required Corrections / Instructions',
      placeholder: 'Specify quote, vendor, or budget adjustments required...',
      btnText: 'Confirm Return for Correction',
      btnClass: 'bg-amber-500 text-white hover:bg-amber-600',
      required: true,
    },
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${approval.id} — ${approval.itemName}`}
      subtitle={`PO: ${approval.poNumber} (${approval.poStatus}) • PR: ${approval.requestId} • ${approval.department}`}
      maxWidth="max-w-6xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            Demo Simulation: Changes update local React state immediately (no live ERP/backend calls).
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3c6d]"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-xs text-[#13294B]">
        {/* Prominent Decision Panel */}
        <div className="rounded-2xl border border-[#CFE2FA] bg-gradient-to-r from-[#F2F7FD] via-white to-[#E6F8F5] p-4 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#13294B]">Approval Decision Panel:</span>
              <Badge variant={getStatusVariant(approval.approvalStatus)} dot>
                Approval: {approval.approvalStatus}
              </Badge>
              <Badge variant={getStatusVariant(approval.poStatus)} dot>
                PO ({approval.poNumber}): {approval.poStatus}
              </Badge>
              <Badge variant={getStatusVariant(approval.priority)}>{approval.priority} Priority</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {approval.approvalStatus === 'Pending' && (
                <button
                  type="button"
                  onClick={() => onMarkUnderReview?.(approval.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#EBF4FF]"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Mark Under Review
                </button>
              )}

              {canMakeDecision ? (
                <>
                  <button
                    type="button"
                    onClick={() => openConfirmPanel('approve')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-105"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => openConfirmPanel('return')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE2B8] bg-[#FFF7E8] px-3.5 py-2 text-xs font-semibold text-[#B45309] transition hover:bg-[#FFEFD1]"
                  >
                    <MessageSquareWarning className="h-4 w-4" />
                    Return for Correction
                  </button>
                  <button
                    type="button"
                    onClick={() => openConfirmPanel('reject')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2 text-xs font-semibold text-[#BE123C] transition hover:bg-[#FFE4E6]"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </button>
                </>
              ) : (
                <span className="rounded-xl border border-[#E2ECF7] bg-white px-3 py-1.5 font-semibold text-slate-500">
                  Final decision recorded ({approval.approvalStatus})
                </span>
              )}
            </div>
          </div>

          {/* Inline Confirmation Dialog */}
          {confirmMode && (
            <form
              onSubmit={submitDecision}
              className="rounded-xl border border-[#DCE7F5] bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#13294B]">
                    {confirmConfig[confirmMode].title}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-500">{confirmConfig[confirmMode].description}</p>
                </div>
              </div>

              <FormField
                label={confirmConfig[confirmMode].label}
                required={confirmConfig[confirmMode].required}
                error={reasonError}
              >
                <TextAreaInput
                  rows={2}
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (reasonError) setReasonError('');
                  }}
                  placeholder={confirmConfig[confirmMode].placeholder}
                />
              </FormField>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmMode(null);
                    setReasonError('');
                  }}
                  className="rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${confirmConfig[confirmMode].btnClass}`}
                >
                  {confirmConfig[confirmMode].btnText}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Section 1 & 2: Purchase Information & Vendor Information */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
              <Package className="h-4 w-4 text-[#2563EB]" />
              Purchase Information
            </h4>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] p-3">
              <div>
                <span className="text-slate-400">Purchase Request</span>
                <p className="font-mono font-bold text-[#2563EB]">{approval.requestId}</p>
                <p className="text-[11px] text-slate-600">{purchaseInfo.requestTitle}</p>
              </div>
              <div>
                <span className="text-slate-400">Purchase Order</span>
                <p className="font-mono font-bold text-[#13294B]">{approval.poNumber}</p>
                <p className="text-[11px] text-slate-600">Status: {approval.poStatus}</p>
              </div>
              <div>
                <span className="text-slate-400">Item &amp; Quantity</span>
                <p className="font-semibold text-[#13294B]">{approval.itemName}</p>
                <p className="text-[11px] text-slate-600">Quantity: {approval.quantity} units</p>
              </div>
              <div>
                <span className="text-slate-400">Department &amp; Requester</span>
                <p className="font-semibold text-[#13294B]">{approval.department}</p>
                <p className="text-[11px] text-slate-600">Requested by {purchaseInfo.requestedBy}</p>
              </div>
            </div>
            <div>
              <span className="font-semibold text-slate-500">Specifications: </span>
              <span className="text-slate-700">{purchaseInfo.specifications}</span>
            </div>
            <div className="rounded-xl border border-[#EDF3FA] bg-[#FAFBFD] p-3">
              <span className="font-semibold text-[#13294B]">Business Justification: </span>
              <span className="text-slate-600">{purchaseInfo.businessJustification}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
              <Building2 className="h-4 w-4 text-[#0D9488]" />
              Vendor Information
            </h4>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] p-3">
              <div>
                <span className="text-slate-400">Supplier Name</span>
                <p className="font-bold text-[#13294B]">{vendorInfo.vendorName}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  {vendorInfo.vendorId} • GSTIN: {vendorInfo.gstin}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Eligibility Status</span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(vendorInfo.eligibilityStatus)} dot>
                    {vendorInfo.eligibilityStatus}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-slate-400">Primary Contact</span>
                <p className="font-semibold text-[#13294B]">{vendorInfo.contactPerson}</p>
                <p className="text-[11px] text-slate-600">{vendorInfo.email}</p>
              </div>
              <div>
                <span className="text-slate-400">Related Quotation</span>
                <p className="font-mono font-bold text-[#2563EB]">{vendorInfo.relatedQuotationId || 'Direct PO'}</p>
                <p className="text-[11px] text-slate-600">{vendorInfo.location}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#EDF3FA] bg-white p-3 text-center">
              <div>
                <span className="text-[11px] text-slate-400">Reliability Score</span>
                <p className="font-display text-sm font-bold text-[#13294B]">
                  {vendorInfo.reliabilityScore !== null ? `${vendorInfo.reliabilityScore}/100` : 'Not Evaluated'}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-slate-400">On-Time Rate</span>
                <p className="font-display text-sm font-bold text-[#0F766E]">
                  {vendorInfo.onTimeRate !== null ? `${vendorInfo.onTimeRate}%` : 'N/A'}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-slate-400">Avg Lead Time</span>
                <p className="font-display text-sm font-bold text-[#13294B]">{vendorInfo.avgLeadTimeDays} days</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-600">{vendorInfo.performanceNote}</p>
          </div>
        </div>

        {/* Section 3: Quotation Comparison */}
        <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
              <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" />
              Quotation Comparison ({approval.requestId})
            </h4>
            <span className="rounded-full border border-[#CFE2FA] bg-[#EBF4FF] px-3 py-0.5 text-[11px] font-semibold text-[#2563EB]">
              Lowest stated price is never awarded automatically without compliance &amp; terms check
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2ECF7]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#F6FAFF] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Quote ID</th>
                  <th className="px-4 py-2.5">Vendor</th>
                  <th className="px-4 py-2.5 text-right">Quoted Total (₹)</th>
                  <th className="px-4 py-2.5">Delivery Time</th>
                  <th className="px-4 py-2.5">Payment Terms</th>
                  <th className="px-4 py-2.5">Reliability</th>
                  <th className="px-4 py-2.5">Key Differences &amp; Evaluation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF5FC]">
                {quotationComparison.map((q) => (
                  <tr key={q.quotationId} className={q.isRecommended ? 'bg-[#E6F8F5]/45' : ''}>
                    <td className="px-4 py-3 font-mono font-bold text-[#2563EB]">{q.quotationId}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#13294B]">{q.vendorName}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {q.isRecommended && <Badge variant="teal">Recommended</Badge>}
                        <Badge variant={getStatusVariant(q.complianceStatus.includes('Disqualified') || q.complianceStatus.includes('Non-Compliant') ? 'Rejected' : 'Compliant')}>
                          {q.complianceStatus}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#13294B] tabular-nums">
                      {formatINR(q.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{q.deliveryTimeline}</td>
                    <td className="px-4 py-3 text-slate-600">{q.paymentTerms}</td>
                    <td className="px-4 py-3 font-semibold text-[#13294B]">
                      {q.reliabilityScore !== null ? `${q.reliabilityScore}/100` : 'Not Evaluated'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{q.keyDifference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 4 & 5: Financial Review & Compliance Review */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
                <IndianRupee className="h-4 w-4 text-[#0D9488]" />
                Financial Review
              </h4>
              <Badge variant={getStatusVariant(financialReview.financeValidationStatus)} dot>
                {financialReview.financeValidationStatus}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] p-3">
              <div>
                <span className="text-slate-400">Estimated Purchase Amount</span>
                <p className="font-display text-base font-extrabold text-[#13294B] tabular-nums">
                  {formatINR(financialReview.estimatedAmount)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Department Budget</span>
                <p className="font-bold text-[#13294B] tabular-nums">
                  {formatINR(financialReview.departmentBudget)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Available Budget</span>
                <p className={`font-bold tabular-nums ${overBudget ? 'text-[#BE123C]' : 'text-[#0F766E]'}`}>
                  {formatINR(financialReview.availableBudget)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Utilization (Current → Post-PO)</span>
                <p className="font-bold text-[#13294B] tabular-nums">
                  {financialReview.utilizationPercent}% → {financialReview.afterApprovalUtilizationPercent}%
                </p>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2ECF7]">
              <div
                className={`h-full rounded-full ${
                  financialReview.afterApprovalUtilizationPercent > 100
                    ? 'bg-[#F43F5E]'
                    : financialReview.afterApprovalUtilizationPercent >= 85
                    ? 'bg-[#F59E0B]'
                    : 'bg-[#14B8A6]'
                }`}
                style={{ width: `${Math.min(100, financialReview.afterApprovalUtilizationPercent)}%` }}
              />
            </div>

            <p className="rounded-xl border border-[#EDF3FA] bg-[#FAFBFD] p-3 text-slate-600">
              {financialReview.validationNotes}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
                <Scale className="h-4 w-4 text-[#2563EB]" />
                Compliance Review
              </h4>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-[#E6F8F5] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Score: {complianceReview.complianceScore}/100
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] p-3">
              <div>
                <span className="block text-slate-400">Vendor Eligibility</span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(complianceReview.vendorEligibility)}>
                    {complianceReview.vendorEligibility}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="block text-slate-400">Required Docs</span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(complianceReview.requiredDocumentsStatus)}>
                    {complianceReview.requiredDocumentsStatus}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="block text-slate-400">Policy Check</span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(complianceReview.policyValidationResult.includes('Violation') ? 'Policy Violation' : complianceReview.policyValidationResult.includes('Attention') ? 'Requires Attention' : 'Passed')}>
                    {complianceReview.policyValidationResult}
                  </Badge>
                </div>
              </div>
            </div>

            {complianceReview.complianceWarnings?.length > 0 ? (
              <ul className="space-y-1.5">
                {complianceReview.complianceWarnings.map((warn) => (
                  <li
                    key={warn}
                    className="flex items-start gap-2 rounded-xl border border-[#FDE2B8] bg-[#FFF7E8] px-3 py-2 text-[#B45309]"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{warn}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-[#BDECE4] bg-[#E6F8F5] px-3 py-2.5 font-medium text-[#0F766E]">
                All procurement policy &amp; mandatory document checks passed without warnings.
              </p>
            )}
          </div>
        </div>

        {/* Section 6: Simulated AI Recommendation */}
        <div className="rounded-2xl border border-[#CFE2FA] bg-gradient-to-br from-[#F4F9FF] to-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
              <Bot className="h-4 w-4 text-[#2563EB]" />
              AI Recommendation Summary
            </h4>
            <Badge variant="sky">
              <Sparkles className="h-3 w-3" />
              {aiRecommendation.simulatedLabel}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#DCE7F5] bg-white p-3.5 sm:grid-cols-4">
            <div>
              <span className="text-slate-400">Recommended Vendor</span>
              <p className="font-bold text-[#13294B]">{aiRecommendation.recommendedVendor}</p>
            </div>
            <div>
              <span className="text-slate-400">Recommended Quotation</span>
              <p className="font-mono font-bold text-[#2563EB]">{aiRecommendation.recommendedQuotationId}</p>
            </div>
            <div>
              <span className="text-slate-400">Estimated Total Cost</span>
              <p className="font-bold text-[#13294B] tabular-nums">
                {formatINR(aiRecommendation.estimatedTotalCost)}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Expected Delivery</span>
              <p className="font-semibold text-[#0F766E]">{aiRecommendation.expectedDelivery}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-[#EDF3FA] bg-white p-3 space-y-1.5">
              <p className="font-bold text-[#13294B]">Reasons Behind Recommendation (Demo)</p>
              <ul className="list-disc space-y-1 pl-4 text-slate-600">
                {aiRecommendation.reasons?.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#EDF3FA] bg-white p-3 space-y-1.5">
              <p className="font-bold text-[#13294B]">Risks &amp; Alternative Options (Demo)</p>
              <ul className="list-disc space-y-1 pl-4 text-slate-600">
                {aiRecommendation.risks?.map((risk) => (
                  <li key={risk} className="text-[#B45309]">
                    {risk}
                  </li>
                ))}
                {aiRecommendation.alternatives?.map((alt) => (
                  <li key={alt}>Alternative: {alt}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Decision History */}
        <div className="rounded-2xl border border-[#E2ECF7] bg-white p-4 space-y-3">
          <h4 className="flex items-center gap-2 font-display text-sm font-bold text-[#13294B]">
            <History className="h-4 w-4 text-[#2563EB]" />
            Request Decision Trail
          </h4>
          <div className="space-y-2">
            {decisionHistory.map((h) => (
              <div
                key={h.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] px-3.5 py-2.5 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-semibold text-[#13294B]">
                    {h.action} — <span className="text-slate-600 font-normal">{h.comment}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Actor: {h.actor} • {h.timestamp}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge variant={getStatusVariant(h.resultingApprovalStatus)}>
                    {h.resultingApprovalStatus}
                  </Badge>
                  <Badge variant={getStatusVariant(h.resultingPoStatus)}>PO: {h.resultingPoStatus}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
