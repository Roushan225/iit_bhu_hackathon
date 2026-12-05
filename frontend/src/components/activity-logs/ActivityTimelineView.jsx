import { AlertTriangle, Bot, Cog, User, XCircle } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { EmptyState } from '../common/StateFeedback';
import { getStatusVariant } from '../../utils/formatters';

const TIMELINE_GROUPS = ['Today', 'Yesterday', 'Earlier This Week', 'Older Activities'];

function getTimelineVisuals(log) {
  if (log.status === 'Failed') {
    return {
      icon: XCircle,
      circleClass: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
      cardClass: 'border-[#FECDD3] bg-[#FFF8F9] hover:bg-white',
    };
  }
  if (log.status === 'Warning') {
    return {
      icon: AlertTriangle,
      circleClass: 'bg-[#FFF7E8] text-[#B45309] border-[#FDE2B8]',
      cardClass: 'border-[#FDE2B8] bg-[#FFFDF8] hover:bg-white',
    };
  }
  if (log.actorType === 'User') {
    return {
      icon: User,
      circleClass: 'bg-[#E6F8F5] text-[#0F766E] border-[#BDECE4]',
      cardClass: 'border-[#E2ECF7] bg-[#F8FBFF] hover:bg-white',
    };
  }
  if (log.actorType === 'System') {
    return {
      icon: Cog,
      circleClass: 'bg-[#EEF2F7] text-[#13294B] border-[#D5E0EE]',
      cardClass: 'border-[#E2ECF7] bg-[#F8FBFF] hover:bg-white',
    };
  }
  return {
    icon: Bot,
    circleClass: 'bg-[#EBF4FF] text-[#2563EB] border-[#CFE2FA]',
    cardClass: 'border-[#E2ECF7] bg-[#F8FBFF] hover:bg-white',
  };
}

export default function ActivityTimelineView({ logs = [], onInspectLog }) {
  const grouped = TIMELINE_GROUPS.map((group) => ({
    group,
    items: logs.filter((l) => l.dateGroup === group),
  })).filter((g) => g.items.length > 0);

  return (
    <Card>
      <CardHeader
        title="Chronological Activity Timeline"
        subtitle="Grouped chronologically with distinct indicators for User, AI Agent, System, and Warning/Error events"
        action={<Badge variant="navy">{logs.length} Events</Badge>}
      />

      {grouped.length === 0 ? (
        <EmptyState
          title="No timeline events match filters"
          description="Clear search or filter controls to inspect chronological history."
        />
      ) : (
        <div className="space-y-7 p-6">
          {grouped.map(({ group, items }) => (
            <div key={group} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#13294B] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
                  {group}
                </span>
                <span className="text-xs font-medium text-slate-400">({items.length})</span>
                <div className="h-px flex-1 bg-[#E8F0FA]" />
              </div>

              <ol className="relative ml-4 space-y-3.5 border-l-2 border-[#E2ECF7]">
                {items.map((log) => {
                  const visuals = getTimelineVisuals(log);
                  const Icon = visuals.icon;
                  return (
                    <li key={log.eventId} className="relative ml-6">
                      <span
                        className={`absolute -left-[37px] flex h-8 w-8 items-center justify-center rounded-full border shadow-xs ${visuals.circleClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <button
                        type="button"
                        onClick={() => onInspectLog?.(log)}
                        className={`block w-full rounded-2xl border p-4 text-left transition ${visuals.cardClass}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#2563EB]">{log.eventId}</span>
                            <span className="text-xs font-bold text-[#13294B]">{log.action}</span>
                            <Badge variant={getStatusVariant(log.status)} dot>
                              {log.status}
                            </Badge>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500">{log.timestamp}</span>
                        </div>

                        <p className="mt-1.5 text-xs text-slate-600">{log.description}</p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          <span>
                            Actor: <strong className="text-[#13294B]">{log.actorName}</strong> ({log.actorType})
                          </span>
                          <span>
                            Module: <strong className="text-[#13294B]">{log.module}</strong>
                          </span>
                          <span>
                            Entity: <strong className="font-mono text-[#2563EB]">{log.relatedEntityId}</strong>
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
