import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

const CHECKLIST_GATES = [
  { key: 'vendorEligibilityChecked', label: 'Vendor Eligibility' },
  { key: 'quotationsAvailable', label: 'Quotations Ready' },
  { key: 'budgetValidationCompleted', label: 'Budget Validated' },
  { key: 'requiredDocumentsAvailable', label: 'Required Docs' },
  { key: 'policySatisfied', label: 'Policy Satisfied' },
  { key: 'approvalCompleted', label: 'Approval Gate' },
];

export default function ComplianceChecklistBoard({ reviews = [], onSelectReview }) {
  return (
    <Card>
      <CardHeader
        title="Purchase Request Compliance Checklist"
        subtitle="Six-gate verification status across active purchase requests (click any row to inspect or simulate)"
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F3F0FF] px-3 py-1 text-xs font-semibold text-[#5B21B6]">
            <ClipboardCheck className="h-3.5 w-3.5" />
            6 Mandatory Gates
          </span>
        }
      />

      <div className="space-y-3">
        {reviews.map((review) => {
          const completedCount = CHECKLIST_GATES.filter((g) => review.checklist?.[g.key]).length;
          const progressPct = Math.round((completedCount / CHECKLIST_GATES.length) * 100);

          return (
            <button
              key={review.id}
              type="button"
              onClick={() => onSelectReview?.(review)}
              className="block w-full rounded-xl border border-[#DCE8F8] bg-[#FAF9FD] p-4 text-left transition-all hover:border-[#C4B5FD] hover:bg-white hover:shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#5B21B6]">{review.requestId}</span>
                  <span className="text-sm font-semibold text-[#1E1B4B]">{review.purchaseItem}</span>
                  <span className="text-xs text-slate-500">({review.vendor})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#1E1B4B] tabular-nums">
                    {completedCount}/{CHECKLIST_GATES.length} gates ({progressPct}%)
                  </span>
                  <Badge variant={getStatusVariant(review.overallResult)} dot>
                    {review.overallResult}
                  </Badge>
                </div>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E6E8F2]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPct === 100 ? 'bg-[#14B8A6]' : progressPct >= 60 ? 'bg-[#4F46E5]' : 'bg-[#F59E0B]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {CHECKLIST_GATES.map((gate) => {
                  const passed = Boolean(review.checklist?.[gate.key]);
                  return (
                    <div
                      key={gate.key}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                        passed
                          ? 'border-[#BDECE4] bg-[#E6F8F5] text-[#0F766E]'
                          : 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
                      }`}
                    >
                      {passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{gate.label}</span>
                    </div>
                  );
                })}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
