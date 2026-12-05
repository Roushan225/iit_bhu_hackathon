import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, CheckSquare, Clock, DollarSign, Sparkles, Square } from 'lucide-react';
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
}) {
  const quotesForRequest = useMemo(
    () => quotations.filter((q) => q.requestId === selectedRequestId),
    [quotations, selectedRequestId]
  );

  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    setSelectedIds(quotesForRequest.map((q) => q.id));
  }, [selectedRequestId, quotesForRequest.length]);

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
      {/* Selector Card */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#13294B]">Vendor Quotation Comparison</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a purchase request and toggle quotations to evaluate landed cost, delivery speed, terms, and
              anomalies side by side.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-500">Purchase Request:</span>
            <SelectInput
              value={selectedRequestId}
              onChange={(e) => onSelectRequestId(e.target.value)}
              className="w-72"
            >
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

        {/* Selectable quotation chips */}
        {quotesForRequest.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EDF3FA] pt-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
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
                      ? 'border-[#3B82F6] bg-[#EBF4FF] text-[#13294B]'
                      : 'border-[#DCE7F5] bg-white text-slate-500 hover:bg-[#F5F9FF]'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-3.5 w-3.5 text-[#2563EB]" />
                  ) : (
                    <Square className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  <span>{q.vendorName}</span>
                  <span className="font-mono text-[11px] text-slate-500">({formatCurrency(q.totalAmount)})</span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Comparison Summary Banner */}
      <div className="rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#EAF3FF] via-[#F6FAFF] to-[#E6F8F5] p-5 shadow-[0_8px_24px_rgba(59,130,246,0.06)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-2xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-display text-sm font-bold text-[#13294B]">Comparison Summary</h4>
              <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                Criteria-Based Highlighting (Demo)
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{comparison.summary}</p>
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <Card>
        <CardHeader
          title={`Side-by-Side Matrix — ${selectedRequestId}`}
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
                <tr className="border-b border-[#E8F0FA] bg-[#F6FAFF] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
              <tbody className="divide-y divide-[#EFF5FC]">
                {activeQuotes.map((q) => {
                  const isLowest = comparison.lowestPriceId === q.id;
                  const isFastest = comparison.fastestDeliveryId === q.id;
                  const isBestOverall = comparison.bestOverallId === q.id;
                  const hasReliability =
                    q.vendorReliabilityScore !== null && q.vendorReliabilityScore !== undefined;

                  return (
                    <tr
                      key={q.id}
                      onClick={() => onViewDetails(q)}
                      className={`cursor-pointer transition-colors ${
                        isBestOverall ? 'bg-[#E6F8F5]/35 hover:bg-[#E6F8F5]/60' : 'hover:bg-[#F7FAFF]'
                      }`}
                    >
                      <td className="px-5 py-4 align-top">
                        <p className="font-bold text-[#13294B]">{q.vendorName}</p>
                        <p className="font-mono text-[11px] text-slate-400">{q.id}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {isBestOverall && (
                            <Badge variant="teal">
                              <Award className="h-3 w-3" />
                              Best Overall
                            </Badge>
                          )}
                          {isLowest && (
                            <Badge variant="sky">
                              <DollarSign className="h-3 w-3" />
                              Lowest Price
                            </Badge>
                          )}
                          {isFastest && (
                            <Badge variant="navy">
                              <Clock className="h-3 w-3" />
                              Fastest Delivery
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right tabular-nums text-[#13294B]">
                        {formatCurrency(q.unitPrice)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-slate-600">{q.quantity}</td>
                      <td className="px-4 py-4 text-right tabular-nums text-[#13294B]">
                        {formatCurrency(q.subtotal)}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        {q.tax === null ? (
                          <span className="font-semibold text-rose-600">Missing</span>
                        ) : (
                          formatCurrency(q.tax)
                        )}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums">
                        {q.deliveryCharges === null ? (
                          <span className="font-semibold text-rose-600">Missing</span>
                        ) : (
                          formatCurrency(q.deliveryCharges)
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-bold text-[#13294B] tabular-nums">
                        {formatCurrency(q.totalAmount)}
                      </td>
                      <td className="px-4 py-4 font-medium text-[#13294B]">{q.deliveryTimeline}</td>
                      <td className="px-4 py-4">
                        {q.paymentTerms ? (
                          <span className="font-medium text-[#13294B]">{q.paymentTerms}</span>
                        ) : (
                          <span className="font-semibold text-rose-600">Missing</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {hasReliability ? (
                          <span className="font-bold text-[#0F766E] tabular-nums">
                            {q.vendorReliabilityScore}/100
                          </span>
                        ) : (
                          <span className="text-slate-400">Not Evaluated</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={getStatusVariant(q.status)} dot>
                          {q.status}
                        </Badge>
                        {q.anomalies?.length > 0 && (
                          <div className="mt-1.5 space-y-1">
                            {q.anomalies.map((a, i) => (
                              <p key={i} className="flex items-start gap-1 text-[11px] text-rose-600">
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
