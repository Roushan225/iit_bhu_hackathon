import { AlertTriangle, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

export default function WorkflowTimeline({ workflow }) {
  if (!workflow) return null;

  return (
    <Card>
      <CardHeader
        title={`Procurement Workflow Pipeline — ${workflow.workflowId}`}
        subtitle={`${workflow.requestId} • ${workflow.requestTitle}`}
        action={
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-slate-500">{workflow.durationLabel}</span>
            <Badge variant={getStatusVariant(workflow.status)} dot>
              {workflow.status}
            </Badge>
          </div>
        }
      />

      <div className="p-6">
        <ol className="relative ml-4 space-y-4 border-l-2 border-[#DCE3DF]">
          {workflow.stages.map((stage) => {
            const isCompleted = stage.status === 'Completed';
            const isRunning = stage.status === 'Running';
            const isAttention = stage.status === 'Needs Attention';

            return (
              <li key={stage.step} className="ml-7">
                <span
                  className={`absolute -left-4 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-xs font-bold shadow-2xs ${
                    isCompleted
                      ? 'bg-gradient-to-br from-[#175240] to-[#217A5E] text-white'
                      : isRunning
                      ? 'bg-[#1B5E4A] text-white'
                      : isAttention
                      ? 'bg-amber-400 text-[#16231E]'
                      : 'bg-[#E7ECE9] text-slate-500'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isAttention ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    stage.step
                  )}
                </span>

                <div
                  className={`rounded-2xl border px-4 py-3 transition-all ${
                    isRunning
                      ? 'border-[#1B5E4A] bg-[#EAF3EF]/70 shadow-xs'
                      : isAttention
                      ? 'border-[#FDE2B8] bg-[#FFF7E8]/60'
                      : 'border-[#E7ECE9] bg-[#F8FAF9]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#175240]">Step {stage.step}</span>
                      <h4 className="text-xs font-bold text-[#16231E]">{stage.title}</h4>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 border border-[#E5EAE7]">
                        {stage.agent}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {stage.timestamp && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {stage.timestamp}
                        </span>
                      )}
                      <Badge variant={getStatusVariant(stage.status)}>{stage.status}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{stage.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
