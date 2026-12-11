import { AlertTriangle, IndianRupee, Scale, ShieldAlert } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function FinanceComplianceInsights({ summary }) {
  const { finance, compliance } = summary;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Finance Insights */}
      <Card>
        <CardHeader
          title="Finance Insights (Demo Ledger)"
          subtitle="Budget utilization, department usage, pending reviews, and over-budget alerts"
          action={
            <Badge variant={finance.utilizationPct >= 85 ? 'amber' : 'teal'}>
              <IndianRupee className="h-3 w-3" />
              {finance.utilizationPct}% Utilized
            </Badge>
          }
        />

        <div className="p-6 space-y-5 text-xs">
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#DCE8F8] bg-[#F8FAF9] p-3.5">
            <div>
              <span className="text-slate-500">Budget Utilization</span>
              <p className="mt-1 font-display text-base font-extrabold text-[#16231E] tabular-nums">
                {finance.utilizationPct}%
              </p>
              <p className="text-[11px] text-slate-500">
                {formatINR(finance.totalCommitted, true)} / {formatINR(finance.totalBudget, true)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Pending Fin. Reviews</span>
              <p className="mt-1 font-display text-base font-extrabold text-[#175240] tabular-nums">
                {finance.pendingFinanceReviews}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Over-Budget PRs</span>
              <p className="mt-1 font-display text-base font-extrabold text-[#BE123C] tabular-nums">
                {finance.overBudgetRequests.length}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-[#16231E]">Department-Wise Budget Usage</h4>
            {finance.departments.map((d) => (
              <div key={d.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#16231E]">{d.department}</span>
                  <span className="text-slate-600 tabular-nums">
                    {formatINR(d.committedSpend, true)} / {formatINR(d.allocatedBudget, true)} ({d.utilizationPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8EFEA]">
                  <div
                    className={`h-full rounded-full ${
                      d.utilizationPct >= 85 ? 'bg-[#F59E0B]' : 'bg-[#1B5E4A]'
                    }`}
                    style={{ width: `${Math.min(100, d.utilizationPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {finance.overBudgetRequests.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-bold text-[#BE123C]">Over-Budget / Insufficient Budget PRs</h4>
              {finance.overBudgetRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF8F9] px-3 py-2"
                >
                  <div>
                    <span className="font-mono font-bold text-[#175240]">{req.requestId}</span>
                    <span className="ml-2 font-semibold text-[#16231E]">{req.itemName}</span>
                  </div>
                  <Badge variant={getStatusVariant(req.budgetStatus)}>{req.budgetStatus}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Compliance Insights */}
      <Card>
        <CardHeader
          title="Compliance Insights (Demo Governance)"
          subtitle="Compliant purchases, pending reviews, flagged requests, and high-risk policy issues"
          action={
            <Badge variant={compliance.highRiskIssues.length > 0 ? 'rose' : 'teal'}>
              <Scale className="h-3 w-3" />
              {compliance.totalChecks} Total Checks
            </Badge>
          }
        />

        <div className="p-6 space-y-5 text-xs">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#C5E2D4] bg-[#EAF3EF]/70 p-3">
              <span className="text-[#134234]">Compliant</span>
              <p className="mt-1 font-display text-lg font-extrabold text-[#134234] tabular-nums">
                {compliance.compliantCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#FDE2B8] bg-[#FFFDF8] p-3">
              <span className="text-[#B45309]">Pending Reviews</span>
              <p className="mt-1 font-display text-lg font-extrabold text-[#B45309] tabular-nums">
                {compliance.pendingComplianceCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF8F9] p-3">
              <span className="text-[#BE123C]">Flagged Purchases</span>
              <p className="mt-1 font-display text-lg font-extrabold text-[#BE123C] tabular-nums">
                {compliance.flaggedCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3">
              <span className="text-[#BE123C]">High-Risk Issues</span>
              <p className="mt-1 font-display text-lg font-extrabold text-[#BE123C] tabular-nums">
                {compliance.highRiskIssues.length}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="flex items-center gap-1.5 font-bold text-[#16231E]">
              <ShieldAlert className="h-4 w-4 text-[#BE123C]" />
              Active High-Risk &amp; Flagged Issues
            </h4>
            {compliance.highRiskIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-xl border border-[#FECDD3] bg-[#FFF8F9] p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#175240]">{issue.requestId}</span>
                    <span className="ml-2 font-bold text-[#16231E]">{issue.purchaseItem}</span>
                  </div>
                  <Badge variant={getStatusVariant(issue.severity)} dot>
                    {issue.severity} Risk
                  </Badge>
                </div>
                <p className="flex items-start gap-1.5 text-slate-600">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#BE123C]" />
                  <span>{issue.findings?.[0]}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
