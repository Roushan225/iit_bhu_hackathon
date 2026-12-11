import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { evaluateSavedRequest, fetchWorkflowHistory } from '../services/procurementApi';

export default function Approvals() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setWorkflows(await fetchWorkflowHistory());
    } catch (err) {
      setError(err.message || 'Could not load saved workflow approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const decide = async (workflow, decision) => {
    const requestId = workflow.response?.purchase_request_id;
    if (!requestId) return;
    setWorkingId(workflow.workflowId);
    setError('');
    try {
      const updated = await evaluateSavedRequest(requestId, decision, { workflowId: workflow.workflowId });
      if (decision === 'approved' && updated.mock_purchase_order) {
        toast.success(`Approved! Mock PO ${updated.mock_purchase_order.order_id} created.`);
      } else {
        toast.info('Recommendation rejected.');
      }
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not save the approval decision.');
      setError(err.message || 'Could not save the approval decision.');
    } finally {
      setWorkingId(null);
    }
  };

  // History arrives newest first. A later decision supersedes an earlier pending run.
  const latest = new Map();
  for (const run of workflows) {
    if (!latest.has(run.requestId)) latest.set(run.requestId, run);
  }
  const pending = Array.from(latest.values()).filter((run) => run.status === 'awaiting_human_approval');

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#13294B]">Human approvals</h1>
          <p className="mt-1 text-sm text-slate-500">Provisional recommendations saved by the procurement workflow.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" type="button">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </header>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {error ? null : loading ? <p className="text-sm text-slate-500">Loading saved approvals…</p> : pending.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-slate-500">No saved workflows are awaiting approval.</div>
      ) : pending.map((item) => {
        const response = item.response;
        return (
          <article key={item.workflowId} className="rounded-xl border bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-[#13294B]">{response.request_details?.item_description || response.purchase_request_id}</h2>
                <p className="mt-1 text-xs text-slate-500">Request {response.purchase_request_id} · Workflow {item.workflowId}</p>
                <p className="mt-3 text-sm">Recommended vendor: <strong>{response.recommended_vendor || 'No vendor selected'}</strong></p>
                <p className="mt-1 text-sm text-slate-600">{response.rationale || 'No rationale was saved.'}</p>
                <Link className="mt-2 inline-block text-sm font-semibold text-teal-700" to={'/ai-workspace?request=' + encodeURIComponent(item.requestId)}>Review agent findings →</Link>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={Boolean(workingId)}
                  onClick={() => decide(item, 'rejected')} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">
                  <XCircle className="h-4 w-4" /> Reject
                </button>
                <button type="button" disabled={Boolean(workingId) || !response.recommended_vendor}
                  onClick={() => decide(item, 'approved')} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {workingId === item.workflowId ? 'Saving…' : <><CheckCircle2 className="h-4 w-4" /> Approve mock order</>}
                </button>
              </div>
            </div>
          </article>
        );
      })}
      {!error && !loading && workflows.length > 0 && pending.length === 0 && <p className="text-xs text-slate-400">Only workflows whose saved approval status is pending appear here.</p>}
    </section>
  );
}
