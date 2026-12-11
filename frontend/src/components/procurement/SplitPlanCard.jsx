import { GitFork, PackageCheck, Truck } from 'lucide-react';
import Badge from '../common/Badge';
import { formatCurrency } from '../../utils/formatters';

const SEGMENT_COLORS = [
  'bg-[#175240]',
  'bg-[#217A5E]',
  'bg-[#389B7C]',
  'bg-[#134234]',
];

const DOT_COLORS = [
  'bg-[#175240]',
  'bg-[#217A5E]',
  'bg-[#389B7C]',
  'bg-[#134234]',
];

export default function SplitPlanCard({
  splitPlan,
  title = 'Intelligent Split Order Allocation',
  compact = false,
}) {
  if (!splitPlan || !Array.isArray(splitPlan.allocations) || splitPlan.allocations.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-[#CEE2D8] bg-gradient-to-br from-[#F6FAF8] via-white to-[#EAF3EF]/60 shadow-2xs ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#175240]">
            <GitFork className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-bold text-[#16231E]">{title}</h3>
              <Badge variant="violet">{splitPlan.algorithm || 'branch_and_bound'}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#52635D]">{splitPlan.summary}</p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#66756F]">
            Combined Total ({splitPlan.total_allocated_quantity}/{splitPlan.total_requested_quantity} units)
          </p>
          <p className="font-display text-base font-bold tabular-nums text-[#16231E]">
            {formatCurrency(splitPlan.total_cost, false, splitPlan.currency)}
          </p>
        </div>
      </div>

      <div
        className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#DCE9E3]"
        role="img"
        aria-label="Vendor quantity allocation share bar"
      >
        {splitPlan.allocations.map((alloc, index) => {
          const width = Number(alloc.share_percent) || 0;
          return (
            <div
              key={alloc.vendor_name}
              style={{ width: `${Math.max(4, width)}%` }}
              title={`${alloc.vendor_name}: ${alloc.allocated_quantity} units (${width}%)`}
              className={`${SEGMENT_COLORS[index % SEGMENT_COLORS.length]} transition-all duration-300 first:rounded-l-full last:rounded-r-full`}
            />
          );
        })}
      </div>

      <div className={`mt-4 grid gap-2.5 ${compact ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
        {splitPlan.allocations.map((alloc, index) => (
          <div
            key={alloc.vendor_name}
            className="rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-3 transition-shadow hover:shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    DOT_COLORS[index % DOT_COLORS.length]
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate font-semibold text-sm text-[#16231E]">
                  {alloc.vendor_name}
                </span>
              </div>
              <Badge variant="navy">
                {alloc.allocated_quantity} units · {Number(alloc.share_percent).toFixed(1)}%
              </Badge>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52635D]">
              <span className="font-semibold tabular-nums text-[#16231E]">
                {formatCurrency(alloc.total_cost, false, alloc.currency)}
              </span>
              <span className="tabular-nums">
                Unit: {formatCurrency(alloc.unit_price, false, alloc.currency)}
              </span>
              {alloc.available_stock != null && (
                <span className="inline-flex items-center gap-1 text-[#5E6D67]">
                  <PackageCheck className="h-3.5 w-3.5 text-[#175240]" aria-hidden="true" />
                  Stock cap: {alloc.available_stock}
                </span>
              )}
              {alloc.delivery_days != null && (
                <span className="inline-flex items-center gap-1 text-[#5E6D67]">
                  <Truck className="h-3.5 w-3.5 text-[#217A5E]" aria-hidden="true" />
                  {alloc.delivery_days}d ETA
                </span>
              )}
            </div>

            {alloc.rationale && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{alloc.rationale}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
