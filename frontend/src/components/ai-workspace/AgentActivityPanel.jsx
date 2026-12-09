import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Clock, Loader2 } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';
import Badge from '../common/Badge';
import { getStatusVariant } from '../../utils/formatters';

export default function AgentActivityPanel({ activities }) {
  const [expandedIds, setExpandedIds] = useState(() => (activities[0] ? [activities[0].id] : []));

  const toggleExpand = (id) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <Card>
      <CardHeader
        title="Live Agent Activity Feed"
        subtitle="Sequential demonstration log of agent actions and expandable reasoning"
      />
      <div className="divide-y divide-[#EFF5FC] p-4 space-y-1">
        {activities.map((act) => {
          const isExpanded = expandedIds.includes(act.id);
          const StatusIcon =
            act.status === 'Running'
              ? Loader2
              : act.status === 'Needs Attention'
              ? AlertTriangle
              : CheckCircle2;

          return (
            <div key={act.id} className="rounded-xl p-3 transition hover:bg-[#F7FAFF]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <StatusIcon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      act.status === 'Running'
                        ? 'animate-spin text-[#3B82F6]'
                        : act.status === 'Needs Attention'
                        ? 'text-amber-500'
                        : 'text-[#14B8A6]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#13294B]">{act.agentName}</span>
                      <Badge variant={getStatusVariant(act.status)}>{act.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">{act.description}</p>
                    <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {act.timestamp}
                    </p>
                  </div>
                </div>

                {act.details && (
                  <button
                    type="button"
                    onClick={() => toggleExpand(act.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DCE7F5] bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-[#F2F7FD]"
                  >
                    {isExpanded ? (
                      <>
                        Hide <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        Details <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {isExpanded && act.details && (
                <div className="mt-2.5 ml-6 rounded-xl border border-[#E2ECF7] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                  {act.details}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
