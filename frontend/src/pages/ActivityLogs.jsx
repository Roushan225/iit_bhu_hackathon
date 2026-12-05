import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  Clock,
  Info,
  LayoutList,
  RotateCcw,
  Search,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import ActivityAgentMonitorSection from '../components/activity-logs/ActivityAgentMonitorSection';
import ActivityDetailModal from '../components/activity-logs/ActivityDetailModal';
import ActivityLogDirectoryTable from '../components/activity-logs/ActivityLogDirectoryTable';
import ActivityOverviewStats from '../components/activity-logs/ActivityOverviewStats';
import ActivityTimelineView from '../components/activity-logs/ActivityTimelineView';
import { Card } from '../components/common/Card';
import { SelectInput, TextInput } from '../components/common/FormControls';
import {
  ACTIVITY_MODULES,
  ACTOR_TYPES,
  buildDemoActivityLogs,
  EVENT_STATUSES,
  normalizeContextLogs,
} from '../data/activityLogData';

export default function ActivityLogs() {
  const { activityLogs: contextLogs } = useProcurement();

  const [demoLogs] = useState(() => buildDemoActivityLogs());
  const [search, setSearch] = useState('');
  const [actorTypeFilter, setActorTypeFilter] = useState('All');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [viewMode, setViewMode] = useState('both'); // 'both' | 'table' | 'timeline'
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Merge any live session events from ProcurementContext on top of sample demo events without duplicates
  const allLogs = useMemo(() => {
    const normalizedLive = normalizeContextLogs(contextLogs);
    const seenIds = new Set(demoLogs.map((l) => l.eventId));
    const uniqueLive = normalizedLive.filter((l) => !seenIds.has(l.eventId));
    return [...uniqueLive, ...demoLogs];
  }, [contextLogs, demoLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allLogs.filter((log) => {
      const matchesSearch =
        !q ||
        log.eventId.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.description.toLowerCase().includes(q) ||
        log.relatedEntityId.toLowerCase().includes(q);
      const matchesActor = actorTypeFilter === 'All' || log.actorType === actorTypeFilter;
      const matchesModule = moduleFilter === 'All' || log.module === moduleFilter;
      const matchesStatus = statusFilter === 'All' || log.status === statusFilter;

      const logDate = String(log.timestamp || '').slice(0, 10);
      const matchesFrom = !dateFrom || logDate >= dateFrom;
      const matchesTo = !dateTo || logDate <= dateTo;

      return matchesSearch && matchesActor && matchesModule && matchesStatus && matchesFrom && matchesTo;
    });

    return [...filtered].sort((a, b) =>
      sortOrder === 'newest'
        ? String(b.timestamp).localeCompare(String(a.timestamp))
        : String(a.timestamp).localeCompare(String(b.timestamp))
    );
  }, [allLogs, search, actorTypeFilter, moduleFilter, statusFilter, dateFrom, dateTo, sortOrder]);

  const selectedLog = useMemo(
    () => allLogs.find((l) => l.eventId === selectedEventId) || null,
    [allLogs, selectedEventId]
  );

  const resetFilters = () => {
    setSearch('');
    setActorTypeFilter('All');
    setModuleFilter('All');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = ['Event ID', 'Timestamp', 'Actor Name', 'Actor Type', 'Action', 'Module', 'Entity ID', 'Status', 'Description'];
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((l) =>
      [l.eventId, l.timestamp, l.actorName, l.actorType, l.action, l.module, l.relatedEntityId, l.status, l.description]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'procurepilot_activity_logs_demo.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToastMsg(`Exported ${filteredLogs.length} filtered activity logs to CSV (local demo data).`);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const hasFilters =
    search ||
    actorTypeFilter !== 'All' ||
    moduleFilter !== 'All' ||
    statusFilter !== 'All' ||
    dateFrom ||
    dateTo;

  return (
    <div className="space-y-6">
      {/* Sample Data Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] px-4 py-3 text-xs text-[#13294B]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
            <Info className="h-4 w-4" />
          </div>
          <p>
            <strong className="font-semibold">Sample Demonstration Data (Frontend Only):</strong> All system events,
            AI agent telemetry, and failure/retry traces run in local React state until real-time backend logging is
            connected.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Audit Telemetry Preview
        </span>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-2.5 text-xs font-semibold text-[#0F766E] shadow-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Overview Cards */}
      <ActivityOverviewStats logs={allLogs} onExportCsv={handleExportCsv} />

      {/* AI Agent Activity Monitoring */}
      <ActivityAgentMonitorSection
        logs={allLogs}
        activeActorFilter={actorTypeFilter}
        onSelectAgentFilter={(actor) => {
          setActorTypeFilter(actor);
          setPage(1);
        }}
        onInspectLog={(log) => setSelectedEventId(log.eventId)}
      />

      {/* Shared Search, Filter, Sort & View Controls */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'both', label: 'Table & Timeline', icon: LayoutList },
              { id: 'table', label: 'Table Only', icon: Table2 },
              { id: 'timeline', label: 'Timeline Only', icon: Clock },
            ].map((mode) => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    viewMode === mode.id
                      ? 'bg-[#13294B] text-white'
                      : 'border border-[#DCE7F5] bg-[#F8FBFF] text-slate-600 hover:bg-[#EBF4FF]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {mode.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#F2F7FD]"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-[#2563EB]" />
              Sort: {sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F5] bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-[#EBF4FF] hover:text-[#2563EB]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search event ID, actor, action, description, entity ID..."
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <SelectInput
              value={actorTypeFilter}
              onChange={(e) => {
                setActorTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Actor Types</option>
              {ACTOR_TYPES.map((actor) => (
                <option key={actor} value={actor}>
                  {actor}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="md:col-span-2">
            <SelectInput
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Modules</option>
              {ACTIVITY_MODULES.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="md:col-span-2">
            <SelectInput
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Statuses</option>
              {EVENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="grid grid-cols-2 gap-2 md:col-span-2">
            <TextInput
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              title="From Date"
              aria-label="Filter from date"
            />
            <TextInput
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              title="To Date"
              aria-label="Filter to date"
            />
          </div>
        </div>
      </Card>

      {/* Activity Table & Timeline Views */}
      {(viewMode === 'both' || viewMode === 'table') && (
        <ActivityLogDirectoryTable
          logs={filteredLogs}
          totalCount={allLogs.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          onInspectLog={(log) => setSelectedEventId(log.eventId)}
        />
      )}

      {(viewMode === 'both' || viewMode === 'timeline') && (
        <ActivityTimelineView
          logs={filteredLogs}
          onInspectLog={(log) => setSelectedEventId(log.eventId)}
        />
      )}

      {/* Activity Detail Modal */}
      <ActivityDetailModal
        log={selectedLog}
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedEventId(null)}
      />
    </div>
  );
}
