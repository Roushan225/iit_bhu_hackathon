import { Activity, AlertTriangle, Bot, Cog, Download, User } from 'lucide-react';
import { StatCard } from '../common/Card';

const AI_AGENT_TYPES = new Set([
  'Procurement Agent',
  'Vendor Research Agent',
  'Finance Agent',
  'Compliance Agent',
]);

export default function ActivityOverviewStats({ logs = [], onExportCsv }) {
  const totalCount = logs.length;
  const userCount = logs.filter((l) => l.actorType === 'User').length;
  const aiCount = logs.filter((l) => AI_AGENT_TYPES.has(l.actorType)).length;
  const systemCount = logs.filter((l) => l.actorType === 'System').length;
  const warningOrFailedCount = logs.filter((l) => l.status === 'Failed' || l.status === 'Warning').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1E1B4B]">
            Activity &amp; Audit Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Unified audit trail of user actions, multi-agent workflow executions, warnings, and system events (Sample
            demo data).
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4E6F1] bg-white px-4 py-2 text-xs font-semibold text-[#1E1B4B] shadow-xs transition hover:bg-[#F3F0FF] hover:text-[#5B21B6]"
        >
          <Download className="h-3.5 w-3.5" />
          Export Filtered Logs (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Total Activities"
          value={totalCount}
          subtitle="Recorded sample events"
          icon={Activity}
          accent="navy"
        />
        <StatCard
          title="User Activities"
          value={userCount}
          subtitle="Requester & manager actions"
          icon={User}
          accent="teal"
        />
        <StatCard
          title="AI Agent Activities"
          value={aiCount}
          subtitle="Across 4 autonomous agents"
          icon={Bot}
          accent="sky"
        />
        <StatCard
          title="System Activities"
          value={systemCount}
          subtitle="Scheduled scans & syncs"
          icon={Cog}
          accent="navy"
        />
        <StatCard
          title="Failed or Warning Events"
          value={warningOrFailedCount}
          subtitle="Anomalies, flags & retries"
          icon={AlertTriangle}
          accent="amber"
        />
      </div>
    </div>
  );
}
