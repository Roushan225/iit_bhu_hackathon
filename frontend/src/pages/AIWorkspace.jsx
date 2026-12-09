import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Boxes, CircleDollarSign, ClipboardCheck, Store } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import { evaluateSavedRequest, fetchWorkflowHistory } from '../services/procurementApi';
import './workspace.css';

const workflowLabels = {
  clarification_required: 'Request needs clarification',
  internal_inventory_available: 'Stock covers this request',
  awaiting_supplier_quotes: 'Supplier quotes needed',
  specialist_failure: 'An agent needs attention',
  specialists_complete: 'Agent checks complete',
  awaiting_human_approval: 'Ready for human review',
  approval_rejected: 'Recommendation rejected',
  mock_purchase_order_created: 'Mock purchase order created',
};

function Check({ icon: Icon, title, children }) {
  return <article className="check-card">
    <Icon size={20} aria-hidden="true" />
    <h3>{title}</h3>
    <p>{children || 'No result for this run.'}</p>
  </article>;
}

function Evaluation({ requestId, initialError }) {
  const [runs, setRuns] = useState([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWorkflowHistory(requestId)
      .then((history) => { if (active) setRuns(history); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestId, revision]);

  async function evaluate(decision) {
    setWorking(true);
    setError('');
    try {
      const result = await evaluateSavedRequest(requestId, decision);
      setRuns((previous) => [{
        workflowId: result.workflow_run_id,
        response: result,
      }, ...previous]);
      setSelected('');
    } catch (err) {
      setError(err.message);
      setRevision((value) => value + 1);
    } finally {
      setWorking(false);
    }
  }

  const latest = runs[0];
  const run = runs.find((row) => row.workflowId === selected) || latest;
  const result = run?.response;
  const finance = result?.finance;
  const compliance = result?.compliance;
  const research = result?.vendor_research;
  const canReview = result?.workflow_status === 'awaiting_human_approval' && run === latest;
  const busy = loading || working;
  return <section className="evaluation" aria-busy={busy}>
    <div className="run-controls">
      <div><h2>Evaluation</h2><p>{requestId}</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="review-secondary" disabled={busy} onClick={() => { setError(''); setRevision(revision + 1); }}>Refresh</button>
        <button className="review-primary" disabled={busy} onClick={() => evaluate(null)}>
          {working ? 'Processing…' : latest ? 'Re-evaluate request' : 'Run evaluation'}
        </button>
      </div>
    </div>
    {error && <p className="review-error" role="alert">Your request is saved. {error}</p>}
    {loading && <p role="status">Loading saved evaluations…</p>}
    {!busy && !result && !error && <p>Run the first evaluation to check current stock and supplier quotes.</p>}
    {result && <>
      {runs.length > 1 && <label className="run-picker">Evaluation history
        <select value={run.workflowId} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
          {runs.map((row, index) => <option key={row.workflowId} value={row.workflowId}>
            {index === 0 ? 'Latest · ' : ''}{row.workflowId} · {workflowLabels[row.response.workflow_status]}
          </option>)}
        </select>
      </label>}
      <div className="run-outcome" aria-live="polite">
        <h2>{workflowLabels[result.workflow_status] || result.workflow_status}</h2>
        {result.recommended_vendor && <strong>{result.recommended_vendor}</strong>}
        <p>{result.rationale}</p>
        {result.workflow_status === 'awaiting_supplier_quotes' && <Link to={'/quotations?request=' + encodeURIComponent(requestId)}>Add supplier quotations →</Link>}
        {result.workflow_status === 'internal_inventory_available' && <Link to="/inventory">View inventory →</Link>}
        {result.mock_purchase_order && <Link to="/purchase-orders">View mock order {result.mock_purchase_order.order_id} →</Link>}
        {canReview && <div className="flex flex-wrap gap-2 mt-4">
          <button disabled={busy} className="review-primary" onClick={() => evaluate('approved')}>Approve mock order</button>
          <button disabled={busy} className="review-secondary" onClick={() => evaluate('rejected')}>Reject recommendation</button>
        </div>}
      </div>
      <div className="checks-grid">
        <Check icon={Boxes} title="Inventory">{result.inventory?.message}</Check>
        <Check icon={Store} title="Vendor research">{research && (research.lowest_cost_vendor ? 'Lowest quoted cost · ' + research.lowest_cost_vendor : 'Reviewed ' + research.quotes.length + ' quotes.')}</Check>
        <Check icon={CircleDollarSign} title="Finance">{finance && (finance.budget?.status?.replaceAll('_', ' ') || 'Quote costs checked')}</Check>
        <Check icon={ClipboardCheck} title="Compliance">{compliance?.overall_status?.replaceAll('_', ' ')}</Check>
      </div>
      {research?.quotes?.length > 0 && <details className="run-detail"><summary>Supplier comparison</summary>
        {research.quotes.map((quote) => <p key={quote.vendor_name}><strong>{quote.vendor_name}</strong> · {quote.calculated_total} {quote.currency} · {quote.delivery_days == null ? 'Delivery unknown' : quote.delivery_days + ' days delivery'}{quote.findings?.length > 0 && ' · ' + quote.findings.join(' · ')}</p>)}
      </details>}
      {(finance || compliance) && <details className="run-detail"><summary>Financial checks and policy findings</summary>
        {finance?.quotes?.map((q) => <p key={q.vendor_name}><strong>{q.vendor_name}</strong> · {q.calculated_total} {q.currency} · {q.discrepancies?.join(' · ') || 'No discrepancy reported'}</p>)}
        {compliance?.findings?.map((f, i) => <p key={i}><strong>{f.status} · </strong>{f.message} {f.evidence_reference}</p>)}
      </details>}
      {[...new Set([...(result.agent_errors || []), ...(result.warnings || []), ...(finance?.warnings || []), ...(research?.warnings || []), ...(compliance?.warnings || [])])].map((message) => <p key={message} className="review-warning">{message}</p>)}
      <small>Saved evaluation · {run.workflowId}</small>
    </>}
  </section>;
}

export default function AIWorkspace() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests } = useProcurement();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const selected = params.get('request') || purchaseRequests[0]?.requestId || '';
  const [tab, setTab] = useState('evaluation');
  return <div className="review-workspace">
    <header className="review-heading"><h1>Procurement workspace</h1>
      <p>Review a saved request, compare supplier quotes and decide what happens next.</p>
    </header>
    <div className="review-tabs" aria-label="Workspace views">
      <button aria-pressed={tab === 'evaluation'} onClick={() => setTab('evaluation')}>Request evaluation</button>
      <button aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>Document chat</button>
    </div>
    {tab === 'chat' ? <RagChatPanel /> : <>
      {requestsError && <div className="review-error" role="alert">{requestsError} <button onClick={() => loadPurchaseRequests()}>Retry request list</button></div>}
      <label className="run-picker">Purchase request
        <select value={selected} onChange={(e) => setParams({ request: e.target.value })}>
          {!purchaseRequests.some((r) => r.requestId === selected) && <option value={selected}>{selected || (requestsLoading ? 'Loading requests…' : 'Choose a saved request')}</option>}
          {purchaseRequests.map((r) => <option key={r.requestId} value={r.requestId}>{r.title} · {r.requestId}</option>)}
        </select>
      </label>
      {selected ? <Evaluation key={selected} requestId={selected} initialError={state?.evaluationError} />
        : !requestsLoading && !requestsError && <div className="evaluation"><h2>No purchase requests yet</h2><Link to="/requests/new">Create your first request →</Link></div>}
    </>}
  </div>;
}
