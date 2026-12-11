import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck,
  FileText,
  Printer,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import Badge from '../common/Badge';
import { formatCurrency } from '../../utils/formatters';

const WORKFLOW_LABELS = {
  clarification_required: 'Request needs clarification',
  internal_inventory_available: 'Stock covers this request',
  awaiting_supplier_quotes: 'Missing verified supplier offers',
  specialist_failure: 'An agent needs attention',
  specialists_complete: 'More verified data needed',
  awaiting_human_approval: 'Ready for human review',
  approval_rejected: 'Recommendation rejected',
  mock_purchase_order_created: 'Mock purchase order created',
};

export default function RecommendationPanel({
  result,
  canReview = false,
  busy = false,
  onApprove,
  onReject,
  onViewPo,
  onInspectInventory,
  showPoLink = true,
}) {
  if (!result) return null;

  const research = result.vendor_research;
  const finance = result.finance;
  const compliance = result.compliance;
  const po = result.mock_purchase_order;

  const recommendedQuote =
    research?.quotes?.find((q) => q.vendor_name === result.recommended_vendor) || null;

  return (
    <div className="space-y-5">
      {/* Final Recommendation & Human Approval Gate */}
      <section
        aria-live="polite"
        className="showcase-card rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro-label text-[#2DD4BF]">FINAL PROCUREMENT RECOMMENDATION</span>
              <Badge
                variant={
                  result.workflow_status === 'mock_purchase_order_created'
                    ? 'teal'
                    : result.workflow_status === 'awaiting_human_approval'
                    ? 'amber'
                    : result.workflow_status === 'approval_rejected'
                    ? 'rose'
                    : 'violet'
                }
                dot
              >
                {WORKFLOW_LABELS[result.workflow_status] || result.workflow_status}
              </Badge>
            </div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              {result.recommended_vendor ? (
                <>
                  <Award className="h-5 w-5 text-[#2DD4BF]" />
                  <span>{result.recommended_vendor}</span>
                </>
              ) : (
                <span>{WORKFLOW_LABELS[result.workflow_status] || 'Evaluation Summary'}</span>
              )}
            </h3>
          </div>

          {recommendedQuote && (
            <div className="rounded-xl border border-[#2DD4BF]/30 bg-[#06070A] px-4 py-2 text-right">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-slate-500">
                Recommended Landed Total
              </span>
              <span className="font-display text-lg font-bold text-[#2DD4BF] tabular-nums">
                {formatCurrency(recommendedQuote.calculated_total, false, recommendedQuote.currency)}
              </span>
            </div>
          )}
        </div>

        <p className="text-xs leading-relaxed text-slate-300">{result.rationale}</p>

        {/* Human Approval Interface */}
        {canReview && (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-400/35 bg-amber-400/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                HUMAN-IN-THE-LOOP GATE
              </p>
              <p className="mt-0.5 text-xs text-slate-200">
                Approve to issue a mock purchase order, or reject to return the evaluation for revision.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={onReject}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject Recommendation
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve Mock Order
              </button>
            </div>
          </div>
        )}

        {/* Issued Mock PO Card */}
        {po && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#2DD4BF]/35 bg-[#06070A] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/12 text-[#2DD4BF]">
                <FileCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-[#2DD4BF]">
                  {po.order_id} · <span className="text-amber-300">Simulated Mock Order</span>
                </p>
                <p className="text-xs text-white">
                  Issued to <strong>{po.vendor_name}</strong> ·{' '}
                  <span className="font-mono">{formatCurrency(po.amount, false, po.currency)}</span>
                </p>
              </div>
            </div>
            {showPoLink &&
              (onViewPo ? (
                <button
                  type="button"
                  onClick={() => onViewPo(po)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] transition hover:border-[#2DD4BF]/40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Open Printable PO Sheet →
                </button>
              ) : (
                <Link
                  to={`/review?request=${encodeURIComponent(result.purchase_request_id || '')}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] transition hover:border-[#2DD4BF]/40"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Open Printable PO Sheet →
                </Link>
              ))}
          </div>
        )}

        {result.workflow_status === 'internal_inventory_available' &&
          (onInspectInventory ? (
            <button
              type="button"
              onClick={onInspectInventory}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2DD4BF] hover:underline"
            >
              View warehouse inventory allocation →
            </button>
          ) : (
            <Link to="/evaluate?view=inventory" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2DD4BF] hover:underline">
              View warehouse inventory allocation →
            </Link>
          ))}
      </section>

      {/* Evidence & Output Panels: Finance + Compliance RAG */}
      {(finance || compliance) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Finance Evidence Panel */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#2DD4BF]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">Finance Guard Evidence</h4>
              </div>
              {finance?.budget?.status && (
                <Badge variant={finance.budget.status === 'within_budget' ? 'teal' : 'amber'}>
                  {finance.budget.status.replaceAll('_', ' ')}
                </Badge>
              )}
            </div>

            {!finance ? (
              <p className="text-xs text-slate-500">Finance verification pending supplier quotes.</p>
            ) : (
              <div className="space-y-2.5">
                {finance.budget && (
                  <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#06070A] px-3.5 py-2.5 text-xs">
                    <span className="text-slate-400">Remaining Budget Headroom</span>
                    <span className="font-mono font-bold text-[#2DD4BF]">
                      {formatCurrency(finance.budget.remaining_amount, false, finance.budget.currency)}
                    </span>
                  </div>
                )}
                {(finance.quotes || []).map((q) => (
                  <div key={q.vendor_name} className="rounded-xl border border-white/[0.07] bg-[#06070A] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{q.vendor_name}</span>
                      <span className="font-mono text-[#2DD4BF]">
                        {formatCurrency(q.calculated_total, false, q.currency)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Stated: {formatCurrency(q.stated_total, false, q.currency)} ·{' '}
                      {q.discrepancies?.length ? (
                        <span className="text-rose-400">{q.discrepancies.join(' · ')}</span>
                      ) : (
                        'Line-item math verified'
                      )}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compliance & Policy RAG Evidence Panel */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#A78BFA]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">Compliance &amp; RAG Evidence</h4>
              </div>
              {compliance?.overall_status && (
                <Badge variant={compliance.overall_status === 'compliant' ? 'teal' : 'amber'}>
                  {compliance.overall_status.replaceAll('_', ' ')}
                </Badge>
              )}
            </div>

            {!compliance ? (
              <p className="text-xs text-slate-500">Compliance audit pending supplier quotes.</p>
            ) : (
              <div className="space-y-2.5">
                {(compliance.findings || []).map((f, i) => (
                  <div key={`${f.code || 'finding'}-${i}`} className="rounded-xl border border-white/[0.07] bg-[#06070A] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{f.code || 'Policy Check'}</span>
                      <Badge variant={f.status === 'passed' ? 'teal' : f.status === 'failed' ? 'rose' : 'amber'}>
                        {f.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{f.message}</p>
                    {f.evidence_reference && (
                      <p className="mt-1 flex items-center gap-1 font-mono text-[10px] text-[#A78BFA]">
                        <FileText className="h-3 w-3" />
                        {f.evidence_reference}
                      </p>
                    )}
                    {(f.evidence || []).map((ev, j) => (
                      <blockquote
                        key={j}
                        className="mt-2 border-l-2 border-[#2DD4BF] bg-[#0D0F14] px-2.5 py-1.5 text-[11px] text-slate-300 rounded-r-md"
                      >
                        {ev.filename ? <strong className="text-white">{ev.filename}: </strong> : ''}
                        {ev.excerpt}
                      </blockquote>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Supplier Comparison Table */}
      {research?.quotes?.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <div className="border-b border-white/[0.07] px-5 py-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Shortlisted Supplier Comparison ({research.quotes.length})
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-[#06070A] font-mono text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5 text-right">Landed Total</th>
                  <th className="px-4 py-2.5">Delivery</th>
                  <th className="px-4 py-2.5">Reliability</th>
                  <th className="px-4 py-2.5">Findings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {research.quotes.map((quote) => (
                  <tr key={quote.vendor_name} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-semibold text-white">
                      {quote.vendor_name}
                      {quote.vendor_name === result.recommended_vendor && (
                        <span className="ml-2 rounded border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-1.5 py-0.5 font-mono text-[9px] text-[#2DD4BF]">
                          RECOMMENDED
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#2DD4BF]">
                      {formatCurrency(quote.calculated_total, false, quote.currency)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">
                      {quote.delivery_days == null ? 'Unknown' : `${quote.delivery_days} days`}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-300">
                      {quote.reliability_percent != null ? `${quote.reliability_percent}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">
                      {quote.findings?.length ? quote.findings.join(' · ') : 'Verified'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Warnings / Agent Errors */}
      {[
        ...new Set([
          ...(result.agent_errors || []),
          ...(result.warnings || []),
          ...(finance?.warnings || []),
          ...(research?.warnings || []),
          ...(compliance?.warnings || []),
        ]),
      ].length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] p-4">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Orchestrator Advisories
          </p>
          <ul className="space-y-1 text-xs text-amber-200">
            {[
              ...new Set([
                ...(result.agent_errors || []),
                ...(result.warnings || []),
                ...(finance?.warnings || []),
                ...(research?.warnings || []),
                ...(compliance?.warnings || []),
              ]),
            ].map((msg) => (
              <li key={msg}>• {msg}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
