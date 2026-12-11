import { useEffect, useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { FormField, TextAreaInput } from '../common/FormControls';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function FinancialReviewModal({ review, isOpen, onClose, onCompleteReview }) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNote(review?.reviewerNote || '');
    }
  }, [isOpen, review]);

  if (!review) return null;

  const { costBreakdown } = review;
  const isCompleted = review.reviewStatus === 'Completed';
  const remainingAfterPurchase = review.availableBudget - review.requestedAmount;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Financial Review — ${review.requestId}`}
      subtitle={`${review.itemName} • ${review.department}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE3DF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8F6]"
          >
            Close
          </button>
          {!isCompleted && (
            <button
              type="button"
              onClick={() => {
                onCompleteReview(review.id, note);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#175240] to-[#217A5E] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Financial Review Completed
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5 text-xs">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#CEE2D8] bg-[#EAF3EF]/70 px-4 py-3 text-[#16231E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
          <span>
            <strong>Demonstration Review:</strong> Completing this review updates local frontend React state (committed
            spend, available budget, and pending totals) without persisting to a backend server.
          </span>
        </div>

        {/* Status Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5EAE7] bg-[#F7FAF8] p-4">
          <div>
            <p className="text-[11px] text-slate-400">Supplier</p>
            <p className="text-sm font-bold text-[#16231E]">{review.vendorName}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={getStatusVariant(review.budgetStatus)} dot>
              {review.budgetStatus}
            </Badge>
            <Badge variant={getStatusVariant(review.reviewStatus)}>{review.reviewStatus}</Badge>
          </div>
        </div>

        {/* Budget Impact */}
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#E8EFEA] bg-[#F7FAF8] p-4 tabular-nums">
          <div>
            <span className="block text-slate-400">Available Dept Budget</span>
            <span className="mt-0.5 font-display text-sm font-bold text-[#16231E]">
              {formatINR(review.availableBudget)}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Requested Amount</span>
            <span className="mt-0.5 font-display text-sm font-bold text-[#175240]">
              {formatINR(review.requestedAmount)}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Post-Purchase Headroom</span>
            <span
              className={`mt-0.5 font-display text-sm font-bold ${
                remainingAfterPurchase < 0 ? 'text-rose-600' : 'text-[#134234]'
              }`}
            >
              {formatINR(remainingAfterPurchase)}
            </span>
          </div>
        </div>

        {/* Cost Breakdown */}
        <div className="rounded-2xl border border-[#E5EFFA] bg-white p-4 space-y-2 tabular-nums">
          <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">Cost Breakdown</p>
          <div className="flex justify-between text-slate-600">
            <span>Item Subtotal</span>
            <span className="font-semibold text-[#16231E]">{formatINR(costBreakdown.itemSubtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST ({costBreakdown.gstRate})</span>
            <span className="font-semibold text-[#16231E]">+ {formatINR(costBreakdown.gstAmount)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Shipping &amp; Delivery</span>
            <span className="font-semibold text-[#16231E]">+ {formatINR(costBreakdown.shippingCharges)}</span>
          </div>
          <div className="flex justify-between text-[#134234]">
            <span>Discounts</span>
            <span className="font-semibold">- {formatINR(costBreakdown.discounts)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E8EFEA] pt-2 text-sm font-extrabold text-[#16231E]">
            <span>Total Landed Cost</span>
            <span className="text-[#175240]">{formatINR(costBreakdown.totalLandedCost)}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] p-3.5 text-slate-700">
          <strong className="text-[#16231E]">Validation Summary:</strong> {review.validationSummary}
        </div>

        <FormField label="Finance Reviewer Notes (Optional)">
          <TextAreaInput
            rows={2}
            disabled={isCompleted}
            placeholder="Record budget verification comments..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </FormField>
      </div>
    </Modal>
  );
}
