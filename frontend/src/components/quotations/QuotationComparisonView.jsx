import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Clock, DollarSign, Sparkles, Square } from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { SelectInput } from '../common/FormControls';
import { EmptyState } from '../common/StateFeedback';
import { compareQuotationsForRequest } from '../../services/quotationService';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function QuotationComparisonView({
  quotations,
  requests,
  selectedRequestId,
  onSelectRequestId,
  onViewDetails,
  showEvaluationLink = true,
}) {
  const effectiveRequestId = selectedRequestId || requests[0]?.id || '';

  const quotesForRequest = useMemo(
    () => quotations.filter((q) => q.requestId === effectiveRequestId),
    [quotations, effectiveRequestId]
  );

  const [selectedIds, setSelectedIds] = useState([]);

  const quoteIdSignature = quotesForRequest.map((q) => q.id).join(',');
  useEffect(() => {
    setSelectedIds(quotesForRequest.map((q) => q.id));
  }, [effectiveRequestId, quoteIdSignature]);

  const toggleQuoteSelection = (quoteId) => {
    setSelectedIds((prev) =>
      prev.includes(quoteId) ? prev.filter((id) => id !== quoteId) : [...prev, quoteId]
    );
  };

  const activeQuotes = useMemo(
    () => quotesForRequest.filter((q) => selectedIds.includes(q.id)),
    [quotesForRequest, selectedIds]
  );

  const comparison = useMemo(() => compareQuotationsForRequest(activeQuotes), [activeQuotes]);

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-white">Vendor Quotation Comparison</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Select a purchase request and toggle quotations to evaluate landed cost, delivery speed, terms, and anomalies side by side.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-400">Purchase Request:</span>
            <SelectInput
              value={effectiveRequestId}
              onChange={(e) => onSelectRequestId(e.target.value)}
              className="w-72"
            >
              {requests.length === 0 && <option value="">No purchase requests</option>}
              {requests.map((req) => {
                const count = quotations.filter((q) => q.requestId === req.id).length;
                return (
                  <option key={req.id} value={req.id}>
                    {req.id} — {req.title} ({count} quote{count !== 1 ? 's' : ''})
                  </option>
                );
              })}
            </SelectInput>
          </div>
        </div>

        {quotesForRequest.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Compare Quotations:
            </span>
            {quotesForRequest.map((q) => {
              const checked = selectedIds.includes(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => toggleQuoteSelection(q.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    checked
                      ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/10 text-[#2DD4BF]'
                      : 'border-white/[0.09] bg-[#06070A] text-slate-400 hover:text-white'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  ) : (
                    <Square className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  <span>{q.vendorName}</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    ({formatCurrency(q.totalAmount, false, q.currency)})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Comparison Summary Banner */}
      <div className="rounded-2xl border border-[#A78BFA]/25 bg-[#A78BFA]/[0.07] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#A78BFA]/30 bg-[#06070A] text-[#A78BFA]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-display text-sm font-bold text-white">Comparison Summary</h4>
              <span className="rounded-full border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#2DD4BF]">
                Criteria-Based Comparison
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{comparison.summary}</p>
            {showEvaluationLink && effectiveRequestId && (
              <Link
                className="mt-1.5 inline-block text-xs font-semibold text-[#2DD4BF] hover:underline"
                to={'/evaluate?request=' + encodeURIComponent(effectiveRequestId)}
              >
                Open evaluation →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <Card>
        <CardHeader
          title={`Side-by-Side Matrix — ${effectiveRequestId || 'None'}`}
          subtitle="Cheapest price is never automatically awarded if warning flags or incomplete terms exist"
        />

        {activeQuotes.length === 0 ? (
          <EmptyState
            title="No quotations selected for comparison"
            description="Select one or more quotations above, or upload a new supplier quotation for this request."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#06070A]/50 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <th className="px-5 py-3.5">Vendor &amp; Highlights</th>
                  <th className="px-4 py-3.5 text-right">Unit Price</th>
                  <th className="px-4 py-3.5 text-right">Qty</th>
                  <th className="px-4 py-3.5 text-right">Subtotal</th>
                  <th className="px-4 py-3.5 text-right">Tax</th>
                  <th className="px-4 py-3.5 text-right">Delivery Fee</th>
                  <th className="px-4 py-3.5 text-right">Final Total</th>
                  <th className="px-4 py-3.5">Delivery Time</th>
                  <th className="px-4 py-3.5">Payment Terms</th>
                  <th className="px-4 py-3.5">Reliability</th>
                  <th className="px-4 py-3.5">Warnings / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {activeQuotes.map((q) => {
                  const isLowest = comparison.lowestPriceId === q.id;
                  const isFastest = comparison.fastestDeliveryId === q.id;
                  const hasReliability =
                    q.vendorReliabilityScore !== null && q.vendorReliabilityScore !== undefined;

                  return (
                    <tr
                      key={q.id}
                      onClick={() => onViewDetails(q)}
                      className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-5 py-4 align-top">
                        <p className="font-bold text-white">{q.vendorName}</p>
                        <p className="font-mono text-[11px] text-slate-500">{q.id}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {isLowest && (
                            <Badge variant="teal">
                              <DollarSign className="h-3 w-3" />
                              Lowest Price
                            </Badge>
                          )}
                          {isFastest && (
                            <Badge variant="violet">
                              <Clock className="h-3 w-3" />
                              Fastest Delivery
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right tabular-nums text-slate-200">
                        {formatCurrency(q.unitPrice, false, q.currency)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-slate-400">{q.quantity}</td>
                      <td className="px-4 py-4 text-right tabular-nums text-slate-200">
                        {formatCurrency(q.subtotal, false, q.currency)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        {q.tax === null ? (
                          <span className="font-semibold text-rose-400">Missing</span>
                        ) : (
                          formatCurrency(q.tax, false, q.currency)
                        )}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        {q.deliveryCharges === null ? (
                          <span className="font-semibold text-rose-400">Missing</span>
                        ) : (
                          formatCurrency(q.deliveryCharges, false, q.currency)
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-bold text-white tabular-nums">
                        {formatCurrency(q.totalAmount, false, q.currency)}
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-200">{q.deliveryTimeline}</td>
                      <td className="px-4 py-4">
                        {q.paymentTerms ? (
                          <span className="font-medium text-slate-200">{q.paymentTerms}</span>
                        ) : (
                          <span className="font-semibold text-rose-400">Missing</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {hasReliability ? (
                          <span className="font-bold text-[#2DD4BF] tabular-nums">
                            {q.vendorReliabilityScore}/100
                          </span>
                        ) : (
                          <span className="text-slate-500">Not Evaluated</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={getStatusVariant(q.status)} dot>
                          {q.status}
                        </Badge>
                        {q.anomalies?.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {q.anomalies.map((a, i) => (
                              <p key={i} className="flex items-start gap-1 text-[11px] text-rose-400">
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>{a.title}</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
