import { AlertOctagon, CheckCircle2, Clock, Flag, ShieldCheck, Sparkles } from 'lucide-react';
import { StatCard } from '../common/Card';

export default function ComplianceOverviewStats({ reviews }) {
  const totalChecks = reviews.length;
  const compliantCount = reviews.filter((r) => r.overallResult === 'Compliant').length;
  const pendingCount = reviews.filter((r) =>
    ['Pending Review', 'Requires Attention'].includes(r.overallResult)
  ).length;
  const flaggedCount = reviews.filter((r) =>
    ['Non-Compliant', 'Requires Attention', 'High Risk'].includes(r.overallResult)
  ).length;
  const highRiskCount = reviews.filter((r) =>
    ['High Risk'].includes(r.overallResult) || ['High', 'Critical'].includes(r.severity)
  ).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#EAF3FF] via-[#F6FAFF] to-[#E6F8F5] p-6 shadow-[0_8px_30px_rgba(59,130,246,0.06)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE2FA] bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              Policy &amp; Vendor Compliance Governance (Demo Data)
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#13294B]">
              Compliance Dashboard
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Verify procurement policies, supplier eligibility, KYC documents, and purchase compliance checklists
              before orders proceed to final approval. All checks use frontend demonstration state.
            </p>
          </div>

          <div className="rounded-2xl border border-white bg-white/85 px-4 py-3 text-xs shadow-2xs shrink-0">
            <span className="block text-[11px] text-slate-400">Compliance Pass Rate (Demo)</span>
            <span className="font-display text-lg font-extrabold text-[#0F766E] tabular-nums">
              {totalChecks > 0 ? Math.round((compliantCount / totalChecks) * 100) : 0}%
            </span>
          </div>
        </div>
      </div>

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Compliance Checks"
          value={totalChecks}
          subtitle="Active request audits (Demo)"
          icon={ShieldCheck}
          accent="sky"
        />
        <StatCard
          title="Compliant Purchases"
          value={compliantCount}
          change={`${totalChecks > 0 ? Math.round((compliantCount / totalChecks) * 100) : 0}% cleared`}
          trend="up"
          subtitle="Policies satisfied"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Pending Reviews"
          value={pendingCount}
          subtitle="Awaiting compliance sign-off"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Flagged Purchases"
          value={flaggedCount}
          change={flaggedCount > 0 ? 'Action needed' : 'Clear'}
          trend={flaggedCount > 0 ? 'down' : 'up'}
          subtitle="Missing docs or policy flags"
          icon={Flag}
          accent="navy"
        />
        <StatCard
          title="High-Risk Issues"
          value={highRiskCount}
          change={highRiskCount > 0 ? 'Escalated' : 'None'}
          trend={highRiskCount > 0 ? 'down' : 'up'}
          subtitle="High / Critical severity"
          icon={AlertOctagon}
          accent="amber"
        />
      </div>
    </div>
  );
}
