import { useState } from 'react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function SpendingAnalyticsCharts({ spending }) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(null);
  const [hoveredSlice, setHoveredSlice] = useState(null);

  const {
    monthlyBudgetSeries = [],
    spendByDepartment = [],
    spendByCategory = [],
    poValueDistribution = [],
    totalSpend = 0,
  } = spending;

  const maxMonthlyVal = Math.max(
    ...monthlyBudgetSeries.flatMap((m) => [m.allocated, m.committed, m.actual]),
    1
  );
  const maxDeptSpend = Math.max(...spendByDepartment.map((d) => d.amount), 1);
  const maxBracketCount = Math.max(...poValueDistribution.map((b) => b.count), 1);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Monthly Spend & Budget vs Committed vs Actual (₹) */}
        <Card>
          <CardHeader
            title="Monthly Spend: Budget vs. Committed vs. Actual (₹)"
            subtitle="Hover monthly bar clusters to inspect allocated budget, committed spend, and actual payout"
            action={<Badge variant="sky">Demo Monthly Ledger (₹)</Badge>}
          />
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DCE9FA]" />
                  Allocated Budget
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1B5E4A]" />
                  Committed
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#217A5E]" />
                  Actual Spend
                </span>
              </div>

              {hoveredMonthIdx !== null && monthlyBudgetSeries[hoveredMonthIdx] ? (
                <div className="rounded-full border border-[#CEE2D8] bg-[#F5F8F6] px-3 py-1 text-[11px] font-semibold text-[#16231E] tabular-nums">
                  {monthlyBudgetSeries[hoveredMonthIdx].month}: Budget{' '}
                  {formatINR(monthlyBudgetSeries[hoveredMonthIdx].allocated, true)} • Committed{' '}
                  {formatINR(monthlyBudgetSeries[hoveredMonthIdx].committed, true)} • Actual{' '}
                  {formatINR(monthlyBudgetSeries[hoveredMonthIdx].actual, true)}
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">Hover bars for ₹ breakdown</span>
              )}
            </div>

            <div className="grid h-56 grid-cols-6 items-end gap-3 border-b border-[#E7ECE9] pb-3 pt-4">
              {monthlyBudgetSeries.map((m, idx) => {
                const allocPct = Math.round((m.allocated / maxMonthlyVal) * 100);
                const commPct = Math.round((m.committed / maxMonthlyVal) * 100);
                const actPct = Math.round((m.actual / maxMonthlyVal) * 100);
                return (
                  <div
                    key={m.month}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className={`flex h-full flex-col items-center justify-end gap-2 rounded-2xl px-1.5 pt-2 transition ${
                      hoveredMonthIdx === idx ? 'bg-[#F5F8F6]' : ''
                    }`}
                  >
                    <div className="flex h-full w-full items-end justify-center gap-1">
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-[#DCE9FA] transition-all"
                        style={{ height: `${allocPct}%` }}
                        title={`Allocated: ${formatINR(m.allocated)}`}
                      />
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-[#175240] to-[#2E8B6E] transition-all"
                        style={{ height: `${commPct}%` }}
                        title={`Committed: ${formatINR(m.committed)}`}
                      />
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-[#175240] to-[#2DD4BF] transition-all"
                        style={{ height: `${actPct}%` }}
                        title={`Actual: ${formatINR(m.actual)}`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-500">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Spend by Category Donut (Filtered ₹) */}
        <Card>
          <CardHeader
            title="Procurement Spend by Category (₹)"
            subtitle="Interactive breakdown across filtered purchase orders"
          />
          <div className="p-6">
            {spendByCategory.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">
                No active PO spend matches the current filters.
              </p>
            ) : (
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                    {spendByCategory.map((slice) => {
                      const dashLength = (slice.percentage / 100) * circumference;
                      const dashOffset = -(cumulativePercent / 100) * circumference;
                      cumulativePercent += slice.percentage;

                      return (
                        <circle
                          key={slice.category}
                          cx="72"
                          cy="72"
                          r={radius}
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth={hoveredSlice?.category === slice.category ? '20' : '16'}
                          strokeLinecap="round"
                          strokeDasharray={`${Math.max(dashLength - 4, 2)} ${circumference}`}
                          strokeDashoffset={dashOffset}
                          onMouseEnter={() => setHoveredSlice(slice)}
                          onMouseLeave={() => setHoveredSlice(null)}
                          className="cursor-pointer transition-all duration-200"
                        />
                      );
                    })}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {hoveredSlice ? hoveredSlice.category : 'Filtered Spend'}
                    </span>
                    <span className="font-display text-base font-extrabold text-[#16231E] tabular-nums">
                      {formatINR(hoveredSlice ? hoveredSlice.amount : totalSpend, true)}
                    </span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-3">
                  {spendByCategory.map((item) => (
                    <div
                      key={item.category}
                      onMouseEnter={() => setHoveredSlice(item)}
                      onMouseLeave={() => setHoveredSlice(null)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs transition ${
                        hoveredSlice?.category === item.category ? 'bg-[#F5F8F6]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="truncate font-medium text-[#16231E]">{item.category}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="font-bold text-[#16231E]">{formatINR(item.amount, true)}</span>
                        <span className="w-10 rounded-full bg-[#EAF3EF] py-0.5 text-center text-[11px] font-semibold text-[#175240]">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Department Spend & PO Value Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Procurement Spend by Department (₹)"
            subtitle="Filtered active PO spend aggregated by requesting department"
          />
          <div className="p-6 space-y-3.5">
            {spendByDepartment.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No department spend records match current filters.
              </p>
            ) : (
              spendByDepartment.map((dept) => {
                const widthPct = Math.round((dept.amount / maxDeptSpend) * 100);
                return (
                  <div key={dept.department} className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#16231E]">{dept.department}</span>
                      <span className="font-bold text-[#175240] tabular-nums">{formatINR(dept.amount)}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8EFEA]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1B5E4A] to-[#217A5E] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Purchase Order Value Distribution"
            subtitle="PO counts and aggregate spend across Indian Rupee value brackets"
          />
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-4 items-end gap-3 h-40 border-b border-[#E7ECE9] pb-3 pt-4">
              {poValueDistribution.map((bucket) => {
                const heightPct = bucket.count > 0 ? Math.max(16, Math.round((bucket.count / maxBracketCount) * 100)) : 4;
                return (
                  <div key={bucket.label} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="text-[11px] font-bold text-[#16231E] tabular-nums">{bucket.count} PO</span>
                    <div
                      className={`w-10 sm:w-12 rounded-t-xl transition-all ${
                        bucket.count > 0 ? 'bg-gradient-to-t from-[#175240] to-[#2E8B6E]' : 'bg-slate-200'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${bucket.label}: ${bucket.count} PO(s), ${formatINR(bucket.total)}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
              {poValueDistribution.map((bucket) => (
                <div key={bucket.label}>
                  <p className="font-semibold text-[#16231E]">{bucket.label}</p>
                  <p className="text-slate-500 tabular-nums">{formatINR(bucket.total, true)}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
