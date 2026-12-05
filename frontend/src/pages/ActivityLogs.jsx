import { useMemo, useState } from 'react';
import { Bot, Cog, Search, User } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { TextInput } from '../components/common/FormControls';
import { EmptyState } from '../components/common/StateFeedback';
import { getStatusVariant } from '../utils/formatters';

const ACTOR_STYLE = {
  ai: {
    icon: Bot,
    badgeClass: 'bg-gradient-to-br from-[#3B82F6] to-[#2563EB] text-white',
  },
  user: {
    icon: User,
    badgeClass: 'bg-gradient-to-br from-[#0D9488] to-[#14B8A6] text-white',
  },
  system: {
    icon: Cog,
    badgeClass: 'bg-[#1E3A5F] text-white',
  },
};

export default function ActivityLogs() {
  const { activityLogs } = useProcurement();
  const [actorFilter, setActorFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filteredLogs = useMemo(() => {
    return activityLogs.filter((log) => {
      const matchesActor = actorFilter === 'all' || log.actorType === actorFilter;
      const matchesSearch =
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.actor.toLowerCase().includes(search.toLowerCase()) ||
        log.target.toLowerCase().includes(search.toLowerCase()) ||
        log.details.toLowerCase().includes(search.toLowerCase());
      return matchesActor && matchesSearch;
    });
  }, [activityLogs, actorFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Activity &amp; Audit Logs</h2>
        <p className="mt-1 text-sm text-slate-500">
          Chronological audit trail of autonomous AI agent actions, compliance flags, and manager approvals.
        </p>
      </div>

      <Card>
        <CardHeader
          title="System Event Timeline"
          subtitle={`${filteredLogs.length} recorded event(s)`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <TextInput
                  placeholder="Search events..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'ai', label: 'AI Agents' },
                  { key: 'user', label: 'Managers & Staff' },
                  { key: 'system', label: 'System' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActorFilter(tab.key)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      actorFilter === tab.key
                        ? 'bg-[#13294B] text-white'
                        : 'bg-[#F2F7FD] text-slate-600 hover:bg-[#E4EFFB]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        {filteredLogs.length === 0 ? (
          <EmptyState title="No matching log entries" description="Try clearing your search or actor filter." />
        ) : (
          <div className="p-6 sm:p-7">
            <ol className="relative ml-3.5 space-y-6 border-l-2 border-[#E2ECF7]">
              {filteredLogs.map((log) => {
                const style = ACTOR_STYLE[log.actorType] || ACTOR_STYLE.system;
                const Icon = style.icon;
                return (
                  <li key={log.id} className="ml-7">
                    <span
                      className={`absolute -left-4 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-xs ${style.badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    <div className="rounded-2xl border border-[#E5EFFA] bg-[#F8FBFF] p-4 transition hover:border-[#CFE2FA] hover:bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#13294B]">{log.actor}</span>
                          <Badge variant={getStatusVariant(log.severity)}>{log.action}</Badge>
                          <span className="font-mono text-[11px] font-semibold text-[#2563EB]">{log.target}</span>
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-400 border border-[#E8F0FA]">
                          {log.timestamp}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">{log.details}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Card>
    </div>
  );
}
