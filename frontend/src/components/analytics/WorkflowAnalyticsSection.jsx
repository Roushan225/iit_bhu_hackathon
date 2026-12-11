import { CheckCircle2, Clock, HelpCircle, XCircle } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

export default function WorkflowAnalyticsSection({ workflow }) {
  const {
    totalPrCount,
    prByStatus = [],
    poByStatus = [],
    approvedCount,
    rejectedCount,
    returnedCount,
    pendingApprovalCount,
    avgApprovalTimeDays,
    avgRequestToPoDays,
    pendingPrCount,
    completedWorkflowsCount,
  } = workflow;

  const maxPrCount = Math.max(...prByStatus.map((p) => p.count), 1);
  const maxPoCount = Math.max(...poByStatus.map((p) => p.count), 1);

  return (
    <Card>
      <CardHeader
        title="Procurement Workflow Analytics (Demo Metrics)"
        subtitle="Status distributions, approval outcomes, and cycle-time transparency"
        action={<Badge variant="navy">Time in Days • Qty as Counts</Badge>}
      />

      <div className="p-6 space-y-6">
        {/* Top Workflow Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Approval Success</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#134234] tabular-nums">
              <CheckCircle2 className="h-4 w-4" />
              {approvedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5EAE7] bg-[#FFF8F9] p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Approval Rejections</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#BE123C] tabular-nums">
              <XCircle className="h-4 w-4" />
              {rejectedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Avg Approval Time</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#175240] tabular-nums">
              <Clock className="h-4 w-4" />
              {avgApprovalTimeDays} days
            </p>
          </div>
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Avg Request-to-PO</span>
            <p className="mt-1 font-display text-lg font-extrabold text-[#16231E] tabular-nums">
              {avgRequestToPoDays} days
            </p>
          </div>
          <div className="rounded-xl border border-[#E5EAE7] bg-[#FFFDF8] p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Pending Requests</span>
            <p className="mt-1 font-display text-lg font-extrabold text-[#B45309] tabular-nums">{pendingPrCount}</p>
          </div>
          <div className="rounded-xl border border-[#E5EAE7] bg-[#EAF3EF]/60 p-3.5">
            <span className="text-[11px] font-medium text-slate-500">Completed Workflows</span>
            <p className="mt-1 font-display text-lg font-extrabold text-[#134234] tabular-nums">
              {completedWorkflowsCount}
            </p>
          </div>
        </div>

        {/* Status Breakdown Bars */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-bold text-[#16231E]">Purchase Requests by Status</h4>
              <span className="text-slate-500">{totalPrCount} total PRs</span>
            </div>
            {prByStatus.map((item) => (
              <div key={item.status} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant={getStatusVariant(item.status)} dot>
                    {item.status}
                  </Badge>
                  <span className="font-bold text-[#16231E] tabular-nums">{item.count} requests</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                  <div
                    className="h-full rounded-full bg-[#1B5E4A]"
                    style={{ width: `${Math.round((item.count / maxPrCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-bold text-[#16231E]">Purchase Orders by Status (Filtered)</h4>
              <span className="text-slate-500">
                Approvals: {pendingApprovalCount} pending • {returnedCount} returned
              </span>
            </div>
            {poByStatus.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No POs match current filters.</p>
            ) : (
              poByStatus.map((item) => (
                <div key={item.status} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <Badge variant={getStatusVariant(item.status)} dot>
                      {item.status}
                    </Badge>
                    <span className="font-bold text-[#16231E] tabular-nums">{item.count} POs</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                    <div
                      className="h-full rounded-full bg-[#217A5E]"
                      style={{ width: `${Math.round((item.count / maxPoCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Calculation Methodology Note */}
        <div className="rounded-xl border border-[#CEE2D8] bg-[#F5F8F6] p-4 text-xs text-[#16231E] space-y-1.5">
          <p className="flex items-center gap-1.5 font-bold">
            <HelpCircle className="h-4 w-4 text-[#175240]" />
            How Workflow Metrics Are Calculated (Demo Formula Guide)
          </p>
          <ul className="grid grid-cols-1 gap-1.5 pl-5 list-disc text-slate-600 md:grid-cols-2">
            <li>
              <strong>Average Approval Time (days):</strong> Mean days elapsed from Approval Center submission to
              Approved/Rejected decision across reviewed POs.
            </li>
            <li>
              <strong>Average Request-to-PO Time (days):</strong> Mean days elapsed from Purchase Request intake to Draft
              PO creation across filtered records.
            </li>
            <li>
              <strong>Pending Procurement Requests:</strong> PRs in Awaiting Approval, Agent Analyzing, or Changes
              Requested status.
            </li>
            <li>
              <strong>Completed Workflows:</strong> PRs that reached PO Generated or Fulfilled from Inventory status.
            </li>
          </ul>
        </div>
      </div>
    </Card>
  );
}
