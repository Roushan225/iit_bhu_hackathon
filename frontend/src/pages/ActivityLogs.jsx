import { Activity, Clock } from 'lucide-react';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import PageHeader from '../components/common/PageHeader';
import { EmptyState } from '../components/common/StateFeedback';
import { useProcurement } from '../context/ProcurementContext';

export default function ActivityLogs() {
  const { activityLogs } = useProcurement();

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Session Audit"
        title="Activity Logs"
        badge={
          <Badge variant="teal" dot>
            {activityLogs.length} events
          </Badge>
        }
        subtitle="Actions recorded during this browser session across requests, vendors, inventory, and approvals."
      />

      <Card className="overflow-hidden">
        <CardHeader
          title="Event Timeline"
          subtitle="Most recent session events appear first"
          action={<Activity className="h-4 w-4 text-[#0D9488]" aria-hidden="true" />}
        />
        {activityLogs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activity recorded yet"
            description="Create a request, edit a vendor, or update stock to see real-time session events logged here."
          />
        ) : (
          <ol className="divide-y divide-[#EEF2F7] px-6">
            {activityLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-col gap-1.5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-semibold text-[#0F172A]">{log.action}</strong>
                    {log.target && <Badge variant="sky">{log.target}</Badge>}
                  </div>
                  {log.details && <p className="mt-1 text-xs text-slate-600">{log.details}</p>}
                  {log.actor && <p className="mt-1 text-[11px] font-medium text-slate-400">Actor: {log.actor}</p>}
                </div>
                <time className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {log.timestamp}
                </time>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </section>
  );
}
