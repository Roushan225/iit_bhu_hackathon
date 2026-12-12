import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Boxes, CircleDollarSign, ClipboardCheck, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useProcurement } from '../context/ProcurementContext';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import AgentPipeline from '../components/ai-workspace/AgentPipeline';
import OfferForm from '../components/vendors/OfferForm';
import SplitPlanCard from '../components/procurement/SplitPlanCard';
import VendorEvidencePanel from '../components/procurement/VendorEvidencePanel';
import {
  fetchWorkflowHistory,
  reviewSavedWorkflow,
  streamEvaluateSavedRequest,
  streamResumeWorkflow,
} from '../services/procurementApi';
import './workspace.css';

const workflowLabels = {
  clarification_required: 'Request needs clarification',
  internal_inventory_available: 'Stock covers this request',
  awaiting_supplier_quotes: 'Missing verified supplier offers',
  specialist_failure: 'An agent needs attention',
  specialists_complete: 'More verified data needed',
  awaiting_human_approval: 'Ready for human review',
  approval_rejected: 'Recommendation rejected',
  mock_purchase_order_created: 'Mock purchase order created',
};

const REQUIRED_OFFER_FIELDS = [
  'unitPrice',
  'currency',
  'quantity',
  'stock',
  'tax',
  'shipping',
  'deliveryDays',
  'paymentTerms',
  'validUntil',
  'source',
];

function nowTimeLabel() {
  return new Date().toTimeString().slice(0, 8);
}

function Check({ icon: Icon, title, children }) {
  return (
    <article className="check-card">
      <Icon size={20} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children || 'No result for this run.'}</p>
    </article>
  );
}

function StepTracker({ status }) {
  const approvalDone = status === 'mock_purchase_order_created' || status === 'approval_rejected';
  const waitingApproval = status === 'awaiting_human_approval';
  const stockDone = status === 'internal_inventory_available';
  const step2State = approvalDone || waitingApproval || stockDone ? 'done' : 'active';
  const step3State = approvalDone ? 'done' : waitingApproval ? 'active' : 'pending';

  const steps = [
    { label: '1. Submit requirements', state: 'done' },
    { label: '2. Agent discovery & checks', state: step2State },
    { label: '3. Approve or reject', state: step3State },
  ];

  return (
    <nav aria-label="Procurement workflow progress">
      <ol className="step-tracker">
        {steps.map((step) => (
          <li
            key={step.label}
            data-state={step.state}
            aria-current={step.state === 'active' ? 'step' : undefined}
          >
            <span className="step-badge" aria-hidden="true">
              {step.state === 'done' ? '✓' : step.state === 'active' ? '•' : ''}
            </span>
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function InlineIntervention({ requestId, result, vendors, busy, onResumeStream, onError }) {
  const stockFieldId = useId();
  const vendorSelectId = useId();
  const [stockQty, setStockQty] = useState('0');
  const [savingStock, setSavingStock] = useState(false);
  const [activeCandidateKey, setActiveCandidateKey] = useState('');
  const [showQuickOffer, setShowQuickOffer] = useState(false);
  const [quickVendorId, setQuickVendorId] = useState(vendors[0]?.vendorId || '');

  useEffect(() => {
    if (!quickVendorId && vendors[0]?.vendorId) {
      setQuickVendorId(vendors[0].vendorId);
    }
  }, [vendors, quickVendorId]);

  const resolvedStatuses = new Set([
    'awaiting_human_approval',
    'mock_purchase_order_created',
    'approval_rejected',
    'internal_inventory_available',
  ]);
  if (resolvedStatuses.has(result.workflow_status)) return null;

  const missingReqs = result.missing_requirements || [];
  const needsInventory =
    missingReqs.includes('inventory_confirmation') ||
    result.inventory?.status === 'unavailable' ||
    result.inventory?.status === 'item_mismatch';
  const pendingCandidates = result.pending_candidates || [];
  const needsQuotes =
    missingReqs.includes('supplier_quotes') ||
    result.workflow_status === 'awaiting_supplier_quotes' ||
    result.workflow_status === 'specialists_complete' ||
    pendingCandidates.length > 0;

  if (!needsInventory && !needsQuotes) return null;

  async function handleConfirmStock(event) {
    event.preventDefault();
    setSavingStock(true);
    onError('');
    try {
      await onResumeStream({
        workflow_id: result.workflow_run_id,
        available_stock: Number(stockQty),
      });
      toast.success('Warehouse stock confirmed — evaluation resumed.');
    } catch (err) {
      toast.error(err.message);
      onError(err.message);
    } finally {
      setSavingStock(false);
    }
  }

  async function handleCandidateSubmit(candidateKey, terms, reusable) {
    onError('');
    await onResumeStream({
      workflow_id: result.workflow_run_id,
      candidate_key: candidateKey,
      terms,
      confirmed: true,
      reusable,
    });
    setActiveCandidateKey('');
    toast.success('Supplier offer confirmed — evaluation resumed.');
  }

  async function handleQuickOfferSubmit(terms, reusable) {
    if (!quickVendorId) {
      throw new Error('Select a registered vendor first.');
    }
    onError('');
    await onResumeStream({
      workflow_id: result.workflow_run_id,
      vendor_id: quickVendorId,
      terms,
      confirmed: true,
      reusable,
    });
    setShowQuickOffer(false);
    toast.success('Supplier offer saved — evaluation resumed.');
  }

  const defaultOfferInitial = {
    quantity: result.request_details?.quantity ?? '',
    stock: result.request_details?.quantity ?? '',
    currency: result.request_details?.currency || 'INR',
    specifications: result.request_details?.item_description || '',
    tax: 0,
    shipping: 0,
  };

  return (
    <section className="inline-intervention" aria-labelledby="inline-intervention-heading">
      <div>
        <h3 id="inline-intervention-heading">Provide missing information inline</h3>
        <p className="mt-1 text-sm text-slate-600">
          Confirm missing stock or supplier offer details right here — evaluation resumes automatically when you save.
        </p>
      </div>

      {needsInventory && (
        <form className="inline-card" onSubmit={handleConfirmStock}>
          <div>
            <strong>1. Confirm warehouse stock for {result.request_details?.item_description || 'this item'}</strong>
            <p className="mt-1 text-xs text-slate-600">
              No verified warehouse stock record was found. Confirm the on-hand units (leave 0 to proceed with external supplier sourcing).
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="run-picker" htmlFor={stockFieldId}>
              On-hand available units
              <input
                id={stockFieldId}
                type="number"
                min="0"
                step="1"
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
              />
            </label>
            <button type="submit" className="review-primary" disabled={busy || savingStock}>
              {savingStock ? 'Confirming & resuming…' : 'Confirm stock & auto-resume'}
            </button>
          </div>
        </form>
      )}

      {pendingCandidates.length > 0 && (
        <div className="inline-card">
          <div>
            <strong>Discovered supplier offers needing confirmation ({pendingCandidates.length})</strong>
            <p className="mt-1 text-xs text-slate-600">
              Agents found these matching vendors/catalogue offers. Complete any missing fields to include them automatically.
            </p>
          </div>
          <div className="candidate-list">
            {pendingCandidates.map((candidate) => {
              const isOpen = activeCandidateKey === candidate.key;
              return (
                <div key={candidate.key} className="candidate-row">
                  <div className="flex-1 min-w-[200px]">
                    <div className="font-semibold text-[#13334c]">{candidate.vendor_name}</div>
                    <p className="text-xs text-slate-600">{candidate.reason}</p>
                    {candidate.missing?.length > 0 && (
                      <div className="missing-badges" aria-label="Missing fields">
                        {candidate.missing.map((field) => (
                          <span key={field} className="missing-badge">
                            Missing: {field}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className={isOpen ? 'review-secondary' : 'review-primary'}
                    disabled={busy}
                    aria-expanded={isOpen}
                    onClick={() => setActiveCandidateKey(isOpen ? '' : candidate.key)}
                  >
                    {isOpen ? 'Close form' : 'Complete & confirm offer'}
                  </button>
                  {isOpen && (
                    <div className="w-full basis-full">
                      <OfferForm
                        initial={{ ...defaultOfferInitial, ...candidate.terms }}
                        missing={candidate.missing?.length ? candidate.missing : REQUIRED_OFFER_FIELDS}
                        allowReuse
                        onSave={(terms, reusable) => handleCandidateSubmit(candidate.key, terms, reusable)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {needsQuotes && (
        <div className="inline-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>Add a supplier offer directly</strong>
              <p className="mt-1 text-xs text-slate-600">
                Compliance requires at least 2 valid quotes. Add one from a registered supplier here, or{' '}
                <Link to="/vendors">import suppliers via CSV</Link>.
              </p>
            </div>
            <button
              type="button"
              className="review-secondary"
              aria-expanded={showQuickOffer}
              disabled={busy}
              onClick={() => setShowQuickOffer((open) => !open)}
            >
              {showQuickOffer ? 'Hide offer form' : 'Add supplier offer inline'}
            </button>
          </div>
          {showQuickOffer && (
            <div className="space-y-3">
              {vendors.length === 0 ? (
                <p className="text-sm text-amber-800">
                  No suppliers registered yet. <Link to="/vendors">Register or CSV-import suppliers →</Link>
                </p>
              ) : (
                <>
                  <label className="run-picker" htmlFor={vendorSelectId}>
                    Select supplier
                    <select
                      id={vendorSelectId}
                      value={quickVendorId}
                      onChange={(e) => setQuickVendorId(e.target.value)}
                    >
                      {vendors.map((v) => (
                        <option key={v.vendorId} value={v.vendorId}>
                          {v.companyName} ({v.status})
                        </option>
                      ))}
                    </select>
                  </label>
                  <OfferForm
                    initial={defaultOfferInitial}
                    missing={REQUIRED_OFFER_FIELDS}
                    allowReuse
                    onSave={handleQuickOfferSubmit}
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Evaluation({ requestId, initialError, vendors, autoRun, onAutoConsumed }) {
  const { reviewer, openAuthModal, signOut } = useAuth();
  const [runs, setRuns] = useState([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [revision, setRevision] = useState(0);
  const [logs, setLogs] = useState([]);
  const [liveState, setLiveState] = useState({ running: false, nodes: {} });
  const autoTriggeredRef = useRef(false);

  const handleStreamEvent = useCallback((event) => {
    const status =
      event.status === 'error'
        ? 'error'
        : event.status === 'attention'
        ? 'attention'
        : event.status === 'running'
        ? 'running'
        : 'done';
    setLogs((prev) => [...prev, { time: nowTimeLabel(), status, message: event.message }]);
    setLiveState((prev) => {
      const nodes = { ...prev.nodes };
      if (event.type === 'stage' && event.node) {
        if (event.node === 'specialists' && event.status === 'running') {
          nodes['Finance Agent'] = 'running';
          nodes['Compliance Agent'] = 'running';
          nodes['Vendor Research Agent'] = 'running';
        } else {
          nodes[event.node] = status;
        }
      } else if (event.type === 'agent' && event.agent) {
        nodes[event.agent] = status;
      }
      return { running: true, nodes };
    });
  }, []);

  const notifyOutcome = useCallback((result, decision) => {
    if (decision === 'approved' && result.mock_purchase_order) {
      toast.success(`Approved! Mock PO ${result.mock_purchase_order.order_id} created.`);
    } else if (decision === 'rejected') {
      toast.info('Recommendation rejected. No purchase order created.');
    } else if (result.workflow_status === 'awaiting_human_approval') {
      toast.success(`Ready for HITL review: ${result.recommended_vendor}`);
    } else if (result.workflow_status === 'internal_inventory_available') {
      toast.success('Warehouse stock covers this request!');
    } else if (result.workflow_status === 'awaiting_supplier_quotes') {
      toast.info('More supplier information needed — fill inline below.');
    }
  }, []);

  const runStreamedEvaluation = useCallback(
    async (decision, { force = false, workflowId = null } = {}) => {
      setWorking(true);
      setError('');
      setLogs([{ time: nowTimeLabel(), status: 'running', message: 'Starting procurement coordinator stream…' }]);
      setLiveState({ running: true, nodes: { intake: 'running' } });
      try {
        const result = await streamEvaluateSavedRequest(
          requestId,
          decision,
          { force, workflowId },
          handleStreamEvent
        );
        setLogs((prev) => [
          ...prev,
          {
            time: nowTimeLabel(),
            status: 'done',
            message: `Completed: ${workflowLabels[result.workflow_status] || result.workflow_status}`,
          },
        ]);
        setRuns((previous) => {
          if (previous.some((row) => row.workflowId === result.workflow_run_id)) {
            return previous;
          }
          return [{ workflowId: result.workflow_run_id, response: result }, ...previous];
        });
        setSelected('');
        notifyOutcome(result, decision);
      } catch (err) {
        setError(err.message);
        toast.error(err.message);
        setLogs((prev) => [...prev, { time: nowTimeLabel(), status: 'error', message: err.message }]);
        setRevision((value) => value + 1);
      } finally {
        setWorking(false);
        setLiveState({ running: false, nodes: {} });
      }
    },
    [requestId, handleStreamEvent, notifyOutcome]
  );

  const runAuthenticatedReview = useCallback(
    async (decision, { workflowId }) => {
      const executeReview = async () => {
        setWorking(true);
        setError('');
        setLogs((prev) => [
          ...prev,
          {
            time: nowTimeLabel(),
            status: 'running',
            message: `Recording authenticated ${decision} decision…`,
          },
        ]);
        try {
          const updatedResult = await reviewSavedWorkflow(requestId, { decision, workflowId });
          setLogs((prev) => [
            ...prev,
            {
              time: nowTimeLabel(),
              status: 'done',
              message: `Completed: ${workflowLabels[updatedResult.workflow_status] || updatedResult.workflow_status}`,
            },
          ]);
          setRuns((previous) => [
            { workflowId: updatedResult.workflow_run_id, response: updatedResult },
            ...previous,
          ]);
          setSelected('');
          notifyOutcome(updatedResult, decision);
        } catch (err) {
          if (err.status === 401) {
            await signOut(true);
            openAuthModal(() => executeReview());
            return;
          }
          if (err.status === 409) {
            toast.warning(`${err.message} Re-evaluating with latest supplier offers…`);
            setWorking(false);
            await runStreamedEvaluation(null, { force: true });
            return;
          }
          setError(err.message);
          toast.error(err.message);
          setLogs((prev) => [...prev, { time: nowTimeLabel(), status: 'error', message: err.message }]);
        } finally {
          setWorking(false);
        }
      };

      if (!reviewer) {
        openAuthModal(() => executeReview());
        return;
      }

      await executeReview();
    },
    [requestId, reviewer, openAuthModal, signOut, notifyOutcome, runStreamedEvaluation]
  );

  const runStreamedResume = useCallback(
    async (payload) => {
      setWorking(true);
      setError('');
      setLogs([{ time: nowTimeLabel(), status: 'running', message: 'Saving inline confirmation & resuming…' }]);
      setLiveState({ running: true, nodes: { intake: 'running' } });
      try {
        const updatedResult = await streamResumeWorkflow(requestId, payload, handleStreamEvent);
        setLogs((prev) => [
          ...prev,
          {
            time: nowTimeLabel(),
            status: 'done',
            message: `Resumed: ${workflowLabels[updatedResult.workflow_status] || updatedResult.workflow_status}`,
          },
        ]);
        setRuns((previous) => [
          { workflowId: updatedResult.workflow_run_id, response: updatedResult },
          ...previous,
        ]);
        setSelected('');
        notifyOutcome(updatedResult, null);
        return updatedResult;
      } finally {
        setWorking(false);
        setLiveState({ running: false, nodes: {} });
      }
    },
    [requestId, handleStreamEvent, notifyOutcome]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWorkflowHistory(requestId)
      .then((history) => {
        if (!active) return;
        setRuns(history);
        if (autoRun && !autoTriggeredRef.current && history.length === 0) {
          autoTriggeredRef.current = true;
          onAutoConsumed?.();
          runStreamedEvaluation(null);
        } else if (autoRun && history.length > 0) {
          onAutoConsumed?.();
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId, revision, autoRun, onAutoConsumed, runStreamedEvaluation]);

  const latest = runs[0];
  const run = runs.find((row) => row.workflowId === selected) || latest;
  const result = run?.response;
  const finance = result?.finance;
  const compliance = result?.compliance;
  const research = result?.vendor_research;
  const isLatest = run === latest;
  const canReview = result?.workflow_status === 'awaiting_human_approval' && isLatest;
  const busy = loading || working;

  return (
    <section className="evaluation" aria-busy={busy}>
      <div className="run-controls">
        <div>
          <h2>Evaluation</h2>
          <p>{requestId}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="review-secondary"
            disabled={busy}
            onClick={() => {
              setError('');
              setRevision((value) => value + 1);
            }}
          >
            Refresh
          </button>
          <button
            type="button"
            className="review-primary"
            disabled={busy}
            onClick={() => runStreamedEvaluation(null, { force: Boolean(latest) })}
          >
            {working ? 'Streaming agents…' : latest ? 'Re-evaluate request' : 'Run evaluation'}
          </button>
        </div>
      </div>

      {error && (
        <p className="review-error" role="alert">
          Your request is saved. {error}
        </p>
      )}
      {loading && <p role="status">Loading saved evaluations…</p>}

      {(result || working) && (
        <AgentPipeline result={result} liveState={liveState} logs={logs} />
      )}

      {!busy && !result && !error && (
        <p>Run the first evaluation to check current stock and auto-discover supplier offers.</p>
      )}

      {result && (
        <>
          <StepTracker status={result.workflow_status} />

          {runs.length > 1 && (
            <label className="run-picker">
              Evaluation history
              <select value={run.workflowId} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
                {runs.map((row, index) => (
                  <option key={row.workflowId} value={row.workflowId}>
                    {index === 0 ? 'Latest · ' : ''}
                    {row.workflowId} · {workflowLabels[row.response.workflow_status]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="run-outcome" aria-live="polite">
            <h2>{workflowLabels[result.workflow_status] || result.workflow_status}</h2>
            {result.recommended_vendor && <strong>{result.recommended_vendor}</strong>}
            <p>{result.rationale}</p>
            {result.workflow_status === 'internal_inventory_available' && (
              <Link to="/inventory">View inventory →</Link>
            )}
            {result.mock_purchase_order && (
              <Link to="/purchase-orders">View mock order {result.mock_purchase_order.order_id} →</Link>
            )}
            {canReview && (
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  type="button"
                  disabled={busy}
                  className="review-primary"
                  onClick={() =>
                    runAuthenticatedReview('approved', { workflowId: result.workflow_run_id })
                  }
                >
                  {reviewer ? 'Approve mock order' : 'Sign in & approve order'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="review-secondary"
                  onClick={() =>
                    runAuthenticatedReview('rejected', { workflowId: result.workflow_run_id })
                  }
                >
                  Reject recommendation
                </button>
              </div>
            )}
          </div>

          {isLatest && (
            <InlineIntervention
              requestId={requestId}
              result={result}
              vendors={vendors}
              busy={busy}
              onResumeStream={runStreamedResume}
              onError={setError}
            />
          )}

          <div className="checks-grid">
            <Check icon={Boxes} title="Inventory">
              {result.inventory?.message}
            </Check>
            <Check icon={Store} title="Vendor research">
              {research &&
                (research.lowest_cost_vendor
                  ? 'Lowest quoted cost · ' + research.lowest_cost_vendor
                  : 'Reviewed ' + research.quotes.length + ' quotes.')}
            </Check>
            <Check icon={CircleDollarSign} title="Finance">
              {finance && (finance.budget?.status?.replaceAll('_', ' ') || 'Quote costs checked')}
            </Check>
            <Check icon={ClipboardCheck} title="Compliance">
              {compliance?.overall_status?.replaceAll('_', ' ')}
            </Check>
          </div>

          {result.split_plan && (
            <div className="mt-4">
              <SplitPlanCard splitPlan={result.split_plan} />
            </div>
          )}

          {(compliance?.vendor_decisions?.length > 0 || result.excluded_vendors?.length > 0) && (
            <div className="mt-4">
              <VendorEvidencePanel
                vendorDecisions={compliance?.vendor_decisions || []}
                excludedVendors={result.excluded_vendors || []}
                findings={compliance?.findings || []}
              />
            </div>
          )}

          {research?.quotes?.length > 0 && (
            <details className="run-detail">
              <summary>Supplier comparison ({research.quotes.length} shortlisted offers)</summary>
              {research.quotes.map((quote) => (
                <p key={quote.vendor_name}>
                  <strong>{quote.vendor_name}</strong> · {quote.calculated_total} {quote.currency} ·{' '}
                  {quote.delivery_days == null ? 'Delivery unknown' : quote.delivery_days + ' days delivery'}
                  {quote.reliability_percent != null && ` · ${quote.reliability_percent}% reliability`}
                  {quote.findings?.length > 0 && ' · ' + quote.findings.join(' · ')}
                </p>
              ))}
            </details>
          )}

          {(finance || compliance) && (
            <details className="run-detail">
              <summary>Financial checks and policy findings</summary>
              {finance?.quotes?.map((q) => (
                <p key={q.vendor_name}>
                  <strong>{q.vendor_name}</strong> · {q.calculated_total} {q.currency} ·{' '}
                  {q.discrepancies?.join(' · ') || 'No discrepancy reported'}
                </p>
              ))}
              {compliance?.findings?.map((f, i) => (
                <p key={i}>
                  <strong>{f.status} · </strong>
                  {f.message} {f.evidence_reference}
                </p>
              ))}
            </details>
          )}

          {[
            ...new Set([
              ...(result.agent_errors || []),
              ...(result.warnings || []),
              ...(finance?.warnings || []),
              ...(research?.warnings || []),
              ...(compliance?.warnings || []),
            ]),
          ].map((message) => (
            <p key={message} className="review-warning">
              {message}
            </p>
          ))}
          <small>Saved evaluation · {run.workflowId}</small>
        </>
      )}
    </section>
  );
}

export default function AIWorkspace() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests, vendors } = useProcurement();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const selected = params.get('request') || purchaseRequests[0]?.requestId || '';
  const autoRun = params.get('auto') === '1';
  const [tab, setTab] = useState('evaluation');

  const clearAutoParam = useCallback(() => {
    if (params.get('auto')) {
      setParams({ request: selected }, { replace: true });
    }
  }, [params, selected, setParams]);

  return (
    <div className="review-workspace">
      <header className="review-heading">
        <h1>Procurement workspace</h1>
        <p>
          Submit a request, watch multi-agent discovery &amp; checks live, confirm any missing info inline, and approve or reject.
        </p>
      </header>
      <div className="review-tabs" aria-label="Workspace views">
        <button type="button" aria-pressed={tab === 'evaluation'} onClick={() => setTab('evaluation')}>
          Request evaluation
        </button>
        <button type="button" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>
          Document chat
        </button>
      </div>
      {tab === 'chat' ? (
        <RagChatPanel />
      ) : (
        <>
          {requestsError && (
            <div className="review-error" role="alert">
              {requestsError}{' '}
              <button type="button" onClick={() => loadPurchaseRequests()}>
                Retry request list
              </button>
            </div>
          )}
          <label className="run-picker">
            Purchase request
            <select value={selected} onChange={(e) => setParams({ request: e.target.value })}>
              {!purchaseRequests.some((r) => r.requestId === selected) && (
                <option value={selected}>
                  {selected || (requestsLoading ? 'Loading requests…' : 'Choose a saved request')}
                </option>
              )}
              {purchaseRequests.map((r) => (
                <option key={r.requestId} value={r.requestId}>
                  {r.title} · {r.requestId}
                </option>
              ))}
            </select>
          </label>
          {selected ? (
            <Evaluation
              key={selected}
              requestId={selected}
              initialError={state?.evaluationError}
              vendors={vendors}
              autoRun={autoRun}
              onAutoConsumed={clearAutoParam}
            />
          ) : (
            !requestsLoading &&
            !requestsError && (
              <div className="evaluation">
                <h2>No purchase requests yet</h2>
                <Link to="/requests/new">Create your first request →</Link>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
