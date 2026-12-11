import { useState } from 'react';
import { Card, CardHeader } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function FinanceBudgetCharts({ monthlySpend, departmentBudgets, categorySpend }) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(null);

  const maxMonthlyVal = Math.max(...monthlySpend.flatMap((m) => [m.allocated, m.committed, m.actual]), 1);
  const totalCatSpend = categorySpend.reduce((sum, c) => sum + c.amount, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Chart 1 & 4: Monthly Spending + Allocated vs Committed/Actual */}
      <Card>
        <CardHeader
          title="Monthly Procurement Spending &amp; Budget Cap"
          subtitle="Allocated budget vs. committed and actual spending in INR (demo data)"
        />
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-[#DCE9FA]" />
                Allocated
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1B5E4A]" />
                Committed
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-[#217A5E]" />
                Actual Paid
              </span>
            </div>

            {hoveredMonthIdx !== null && monthlySpend[hoveredMonthIdx] ? (
              <span className="rounded-full border border-[#CEE2D8] bg-[#F5F8F6] px-3 py-1 text-[11px] font-semibold text-[#16231E] tabular-nums">
                {monthlySpend[hoveredMonthIdx].month}: {formatINR(monthlySpend[hoveredMonthIdx].committed, true)}{' '}
                committed / {formatINR(monthlySpend[hoveredMonthIdx].allocated, true)} cap
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">Hover bars to inspect</span>
            )}
          </div>

          <div className="grid h-56 grid-cols-6 items-end gap-3 border-b border-[#E7ECE9] pb-3 pt-4">
            {monthlySpend.map((m, idx) => {
              const allocPct = Math.round((m.allocated / maxMonthlyVal) * 100);
              const commPct = Math.round((m.committed / maxMonthlyVal) * 100);
              const actPct = Math.round((m.actual / maxMonthlyVal) * 100);
              return (
                <div
                  key={m.month}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className={`flex h-full flex-col items-center justify-end gap-2 rounded-2xl px-1 pt-2 transition-colors ${
                    hoveredMonthIdx === idx ? 'bg-[#F5F8F6]' : ''
                  }`}
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-[#DCE9FA]"
                      style={{ height: `${allocPct}%` }}
                      title={`Allocated: ${formatINR(m.allocated)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-[#1B5E4A] to-[#2E8B6E]"
                      style={{ height: `${commPct}%` }}
                      title={`Committed: ${formatINR(m.committed)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-[#175240] to-[#2DD4BF]"
                      style={{ height: `${actPct}%` }}
                      title={`Actual Paid: ${formatINR(m.actual)}`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{m.month}</span>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Chart 2: Budget Utilization by Department */}
      <Card>
        <CardHeader
          title="Budget Utilization by Department"
          subtitle="Committed spend vs. total allocated department cap"
        />
        <div className="space-y-4 p-6">
          {departmentBudgets.map((dept) => {
            const pct = Math.min(100, Math.round((dept.committedSpend / Math.max(dept.allocatedBudget, 1)) * 100));
            const isNearLimit = pct >= 85;
            return (
              <div key={dept.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#16231E]">{dept.department}</span>
                  <span className="tabular-nums text-slate-600">
                    <strong className={isNearLimit ? 'text-amber-700' : 'text-[#16231E]'}>
                      {formatINR(dept.committedSpend, true)}
                    </strong>{' '}
                    / {formatINR(dept.allocatedBudget, true)}{' '}
                    <span className={`font-bold ${isNearLimit ? 'text-amber-700' : 'text-[#134234]'}`}>
                      ({pct}%)
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8EFEA]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isNearLimit
                        ? 'bg-gradient-to-r from-amber-400 to-rose-400'
                        : 'bg-gradient-to-r from-[#1B5E4A] to-[#217A5E]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Chart 3: Spending by Procurement Category */}
      <Card className="lg:col-span-2">
        <CardHeader
          title="Spending by Procurement Category"
          subtitle="Distribution across IT, Cloud, R&D, Security, and Workplace categories (demo data)"
        />
        <div className="flex flex-col items-center gap-8 p-6 sm:flex-row">
          <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
            <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
              {categorySpend.map((slice) => {
                const dashLen = (slice.percentage / 100) * circumference;
                const dashOffset = -(cumulativePct / 100) * circumference;
                cumulativePct += slice.percentage;

                return (
                  <circle
                    key={slice.category}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth="17"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.max(dashLen - 4, 2)} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Category Total</span>
              <span className="font-display text-base font-bold text-[#16231E] tabular-nums">
                {formatINR(totalCatSpend, true)}
              </span>
            </div>
          </div>

          <div className="grid w-full flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
            {categorySpend.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="truncate font-semibold text-[#16231E]">{item.category}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-bold text-[#16231E]">{formatINR(item.amount, true)}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 border border-[#E5EAE7]">
                    {item.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
