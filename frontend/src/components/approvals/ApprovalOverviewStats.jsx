import { CheckCircle2, Clock, Flame, IndianRupee, XCircle } from 'lucide-react';
import { StatCard } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function ApprovalOverviewStats({ approvals = [] }) {
  const pendingItems = approvals.filter(
    (a) => a.approvalStatus === 'Pending' || a.approvalStatus === 'Under Review'
  );
  const highPriorityPendingCount = pendingItems.filter((a) => a.priority === 'High').length;
  const approvedCount = approvals.filter((a) => a.approvalStatus === 'Approved').length;
  const rejectedCount = approvals.filter((a) => a.approvalStatus === 'Rejected').length;
  const awaitingValue = pendingItems.reduce((sum, a) => sum + (Number(a.requestedAmount) || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Approval Center</h1>
        <p className="mt-1 text-sm text-slate-500">
          Human-in-the-loop governance gate. Inspect financial validation, compliance, quotation trade-offs, and
          simulated AI recommendations before authorizing PO dispatch (Demo figures in ₹).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Total Pending Approvals"
          value={pendingItems.length}
          subtitle="Pending & Under Review"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="High Priority Approvals"
          value={highPriorityPendingCount}
          subtitle="Urgent manager review"
          icon={Flame}
          accent="sky"
        />
        <StatCard
          title="Approved Requests"
          value={approvedCount}
          subtitle="POs cleared for dispatch"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Rejected Requests"
          value={rejectedCount}
          subtitle="Blocked / Declined"
          icon={XCircle}
          accent="navy"
        />
        <StatCard
          title="Total Value Awaiting Approval"
          value={formatINR(awaitingValue, true)}
          subtitle="Pending authorization (₹)"
          icon={IndianRupee}
          accent="teal"
        />
      </div>
    </div>
  );
}
