import { useProcurement } from '../context/ProcurementContext';

export default function ActivityLogs() {
  const { activityLogs } = useProcurement();
  return <section className="space-y-5">
    <header><h1 className="text-2xl font-bold text-[#13294B]">Activity</h1><p className="mt-1 text-sm text-slate-500">Actions recorded during this browser session.</p></header>
    {activityLogs.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-sm text-slate-500">No activity has been recorded in this session.</div> : <ol className="divide-y rounded-xl border bg-white px-5">{activityLogs.map((log) => <li key={log.id} className="py-4"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm text-[#13294B]">{log.action}</strong><time className="text-xs text-slate-500">{log.timestamp}</time></div><p className="mt-1 text-xs text-slate-600">{log.details}</p><p className="mt-1 text-[11px] text-slate-400">{log.actor}{log.target ? ` · ${log.target}` : ''}</p></li>)}</ol>}
  </section>;
}
