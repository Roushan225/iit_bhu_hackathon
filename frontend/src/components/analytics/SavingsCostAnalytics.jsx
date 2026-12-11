import { AlertCircle, CheckCircle2, Info, Scale } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function SavingsCostAnalytics({ savings }) {
  const {
    estimatedPurchaseValue,
    finalPoValue,
    estimatedSavings,
    potentialSavings,
    realizedPoSavings,
    hasCompletedActuals,
    quotationPriceComparisons = [],
    costByCategory = [],
  } = savings;

  const maxCatVal = Math.max(...costByCategory.map((c) => c.amount), 1);

  return (
    <Card>
      <CardHeader
        title="Savings & Cost Analytics (₹)"
        subtitle="Separates Estimated, Potential, and Realized savings — excludes disqualified or unapproved quotes"
        action={<Badge variant="teal">Strict Savings Governance</Badge>}
      />

      <div className="p-6 space-y-6">
        {/* Estimated vs Final PO + 3 Strict Savings Buckets */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-[#DCE8F8] bg-[#F8FAF9] p-4">
            <span className="text-[11px] font-semibold text-slate-500">Estimated Purchase Value</span>
            <p className="mt-1 font-display text-lg font-extrabold text-[#16231E] tabular-nums">
              {formatINR(estimatedPurchaseValue)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Initial PR cost baseline</p>
          </div>

          <div className="rounded-xl border border-[#DCE8F8] bg-[#F8FAF9] p-4">
            <span className="text-[11px] font-semibold text-slate-500">Final Purchase Order Value</span>
            <p className="mt-1 font-display text-lg font-extrabold text-[#175240] tabular-nums">
              {formatINR(finalPoValue)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Active filtered POs</p>
          </div>

          <div className="rounded-xl border border-[#FDE2B8] bg-[#FFFDF8] p-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#B45309]">Estimated Savings</span>
              <Badge variant="amber">Unapproved</Badge>
            </div>
            <p className="mt-1 font-display text-lg font-extrabold text-[#16231E] tabular-nums">
              {formatINR(estimatedSavings)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Draft / Awaiting Approval variance (not realized)</p>
          </div>

          <div className="rounded-xl border border-[#CEE2D8] bg-[#EAF3EF]/60 p-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#175240]">Potential Savings</span>
              <Badge variant="sky">Approved PO</Badge>
            </div>
            <p className="mt-1 font-display text-lg font-extrabold text-[#16231E] tabular-nums">
              {formatINR(potentialSavings)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Approved POs pending dispatch vs. PR estimate</p>
          </div>

          <div className="rounded-xl border border-[#C5E2D4] bg-[#EAF3EF]/70 p-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#134234]">Realized Savings</span>
              <Badge variant="teal">Submitted (Demo)</Badge>
            </div>
            <p className="mt-1 font-display text-lg font-extrabold text-[#134234] tabular-nums">
              {hasCompletedActuals ? formatINR(realizedPoSavings) : 'Unavailable'}
            </p>
            <p className="mt-1 text-[11px] text-[#134234]">
              {hasCompletedActuals
                ? 'From completed/submitted demo POs only'
                : 'No completed POs in current filter'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-[#CEE2D8] bg-[#F5F8F6] px-4 py-2.5 text-xs text-[#16231E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
          <span>
            <strong>Methodology Safeguard:</strong> Disqualified or unapproved mock quotations are never counted as
            realized savings. Realized figures reflect demo submitted PO deltas only until backend ERP invoices connect.
          </span>
        </div>

        {/* Quotation Price Differences & Category Cost Distribution */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#16231E]">
              <Scale className="h-3.5 w-3.5 text-[#175240]" />
              Quotation Price Comparisons &amp; Vendor Spread (₹)
            </h4>
            <div className="space-y-3">
              {quotationPriceComparisons.map((cmp) => (
                <div
                  key={cmp.requestId}
                  className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-3.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#175240]">{cmp.requestId}</span>
                      <span className="ml-2 font-semibold text-[#16231E]">{cmp.itemName}</span>
                    </div>
                    {cmp.compliantSpreadInr > 0 ? (
                      <Badge variant="teal">
                        <CheckCircle2 className="h-3 w-3" />
                        Compliant Spread: {formatINR(cmp.compliantSpreadInr)}
                      </Badge>
                    ) : (
                      <Badge variant="slate">Unapproved / Single Bid</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#C5E2D4] bg-white px-3 py-2">
                      <span className="text-[10px] font-semibold uppercase text-[#134234]">Selected Vendor</span>
                      <p className="font-semibold text-[#16231E]">{cmp.selectedVendor}</p>
                      <p className="font-mono font-bold text-[#134234]">{formatINR(cmp.selectedQuoteInr)}</p>
                    </div>
                    <div className="rounded-lg border border-[#E5EAE7] bg-white px-3 py-2">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">Alternate Compliant</span>
                      <p className="font-semibold text-[#16231E]">{cmp.alternateVendor}</p>
                      <p className="font-mono font-bold text-slate-600">{formatINR(cmp.alternateQuoteInr)}</p>
                    </div>
                  </div>

                  {cmp.excludedLowestVendor && (
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#BE123C]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      Excluded non-compliant lowest bid: {cmp.excludedLowestVendor}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">{cmp.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#16231E]">
              Cost Distribution by Category (₹)
            </h4>
            <div className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-4 space-y-3">
              {costByCategory.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No category cost data for current filters.</p>
              ) : (
                costByCategory.map((cat) => (
                  <div key={cat.category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#16231E]">{cat.category}</span>
                      <span className="font-bold text-[#16231E] tabular-nums">{formatINR(cat.amount)}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#175240] to-[#217A5E]"
                        style={{ width: `${Math.round((cat.amount / maxCatVal) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
