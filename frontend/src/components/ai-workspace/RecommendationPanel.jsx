import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Info,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import Modal from '../common/Modal';
import { EmptyState } from '../common/StateFeedback';
import { formatCurrency } from '../../utils/formatters';

export default function RecommendationPanel({ recommendation }) {
  const [showDetailModal, setShowDetailModal] = useState(false);

  if (!recommendation) {
    return (
      <Card>
        <EmptyState
          title="No recommendation available for this workflow"
          description="Start an evaluation from a saved purchase request to display its findings here."
        />
      </Card>
    );
  }

  const hasReliability =
    recommendation.vendorReliabilityScore !== null && recommendation.vendorReliabilityScore !== undefined;

  return (
    <>
      <div className="rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#EAF3FF] via-[#F7FAFF] to-[#E6F8F5] p-6 shadow-[0_8px_30px_rgba(59,130,246,0.06)] space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">
                <Award className="h-3 w-3" />
                Recommended Supplier
              </Badge>
              <span className="font-mono text-xs font-bold text-[#2563EB]">{recommendation.workflowId}</span>
              <span className="font-mono text-xs text-slate-500">{recommendation.requestId}</span>
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#13294B]">
              {recommendation.recommendedVendor}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 max-w-3xl">{recommendation.explanation}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowDetailModal(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.25)] transition hover:brightness-105"
          >
            <Eye className="h-4 w-4" />
            View Detailed Recommendation
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
            <span className="block text-[11px] font-semibold text-slate-400">Quoted Amount</span>
            <span className="font-display mt-1 block text-xl font-extrabold text-[#13294B] tabular-nums">
              {formatCurrency(recommendation.quotedAmount)}
            </span>
          </div>
          <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
            <span className="block text-[11px] font-semibold text-slate-400">Budget Status</span>
            <span className="mt-1 block text-xs font-bold text-[#0F766E]">{recommendation.budgetStatus}</span>
          </div>
          <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
            <span className="block text-[11px] font-semibold text-slate-400">Delivery Estimate</span>
            <span className="mt-1 block text-sm font-bold text-[#13294B]">{recommendation.deliveryEstimate}</span>
          </div>
          <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
            <span className="block text-[11px] font-semibold text-slate-400">Vendor Reliability</span>
            <span className="mt-1 block text-sm font-bold text-[#2563EB] tabular-nums">
              {hasReliability ? `${recommendation.vendorReliabilityScore}/100` : 'Not Evaluated'}
            </span>
          </div>
        </div>

        {/* Finance & Compliance Quick Findings */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#13294B]">
              <Wallet className="h-4 w-4 text-[#2563EB]" />
              Finance Agent Findings
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              {recommendation.financeFindings.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14B8A6]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#13294B]">
              <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
              Compliance Agent Findings
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              {recommendation.complianceFindings.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14B8A6]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {recommendation.mockPurchaseOrder && (
          <div className="rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] p-4 text-sm text-[#115E59]">
            <strong>Mock purchase order created after human approval</strong>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <span>Order: <strong>{recommendation.mockPurchaseOrder.order_id}</strong></span>
              <span>Vendor: <strong>{recommendation.mockPurchaseOrder.vendor_name}</strong></span>
              <span>Amount: <strong>{formatCurrency(recommendation.mockPurchaseOrder.amount)}</strong></span>
              <span>Status: <strong>{recommendation.mockPurchaseOrder.status}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* Detailed Recommendation Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={`Detailed Recommendation — ${recommendation.recommendedVendor}`}
        subtitle={`${recommendation.workflowId} • ${recommendation.requestId} • Saved agent evaluation`}
        maxWidth="max-w-3xl"
        footer={
          <button
            type="button"
            onClick={() => setShowDetailModal(false)}
            className="rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
          >
            Close
          </button>
        }
      >
        <div className="space-y-5 text-xs">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 px-4 py-3 text-[#13294B]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
            <span>
              <strong>Provisional agent recommendation:</strong> Review the finance and compliance findings before
              recording an approval decision.
            </span>
          </div>

          <div className="rounded-2xl border border-[#E8F0FA] bg-[#F8FBFF] p-4">
            <p className="flex items-center gap-1.5 font-bold text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5" />
              Selection Rationale
            </p>
            <p className="mt-1.5 leading-relaxed text-slate-700">{recommendation.explanation}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#BDECE4] bg-[#E6F8F5]/50 p-4 space-y-2">
              <p className="font-bold text-[#0F766E]">Advantages</p>
              <ul className="space-y-1.5 text-slate-700">
                {recommendation.advantages.map((adv, idx) => (
                  <li key={idx}>• {adv}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#FDE2B8] bg-[#FFF7E8]/60 p-4 space-y-2">
              <p className="flex items-center gap-1.5 font-bold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                Identified Risks
              </p>
              <ul className="space-y-1.5 text-amber-900">
                {recommendation.risks.map((risk, idx) => (
                  <li key={idx}>• {risk}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Alternative Vendor Options */}
          <Card>
            <CardHeader
              title="Alternative Vendor Options"
              subtitle="Comparison against non-selected bidders"
            />
            {recommendation.alternativeOptions.length === 0 ? (
              <p className="p-4 text-slate-500">No alternative bidders submitted for this workflow.</p>
            ) : (
              <div className="divide-y divide-[#EFF5FC]">
                {recommendation.alternativeOptions.map((alt, idx) => (
                  <div key={idx} className="flex flex-col gap-1.5 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#13294B]">{alt.vendorName}</span>
                        <Badge variant={alt.status.includes('Disqualified') || alt.status.includes('Flagged') ? 'rose' : 'sky'}>
                          {alt.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-slate-600">{alt.note}</p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-bold text-[#13294B]">{formatCurrency(alt.quotedAmount)}</p>
                      <p className="text-[11px] text-slate-400">{alt.deliveryEstimate}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </Modal>
    </>
  );
}
