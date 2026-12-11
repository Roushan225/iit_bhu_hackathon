import { AlertTriangle, Bot, CheckCircle2, Filter, RefreshCw } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { AI_MONITORED_AGENTS } from '../../data/activityLogData';

export default function ActivityAgentMonitorSection({
  logs = [],
  activeActorFilter,
  onSelectAgentFilter,
  onInspectLog,
}) {
  return (
    <Card>
      <CardHeader
        title="AI Agent Activity Monitoring"
        subtitle="Simulated execution telemetry across ProcurePilot agents (click an agent card to filter logs)"
        action={
          activeActorFilter !== 'All' &&
          AI_MONITORED_AGENTS.some((a) => a.name === activeActorFilter) ? (
            <button
              type="button"
              onClick={() => onSelectAgentFilter?.('All')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-[#F3F0FF]"
            >
              <Filter className="h-3.5 w-3.5" />
              Show All Actors
            </button>
          ) : (
            <Badge variant="sky">Simulated Agent Telemetry</Badge>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2 xl:grid-cols-4">
        {AI_MONITORED_AGENTS.map((agent) => {
          const agentLogs = logs.filter((l) => l.actorType === agent.name);
          const successCount = agentLogs.filter((l) => l.status === 'Success').length;
          const issueCount = agentLogs.filter((l) => l.status === 'Failed' || l.status === 'Warning').length;
          const retryCount = agentLogs.filter((l) => l.action.toLowerCase().includes('retry')).length;
          const latest = [...agentLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
          const isSelected = activeActorFilter === agent.name;

          const statusBadge =
            issueCount > 0 && retryCount > 0
              ? { label: 'Recovered (Demo)', variant: 'teal' }
              : issueCount > 0
              ? { label: 'Flagged Events', variant: 'amber' }
              : { label: 'Healthy (Demo)', variant: 'teal' };

          return (
            <div
              key={agent.name}
              onClick={() => onSelectAgentFilter?.(isSelected ? 'All' : agent.name)}
              className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-[#5B21B6] bg-[#F3F0FF]/60 shadow-sm ring-1 ring-[#5B21B6]/20'
                  : 'border-[#DCE8F8] bg-[#FAF9FD] hover:border-[#BFD9FA] hover:bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#5B21B6] shadow-xs border border-[#E4E6F1]">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1E1B4B]">{agent.name}</p>
                    <p className="text-[11px] text-slate-500">{agent.role}</p>
                  </div>
                </div>
                <Badge variant={statusBadge.variant} dot>
                  {statusBadge.label}
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#E6EFFA] bg-white p-2.5 text-center text-[11px]">
                <div>
                  <span className="text-slate-400">Actions</span>
                  <p className="font-display text-sm font-bold text-[#1E1B4B] tabular-nums">{agentLogs.length}</p>
                </div>
                <div>
                  <span className="text-slate-400">Success</span>
                  <p className="inline-flex items-center gap-0.5 font-display text-sm font-bold text-[#0F766E] tabular-nums">
                    <CheckCircle2 className="h-3 w-3" />
                    {successCount}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Flags/Err</span>
                  <p
                    className={`inline-flex items-center gap-0.5 font-display text-sm font-bold tabular-nums ${
                      issueCount > 0 ? 'text-[#B45309]' : 'text-slate-500'
                    }`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    {issueCount}
                  </p>
                </div>
              </div>

              {retryCount > 0 && (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#E6F8F5] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
                  <RefreshCw className="h-3 w-3" />
                  {retryCount} automatic retry recovery completed
                </div>
              )}

              {latest && (
                <div className="mt-3 border-t border-[#E6EFFA] pt-2.5 text-[11px]">
                  <p className="font-semibold text-[#1E1B4B] truncate" title={latest.action}>
                    Latest: {latest.action}
                  </p>
                  <div className="mt-0.5 flex items-center justify-between text-slate-500">
                    <span className="font-mono">{latest.timestamp.slice(0, 16)}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectLog?.(latest);
                      }}
                      className="font-semibold text-[#5B21B6] hover:underline"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
