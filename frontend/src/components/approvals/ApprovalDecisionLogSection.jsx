import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

export default function ApprovalDecisionLogSection({ approvals = [], onSelectApproval }) {
  const recentDecisions = approvals
    .flatMap((app) =>
      (app.decisionHistory || []).map((entry) => ({
        ...entry,
        approvalId: app.id,
        poNumber: app.poNumber,
        itemName: app.itemName,
        parentApproval: app,
      }))
    )
    .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
    .slice(0, 8);

  return (
    <Card>
      <CardHeader
        title="Recent Approval Center Activity"
        subtitle="Audit feed of simulated authorization decisions and synchronized Purchase Order status updates"
        action={<Badge variant="navy">{recentDecisions.length} Latest Events</Badge>}
      />

      <div className="divide-y divide-[#EFF5FC]">
        {recentDecisions.map((entry) => (
          <div
            key={entry.id}
            onClick={() => onSelectApproval?.(entry.parentApproval)}
            className="flex cursor-pointer flex-col justify-between gap-2 px-6 py-3.5 text-xs transition hover:bg-[#F7FAFF] sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-[#2563EB]">{entry.approvalId}</span>
                <span className="font-mono font-semibold text-[#13294B]">{entry.poNumber}</span>
                <span className="font-semibold text-[#13294B]">{entry.action}</span>
              </div>
              <p className="mt-0.5 truncate text-slate-600">
                {entry.itemName} • {entry.comment}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {entry.actor} • {entry.timestamp}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={getStatusVariant(entry.resultingApprovalStatus)} dot>
                {entry.resultingApprovalStatus}
              </Badge>
              <Badge variant={getStatusVariant(entry.resultingPoStatus)}>PO: {entry.resultingPoStatus}</Badge>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
