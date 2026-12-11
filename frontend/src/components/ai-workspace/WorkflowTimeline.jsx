import { AlertTriangle, CheckCircle2, CircleDashed, Clock } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';

function buildStagesFromResult(result) {
  if (!result) {
    return [
      {
        step: 1,
        title: 'Request Intake & Normalization',
        agent: 'Procurement Orchestrator',
        status: 'Idle',
        description: 'Parses item description, quantity, budget ceiling, and delivery deadline.',
      },
      {
        step: 2,
        title: 'Internal Warehouse Check',
        agent: 'Inventory Sage',
        status: 'Idle',
        description: 'Verifies on-hand and unreserved stock before external sourcing.',
      },
      {
        step: 3,
        title: 'Supplier & Offer Discovery',
        agent: 'Vendor Scout',
        status: 'Idle',
        description: 'Searches registered suppliers, catalogue offers, and past order matches.',
      },
      {
        step: 4,
        title: 'Inline Missing-Data Recovery',
        agent: 'Recovery Handler',
        status: 'Idle',
        description: 'Collects missing stock counts or unconfirmed offer terms inline if needed.',
      },
      {
        step: 5,
        title: 'Financial & Policy Verification',
        agent: 'Finance Guard & Compliance Sentinel',
        status: 'Idle',
        description: 'Audits landed cost, discrepancies, multi-quote compliance, and RAG policy citations.',
      },
      {
        step: 6,
        title: 'Human Approval Gate & Mock PO',
        agent: 'Human Gate',
        status: 'Idle',
        description: 'Requires explicit human approval before recording a mock purchase order.',
      },
    ];
  }

  const invStatus = result.inventory?.status;
  const quotesCount = result.vendor_research?.quotes?.length ?? 0;
  const hasRecovery =
    (result.missing_requirements?.length || 0) > 0 || (result.pending_candidates?.length || 0) > 0;
  const finDone = Boolean(result.finance);
  const compDone = Boolean(result.compliance);
  const gateDone = result.workflow_status === 'mock_purchase_order_created';
  const gateRejected = result.workflow_status === 'approval_rejected';
  const gateWaiting = result.workflow_status === 'awaiting_human_approval';

  return [
    {
      step: 1,
      title: 'Request Intake & Normalization',
      agent: 'Procurement Orchestrator',
      status: result.intake_status === 'ready' ? 'Completed' : 'Needs Input',
      description: result.request_details?.item_description
        ? `${result.request_details.item_description} · Qty ${result.request_details.quantity ?? '—'}`
        : `Request ${result.purchase_request_id}`,
    },
    {
      step: 2,
      title: 'Internal Warehouse Check',
      agent: 'Inventory Sage',
      status: invStatus === 'sufficient' ? 'Completed' : invStatus ? 'Evaluated' : 'Idle',
      description: result.inventory?.message || 'Inventory status evaluated.',
    },
    {
      step: 3,
      title: 'Supplier & Offer Discovery',
      agent: 'Vendor Scout',
      status: quotesCount > 0 ? 'Completed' : result.workflow_status === 'internal_inventory_available' ? 'Skipped' : 'Needs Input',
      description:
        quotesCount > 0
          ? `Discovered ${quotesCount} verified supplier quote(s). Lowest: ${result.vendor_research?.lowest_cost_vendor || 'N/A'}.`
          : 'Awaiting verified supplier offers.',
    },
    {
      step: 4,
      title: 'Inline Missing-Data Recovery',
      agent: 'Recovery Handler',
      status: hasRecovery ? 'Needs Input' : 'Clear',
      description: hasRecovery
        ? `Pending: ${(result.missing_requirements || []).join(', ') || `${result.pending_candidates.length} candidate offer(s)`}`
        : 'No missing inventory or supplier offer blockers.',
    },
    {
      step: 5,
      title: 'Financial & Policy Verification',
      agent: 'Finance Guard & Compliance Sentinel',
      status: finDone && compDone ? 'Completed' : finDone || compDone ? 'Partial' : 'Standby',
      description:
        finDone || compDone
          ? `Budget: ${result.finance?.budget?.status?.replaceAll('_', ' ') || 'N/A'} · Policy: ${
              result.compliance?.overall_status?.replaceAll('_', ' ') || 'N/A'
            }`
          : 'Runs automatically once verified quotes are present.',
    },
    {
      step: 6,
      title: 'Human Approval Gate & Mock PO',
      agent: 'Human Gate',
      status: gateDone ? 'Completed' : gateRejected ? 'Rejected' : gateWaiting ? 'Awaiting Approval' : 'Standby',
      description: result.mock_purchase_order
        ? `Issued ${result.mock_purchase_order.order_id} (${result.mock_purchase_order.vendor_name})`
        : result.approval?.message || 'Awaiting specialist completion.',
    },
  ];
}

export default function WorkflowTimeline({ result, runId }) {
  const stages = buildStagesFromResult(result);

  return (
    <Card>
      <CardHeader
        microLabel="STAGE PROGRESSION"
        title={result ? `Execution Timeline — ${runId || result.purchase_request_id}` : 'Execution Timeline Blueprint'}
        subtitle={
          result
            ? `Live stage outcomes returned for ${result.purchase_request_id}`
            : 'Idle orchestration blueprint — no fabricated execution events'
        }
        action={
          result ? (
            <Badge variant={result.workflow_status === 'mock_purchase_order_created' ? 'teal' : 'violet'} dot>
              {result.workflow_status?.replaceAll('_', ' ')}
            </Badge>
          ) : (
            <Badge variant="slate">Idle</Badge>
          )
        }
      />

      <div className="p-5">
        <ol className="relative ml-3.5 space-y-3 border-l border-white/[0.1]">
          {stages.map((stage) => {
            const isDone = stage.status === 'Completed' || stage.status === 'Clear';
            const isWarn = stage.status === 'Needs Input' || stage.status === 'Awaiting Approval' || stage.status === 'Rejected';
            const badgeVariant = isDone ? 'teal' : isWarn ? 'amber' : 'slate';

            return (
              <li key={stage.step} className="ml-6">
                <span
                  className={`absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold ${
                    isDone
                      ? 'border-[#2DD4BF]/50 bg-[#0D0F14] text-[#2DD4BF]'
                      : isWarn
                      ? 'border-amber-400/50 bg-[#0D0F14] text-amber-400'
                      : 'border-white/[0.12] bg-[#06070A] text-slate-500'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : isWarn ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : stage.status === 'Idle' ? (
                    <CircleDashed className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                </span>

                <div className="rounded-xl border border-white/[0.07] bg-[#06070A] px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#2DD4BF]">0{stage.step}</span>
                      <h4 className="text-xs font-bold text-white">{stage.title}</h4>
                      <span className="rounded border border-white/[0.08] bg-[#0D0F14] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                        {stage.agent}
                      </span>
                    </div>
                    <Badge variant={badgeVariant}>{stage.status}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{stage.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
