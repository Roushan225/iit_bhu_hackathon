import { Clock, IndianRupee, Percent, PiggyBank, Sparkles, Wallet } from 'lucide-react';
import { StatCard } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function FinanceOverviewStats({
  totalAllocated,
  totalCommitted,
  availableBudget,
  pendingValue,
  utilizationPct,
  pendingReviewCount,
}) {
  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#EAF3FF] via-[#F6FAFF] to-[#E6F8F5] p-6 shadow-[0_8px_30px_rgba(59,130,246,0.06)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE2FA] bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              Financial Governance &amp; Budget Control (Demo Data)
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#13294B]">
              Finance Dashboard
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Monitor department budget allocations in Indian Rupees (₹), inspect GST and landed cost breakdowns, and
              validate procurement requests before approval.
            </p>
          </div>

          <div className="rounded-2xl border border-white bg-white/85 px-4 py-3 text-xs shadow-2xs shrink-0">
            <span className="block text-[11px] text-slate-400">Reviews Awaiting Sign-Off</span>
            <span className="font-display text-lg font-extrabold text-[#13294B] tabular-nums">
              {pendingReviewCount} Request{pendingReviewCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </div>

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Allocated Budget"
          value={formatINR(totalAllocated, true)}
          subtitle={`${formatINR(totalAllocated)} (Demo)`}
          icon={Wallet}
          accent="navy"
        />
        <StatCard
          title="Committed Spend"
          value={formatINR(totalCommitted, true)}
          subtitle={`${formatINR(totalCommitted)} (Demo)`}
          icon={IndianRupee}
          accent="sky"
        />
        <StatCard
          title="Available Budget"
          value={formatINR(availableBudget, true)}
          change={availableBudget > 0 ? 'Headroom open' : 'Depleted'}
          trend={availableBudget > 0 ? 'up' : 'down'}
          subtitle={`${formatINR(availableBudget)}`}
          icon={PiggyBank}
          accent="teal"
        />
        <StatCard
          title="Pending Procurement Value"
          value={formatINR(pendingValue, true)}
          subtitle={`${pendingReviewCount} pending review(s)`}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Budget Utilization"
          value={`${utilizationPct}%`}
          change={utilizationPct > 85 ? 'Near threshold' : 'Controlled'}
          trend={utilizationPct > 85 ? 'down' : 'up'}
          subtitle="Committed vs allocated"
          icon={Percent}
          accent="sky"
        />
      </div>
    </div>
  );
}
