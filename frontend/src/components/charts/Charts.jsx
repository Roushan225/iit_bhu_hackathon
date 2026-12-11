import { useState } from 'react';
import { formatCurrency } from '../../utils/formatters';

export function SpendingComparisonChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxValue = Math.max(...data.flatMap((d) => [d.budget, d.actual]), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DCE9FA]" />
            Allocated Budget
          </span>
          <span className="inline-flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4B89DC]" />
            Actual Spend
          </span>
          <span className="inline-flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
            AI Savings
          </span>
        </div>

        {hoveredIdx !== null && data[hoveredIdx] ? (
          <div className="rounded-full border border-[#DDD6FE] bg-[#F8F7FC] px-3 py-1 text-[11px] font-semibold text-[#1E1B4B] tabular-nums">
            {data[hoveredIdx].month}: {formatCurrency(data[hoveredIdx].actual)} spent •{' '}
            <span className="text-[#0D9488]">+{formatCurrency(data[hoveredIdx].savings)} saved</span>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">Hover bars to inspect monthly breakdown</span>
        )}
      </div>

      <div className="grid h-56 grid-cols-6 items-end gap-3 border-b border-[#ECEEF6] pb-3 pt-4">
        {data.map((item, idx) => {
          const budgetPct = Math.round((item.budget / maxValue) * 100);
          const actualPct = Math.round((item.actual / maxValue) * 100);
          const savingsPct = Math.max(10, Math.round((item.savings / maxValue) * 100));
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`group flex h-full flex-col items-center justify-end gap-2.5 rounded-2xl px-1.5 pt-2 transition-colors ${
                isHovered ? 'bg-[#F8F7FC]' : ''
              }`}
            >
              <div className="flex h-full w-full items-end justify-center gap-1.5">
                <div
                  className="w-3 sm:w-4 rounded-t-md bg-[#DCE9FA] transition-all duration-300"
                  style={{ height: `${budgetPct}%` }}
                  title={`Budget: ${formatCurrency(item.budget)}`}
                />
                <div
                  className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-[#4F46E5] to-[#8B5CF6] transition-all duration-300 group-hover:from-[#5B21B6] group-hover:to-[#4F46E5]"
                  style={{ height: `${actualPct}%` }}
                  title={`Actual: ${formatCurrency(item.actual)}`}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-[#0D9488] to-[#2DD4BF] transition-all duration-300"
                  style={{ height: `${savingsPct}%` }}
                  title={`Savings: ${formatCurrency(item.savings)}`}
                />
              </div>
              <span className="text-xs font-semibold text-slate-500 group-hover:text-[#1E1B4B]">{item.month}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryDonutChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.amount, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
        <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
          {data.map((slice) => {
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
                strokeWidth="17"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(dashLength - 4, 2)} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 hover:opacity-80"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total YTD</span>
          <span className="font-display text-lg font-bold text-[#1E1B4B] tabular-nums">
            {formatCurrency(total, true)}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-3">
        {data.map((item) => (
          <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="truncate font-medium text-slate-700">{item.category}</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
              <span className="font-semibold text-[#1E1B4B]">{formatCurrency(item.amount, true)}</span>
              <span className="w-9 rounded-full bg-[#F8F7FC] py-0.5 text-center text-[11px] font-semibold text-slate-500">
                {item.percentage}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CycleTimeTrendChart({ data }) {
  const width = 460;
  const height = 190;
  const padX = 32;
  const padY = 22;
  const maxVal = 60;

  const getX = (idx) => padX + (idx * (width - padX * 2)) / Math.max(data.length - 1, 1);
  const getY = (val) => height - padY - (val / maxVal) * (height - padY * 2);

  const manualPoints = data.map((d, i) => `${getX(i)},${getY(d.manualHours)}`).join(' ');
  const aiPoints = data.map((d, i) => `${getX(i)},${getY(d.aiHours)}`).join(' ');
  const aiAreaPoints = `${getX(0)},${height - padY} ${aiPoints} ${getX(data.length - 1)},${height - padY}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-5 text-xs">
        <span className="inline-flex items-center gap-2 text-slate-600">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-[#94B3D6]" />
          Legacy Manual Cycle (hrs)
        </span>
        <span className="inline-flex items-center gap-2 font-medium text-[#0F766E]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
          ProcurePilot AI Cycle (hrs)
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
        <defs>
          <linearGradient id="aiTealGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[15, 30, 45, 60].map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#ECEEF6" strokeDasharray="3 3" />
              <text x={0} y={y + 4} fontSize="10" fill="#94A3B8">
                {tick}h
              </text>
            </g>
          );
        })}

        <polygon fill="url(#aiTealGradient)" points={aiAreaPoints} />
        <polyline fill="none" stroke="#94B3D6" strokeWidth="2" strokeDasharray="4 4" points={manualPoints} />
        <polyline fill="none" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" points={aiPoints} />

        {data.map((d, i) => (
          <g key={d.label}>
            <circle cx={getX(i)} cy={getY(d.manualHours)} r="3.5" fill="#94B3D6" />
            <circle cx={getX(i)} cy={getY(d.aiHours)} r="4.5" fill="#14B8A6" stroke="#ffffff" strokeWidth="2" />
            <text x={getX(i)} y={height - 2} textAnchor="middle" fontSize="11" fill="#64748B">
              {d.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
