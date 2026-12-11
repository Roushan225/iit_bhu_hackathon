import { useState } from 'react';
import { Receipt } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';
import { SelectInput } from '../common/FormControls';
import { formatINR } from '../../utils/formatters';

export default function PurchaseCostBreakdown({ reviews }) {
  const [selectedId, setSelectedId] = useState(reviews[0]?.requestId || '');
  const selected = reviews.find((r) => r.requestId === selectedId) || reviews[0];

  if (!selected) return null;
  const { costBreakdown } = selected;

  return (
    <Card>
      <CardHeader
        title="Purchase Cost Breakdown"
        subtitle="Detailed landed cost calculation including GST, shipping, and negotiated discounts (demo)"
        action={
          <SelectInput
            value={selected.requestId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-72 py-2 text-xs"
            aria-label="Select purchase request for cost breakdown"
          >
            {reviews.map((rev) => (
              <option key={rev.id} value={rev.requestId}>
                {rev.requestId} — {rev.itemName}
              </option>
            ))}
          </SelectInput>
        }
      />

      <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-2.5 rounded-2xl border border-[#E5EFFA] bg-[#F8FAF9] p-5 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-[#E7ECE9]">
            <span className="font-medium text-slate-600">Item Subtotal ({selected.itemName})</span>
            <span className="font-bold text-[#16231E] tabular-nums">{formatINR(costBreakdown.itemSubtotal)}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-[#E7ECE9]">
            <span className="font-medium text-slate-600">Taxes (GST @ {costBreakdown.gstRate})</span>
            <span className="font-bold text-[#16231E] tabular-nums">+ {formatINR(costBreakdown.gstAmount)}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-[#E7ECE9]">
            <span className="font-medium text-slate-600">Shipping &amp; Delivery Charges</span>
            <span className="font-bold text-[#16231E] tabular-nums">+ {formatINR(costBreakdown.shippingCharges)}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-[#E7ECE9]">
            <span className="font-medium text-[#134234]">Negotiated Discounts</span>
            <span className="font-bold text-[#134234] tabular-nums">- {formatINR(costBreakdown.discounts)}</span>
          </div>
          <div className="flex items-center justify-between pt-2 text-sm">
            <span className="font-display font-extrabold text-[#16231E]">Total Landed Cost</span>
            <span className="font-display text-lg font-extrabold text-[#175240] tabular-nums">
              {formatINR(costBreakdown.totalLandedCost)}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#CEE2D8] bg-gradient-to-br from-[#EAF3EF] to-[#EAF3EF] p-5 text-xs">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-[#16231E]">
              <Receipt className="h-4 w-4 text-[#175240]" />
              Requisition Context
            </div>
            <p className="text-slate-600">
              Supplier: <strong className="text-[#16231E]">{selected.vendorName}</strong>
            </p>
            <p className="text-slate-600">
              Department: <strong className="text-[#16231E]">{selected.department}</strong>
            </p>
            <p className="text-slate-600">
              Available Dept Budget: <strong className="text-[#134234]">{formatINR(selected.availableBudget)}</strong>
            </p>
          </div>
          <p className="mt-4 rounded-xl bg-white/80 p-3 text-[11px] leading-relaxed text-slate-600">
            {selected.validationSummary}
          </p>
        </div>
      </div>
    </Card>
  );
}
