import { useEffect, useState } from 'react';
import { CheckCircle2, Info, Square, CheckSquare } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput } from '../common/FormControls';
import { formatINR, getStatusVariant } from '../../utils/formatters';

const CHECKLIST_LABELS = [
  { key: 'vendorEligibilityChecked', label: 'Vendor eligibility checked' },
  { key: 'quotationsAvailable', label: 'Required quotations available' },
  { key: 'budgetValidationCompleted', label: 'Budget validation completed' },
  { key: 'requiredDocumentsAvailable', label: 'Required documents available' },
  { key: 'policySatisfied', label: 'Procurement policy satisfied' },
  { key: 'approvalCompleted', label: 'Required approval completed' },
];

export default function ComplianceReviewModal({ review, isOpen, onClose, onToggleChecklist, onCompleteReview }) {
  const [selectedOutcome, setSelectedOutcome] = useState('Compliant');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen && review) {
      setSelectedOutcome(review.overallResult === 'High Risk' ? 'Requires Attention' : 'Compliant');
      setNote(review.reviewerNote || '');
    }
  }, [isOpen, review]);

  if (!review) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Compliance Review — ${review.requestId}`}
      subtitle={`${review.purchaseItem} • ${review.vendor}`}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE7F5] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F4F8FE]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onCompleteReview(review.id, selectedOutcome, note);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Simulate Complete Review
          </button>
        </>
      }
    >
      <div className="space-y-5 text-xs">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 px-4 py-3 text-[#13294B]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <span>
            <strong>Simulated Compliance Action:</strong> Updating checklist items or completing this review modifies
            local React demonstration state only and does not represent real backend verification.
          </span>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2ECF7] bg-[#F7FAFF] p-4 sm:grid-cols-4">
          <div>
            <span className="block text-slate-400">Quotation Amount</span>
            <span className="mt-0.5 font-display text-sm font-bold text-[#13294B] tabular-nums">
              {formatINR(review.quotationAmount)}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Vendor Eligibility</span>
            <div className="mt-1">
              <Badge variant={getStatusVariant(review.vendorEligibilityStatus)}>{review.vendorEligibilityStatus}</Badge>
            </div>
          </div>
          <div>
            <span className="block text-slate-400">Required Docs</span>
            <div className="mt-1">
              <Badge variant={getStatusVariant(review.requiredDocumentsStatus)}>{review.requiredDocumentsStatus}</Badge>
            </div>
          </div>
          <div>
            <span className="block text-slate-400">Overall Result</span>
            <div className="mt-1">
              <Badge variant={getStatusVariant(review.overallResult)} dot>
                {review.overallResult}
              </Badge>
            </div>
          </div>
        </div>

        {/* Interactive Checklist */}
        <div className="rounded-2xl border border-[#E5EFFA] bg-white p-4 space-y-2.5">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
            Interactive Compliance Checklist (Click items to toggle demo state)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CHECKLIST_LABELS.map((item) => {
              const checked = Boolean(review.checklist?.[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleChecklist(review.id, item.key)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    checked
                      ? 'border-[#BDECE4] bg-[#E6F8F5]/60 text-[#0F766E]'
                      : 'border-[#E8F0FA] bg-[#FAFBFD] text-slate-600 hover:bg-[#F2F7FD]'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-[#0D9488]" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className="font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Findings */}
        <div className="rounded-2xl border border-[#E8F0FA] bg-[#F8FBFF] p-4 space-y-1.5">
          <p className="font-bold text-[#13294B]">Verification Findings</p>
          <ul className="space-y-1 text-slate-600">
            {review.findings.map((f, idx) => (
              <li key={idx}>• {f}</li>
            ))}
          </ul>
        </div>

        {/* Outcome & Notes */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Simulated Review Outcome">
            <SelectInput value={selectedOutcome} onChange={(e) => setSelectedOutcome(e.target.value)}>
              <option value="Compliant">Compliant</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Requires Attention">Requires Attention</option>
              <option value="Non-Compliant">Non-Compliant</option>
              <option value="High Risk">High Risk</option>
            </SelectInput>
          </FormField>
          <FormField label="Audit Evidence Notes">
            <TextAreaInput
              rows={2}
              placeholder="Record compliance sign-off or waiver notes..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>
        </div>
      </div>
    </Modal>
  );
}
