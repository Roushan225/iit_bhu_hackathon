import { Link } from 'react-router-dom';
import { formatCurrency } from '../utils/formatters';
import { RefreshCw } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';

export default function Analytics() {
  const { purchaseRequests, vendors, inventory, quotations, requestsLoading, vendorsLoading, inventoryLoading, quotationsLoading, requestsError, vendorsError, inventoryError, quotationsError } = useProcurement();
  const { workflows, loading, error, load } = useWorkflowHistory();
  const recordsLoading = requestsLoading || vendorsLoading || inventoryLoading || quotationsLoading;
  const recordsError = requestsError || vendorsError || inventoryError || quotationsError;
  const pending = purchaseRequests.filter((r) => ['Pending', 'Under Review'].includes(r.status)).length;
  const estimates = {};
  for (const request of purchaseRequests) {
    const currency = request.currency || 'USD';
    estimates[currency] = (estimates[currency] || 0) + Number(request.estimatedTotalCost);
  }
  const estimatedValue = Object.entries(estimates)
    .map(([currency, total]) => formatCurrency(total, false, currency)).join(' · ') || '—';
  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-[#13294B]">Procurement analytics</h1><p className="mt-1 text-sm text-slate-500">Summary calculated from saved database records and workflow history.</p></div><button onClick={load} type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4"/>Refresh</button></header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {recordsError && <p className="review-error" role="alert">{recordsError}</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Purchase requests", purchaseRequests.length], ["Estimated request value", estimatedValue], ["Pending requests", pending], ["Vendors / stock items / quotes", `${vendors.length} / ${inventory.length} / ${quotations.length}`]].map(([label, value]) => <article key={label} className="rounded-xl border bg-white p-5"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-[#13294B]">{recordsLoading ? '…' : recordsError ? '—' : value}</p></article>)}</div>
    <article className="rounded-xl border bg-white p-5"><h2 className="font-semibold text-[#13294B]">Saved workflow evaluations</h2>{error ? null : loading ? <p className="mt-3 text-sm text-slate-500">Loading…</p> : workflows.length === 0 ? <p className="mt-3 text-sm text-slate-500">No workflow history has been saved yet.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="py-2">Workflow</th><th className="py-2">Request</th><th className="py-2">Status</th><th className="py-2">Recommendation</th></tr></thead><tbody>{workflows.map((wf) => <tr key={wf.workflowId} className="border-t"><td className="py-2 font-mono">{wf.workflowId}</td><td className="py-2"><Link className="text-teal-700 underline" to={'/ai-workspace?request=' + encodeURIComponent(wf.requestId)}>{wf.requestId}</Link></td><td className="py-2">{wf.status?.replaceAll('_', ' ')}</td><td className="py-2">{wf.response?.recommended_vendor || 'No recommendation'}</td></tr>)}</tbody></table></div>}</article>
  </section>;
}
