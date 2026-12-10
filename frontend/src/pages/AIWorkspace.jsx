import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Cpu,
  LifeBuoy,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import AgentDetailsPanel from '../components/ai-workspace/AgentDetailsPanel';
import WorkflowTimeline from '../components/ai-workspace/WorkflowTimeline';
import RecommendationPanel from '../components/ai-workspace/RecommendationPanel';
import OfferForm from '../components/vendors/OfferForm';
import Badge from '../components/common/Badge';
import { ErrorBanner } from '../components/common/StateFeedback';
import { evaluateSavedRequest, fetchWorkflowHistory, resumeWorkflow } from '../services/procurementApi';
import './workspace.css';

const WorkflowGraph = lazy(() => import('../components/ai-workspace/WorkflowGraph'));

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

function GraphFallback() {
  return (
    <div className="flex h-[430px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#07090D] text-xs text-slate-400">
      Loading orchestration topology…
    </div>
  );
}

function RecoveryVisualization({ result }) {
  const missingReqs = result?.missing_requirements || [];
  const pendingCandidates = result?.pending_candidates || [];
  const hasRecovery =
    missingReqs.length > 0 ||
    pendingCandidates.length > 0 ||
    result?.workflow_status === 'awaiting_supplier_quotes' ||
    result?.workflow_status === 'clarification_required';

  if (!result || !hasRecovery) return null;

  return (
    <div className="rounded-2xl border border-[#A78BFA]/35 bg-[#A78BFA]/[0.06] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-4 w-4 text-[#A78BFA]" />
          <span className="micro-label text-[#A78BFA]">RECOVERY PIPELINE PAUSED</span>
        </div>
        <Badge variant="amber" dot>
          Auto-Resume Armed
        </Badge>
      </div>
      <p className="text-xs text-slate-300">
        Orchestration paused before financial &amp; compliance sign-off because verified inputs are missing. Completing
        the inline confirmation below automatically resumes the LangGraph run.
      </p>
      <div className="flex flex-wrap gap-2 pt-0.5">
        {missingReqs.map((req) => (
          <span
            key={req}
            className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300"
          >
            Blocker: {req.replaceAll('_', ' ')}
          </span>
        ))}
        {pendingCandidates.length > 0 && (
          <span className="rounded-full border border-[#A78BFA]/35 bg-[#A78BFA]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#A78BFA]">
            {pendingCandidates.length} candidate offer(s) awaiting confirmation
          </span>
        )}
      </div>
    </div>
  );
}

function InlineIntervention({ requestId, result, vendors, busy, onResumed, onError }) {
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
      const updated = await resumeWorkflow(requestId, {
        workflow_id: result.workflow_run_id,
        available_stock: Number(stockQty),
      });
      toast.success('Warehouse stock confirmed — workflow resumed.');
      onResumed(updated);
    } catch (err) {
      onError(err.message || 'Could not confirm stock.');
    } finally {
      setSavingStock(false);
    }
  }

  async function handleCandidateSubmit(candidateKey, terms, reusable) {
    onError('');
    const updated = await resumeWorkflow(requestId, {
      workflow_id: result.workflow_run_id,
      candidate_key: candidateKey,
      terms,
      confirmed: true,
      reusable,
    });
    setActiveCandidateKey('');
    toast.success('Supplier offer confirmed — evaluation resumed.');
    onResumed(updated);
  }

  async function handleQuickOfferSubmit(terms, reusable) {
    if (!quickVendorId) {
      throw new Error('Select a registered vendor first.');
    }
    onError('');
    const updated = await resumeWorkflow(requestId, {
      workflow_id: result.workflow_run_id,
      vendor_id: quickVendorId,
      terms,
      confirmed: true,
      reusable,
    });
    setShowQuickOffer(false);
    toast.success('Supplier offer saved — evaluation resumed.');
    onResumed(updated);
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
        <p className="micro-label mb-1 text-[#A78BFA]">INLINE RECOVERY HANDLER</p>
        <h3 id="inline-intervention-heading">Provide missing information inline</h3>
        <p className="mt-1 text-xs text-slate-400">
          Confirm missing stock or supplier offer details right here — evaluation resumes automatically when you save.
        </p>
      </div>

      {needsInventory && (
        <form className="inline-card" onSubmit={handleConfirmStock}>
          <div>
            <strong className="text-sm text-white">
              1. Confirm warehouse stock for {result.request_details?.item_description || 'this item'}
            </strong>
            <p className="mt-1 text-xs text-slate-400">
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
            <button type="submit" aria-busy={savingStock} className="review-primary" disabled={busy || savingStock}>
              {savingStock ? 'Confirming & resuming…' : 'Confirm stock & auto-resume'}
            </button>
          </div>
        </form>
      )}

      {pendingCandidates.length > 0 && (
        <div className="inline-card">
          <div>
            <strong className="text-sm text-white">
              Discovered supplier offers needing confirmation ({pendingCandidates.length})
            </strong>
            <p className="mt-1 text-xs text-slate-400">
              Agents found these matching vendors/catalogue offers. Complete any missing fields to include them automatically.
            </p>
          </div>
          <div className="candidate-list">
            {pendingCandidates.map((candidate) => {
              const isOpen = activeCandidateKey === candidate.key;
              return (
                <div key={candidate.key} className="candidate-row">
                  <div className="min-w-[200px] flex-1">
                    <div className="font-semibold text-white">{candidate.vendor_name}</div>
                    <p className="text-xs text-slate-400">{candidate.reason}</p>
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
              <strong className="text-sm text-white">Add a supplier offer directly</strong>
              <p className="mt-1 text-xs text-slate-400">
                Compliance requires at least 2 valid quotes. Add one from a registered supplier here, or{' '}
                <Link to="/data-imports">import suppliers via CSV</Link>.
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
                <p className="text-sm text-amber-300">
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

function Evaluation({ requestId, initialError, vendors, onWorkflowMutated, selectedAgentId, onSelectAgent }) {
  const { appendLog } = useProcurement();
  const [runs, setRuns] = useState([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(
    initialError ? `Saved request; evaluation requires retry: ${initialError}` : ''
  );
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWorkflowHistory(requestId)
      .then((history) => {
        if (active) setRuns(Array.isArray(history) ? history : []);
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
  }, [requestId, revision]);

  async function evaluate(decision, { force = false, workflowId = null } = {}) {
    setWorking(true);
    setError('');
    try {
      const result = await evaluateSavedRequest(requestId, decision, { force, workflowId });
      setRuns((previous) => {
        if (previous.some((row) => row.workflowId === result.workflow_run_id)) {
          return previous;
        }
        return [
          {
            workflowId: result.workflow_run_id,
            response: result,
          },
          ...previous,
        ];
      });
      setSelected('');
      if (decision === 'approved') {
        toast.success(`Approved Mock PO for ${requestId}.`);
        appendLog({
          actor: 'Jordan Miller',
          actorType: 'user',
          action: `Approved Mock PO for ${requestId}`,
          target: result.workflow_run_id,
          details: `Approved ${result.recommended_vendor || 'recommended vendor'} in AI Workspace.`,
          severity: 'success',
        });
      } else if (decision === 'rejected') {
        toast.info(`Recommendation rejected for ${requestId}.`);
        appendLog({
          actor: 'Jordan Miller',
          actorType: 'user',
          action: `Rejected Recommendation for ${requestId}`,
          target: result.workflow_run_id,
          details: `Rejected recommendation for ${requestId}.`,
          severity: 'warning',
        });
      } else {
        toast.success(`Multi-agent evaluation completed for ${requestId}.`);
      }
      if (onWorkflowMutated) await onWorkflowMutated();
    } catch (err) {
      setError(err.message || 'Evaluation failed.');
      setRevision((value) => value + 1);
    } finally {
      setWorking(false);
    }
  }

  async function handleAutoResumed(updatedResult) {
    setRuns((previous) => [
      {
        workflowId: updatedResult.workflow_run_id,
        response: updatedResult,
      },
      ...previous,
    ]);
    setSelected('');
    if (onWorkflowMutated) await onWorkflowMutated();
  }

  const latest = runs[0];
  const run = runs.find((row) => row.workflowId === selected) || latest;
  const result = run?.response || null;
  const isLatest = run === latest;
  const canReview = result?.workflow_status === 'awaiting_human_approval' && isLatest;
  const busy = loading || working;

  return (
    <div className="space-y-5">
      {/* Interactive React Flow Topology + Selected Agent Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <Suspense fallback={<GraphFallback />}>
          <WorkflowGraph
            result={result}
            working={working}
            selectedAgentId={selectedAgentId}
            onSelectAgent={onSelectAgent}
          />
        </Suspense>
        <AgentDetailsPanel agentId={selectedAgentId} result={result} working={working} />
      </div>

      {/* Main Evaluation Pane + Telemetry Rail */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="evaluation" aria-busy={busy}>
          <div className="run-controls">
            <div>
              <p className="micro-label mb-1 text-[#2DD4BF]">ACTIVE EVALUATION TARGET</p>
              <h2>{result?.request_details?.item_description || requestId}</h2>
              <p className="font-mono">{requestId}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="review-secondary inline-flex items-center gap-1.5"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setRevision((value) => value + 1);
                }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                aria-busy={working}
                className="review-primary inline-flex items-center gap-1.5"
                disabled={busy}
                onClick={() => evaluate(null, { force: Boolean(latest) })}
              >
                <Zap className="h-3.5 w-3.5" />
                {working ? 'Running Agents…' : latest ? 'Re-evaluate Request' : 'Run Evaluation'}
              </button>
            </div>
          </div>

          {error && (
            <ErrorBanner
              title="Evaluation notice"
              message={error}
              onRetry={() => {
                setError('');
                setRevision((value) => value + 1);
              }}
            />
          )}

          {loading && (
            <p className="text-xs text-slate-400" role="status">
              Loading saved evaluations…
            </p>
          )}

          {!busy && !result && !error && (
            <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#06070A] p-8 text-center">
              <Cpu className="mx-auto mb-2.5 h-6 w-6 text-[#2DD4BF]" />
              <p className="text-sm font-semibold text-white">Ready to launch multi-agent evaluation</p>
              <p className="mt-1 text-xs text-slate-400">
                Click &ldquo;Run Evaluation&rdquo; to check warehouse stock, discover supplier offers, and audit compliance.
              </p>
            </div>
          )}

          {result && (
            <>
              <RecoveryVisualization result={result} />

              {isLatest && (
                <InlineIntervention
                  requestId={requestId}
                  result={result}
                  vendors={vendors}
                  busy={busy}
                  onResumed={handleAutoResumed}
                  onError={setError}
                />
              )}

              <RecommendationPanel
                result={result}
                canReview={canReview}
                busy={busy}
                onApprove={() => evaluate('approved', { workflowId: result.workflow_run_id })}
                onReject={() => evaluate('rejected', { workflowId: result.workflow_run_id })}
              />

              <WorkflowTimeline result={result} runId={run?.workflowId} />
            </>
          )}
        </section>

        {/* Right Rail: Run Telemetry & Request Context */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-4">
            <div>
              <p className="micro-label text-[#A78BFA]">RUN TELEMETRY</p>
              <h3 className="mt-1 text-sm font-bold text-white">Workflow Execution</h3>
            </div>

            {runs.length > 0 ? (
              <>
                <label className="run-picker">
                  Evaluation History ({runs.length})
                  <select value={run?.workflowId || ''} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
                    {runs.map((row, index) => (
                      <option key={row.workflowId} value={row.workflowId}>
                        {index === 0 ? 'Latest · ' : ''}
                        {row.workflowId} · {workflowLabels[row.response.workflow_status]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#06070A] p-3.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Run ID</span>
                    <span className="font-mono text-[#2DD4BF]">{run?.workflowId}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Qty Requested</span>
                    <span className="font-mono text-white">{result?.request_details?.quantity ?? '—'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Budget Cap</span>
                    <span className="font-mono text-white">
                      {result?.request_details?.budget_amount
                        ? `${result.request_details.budget_amount} ${result.request_details.currency || ''}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Deadline</span>
                    <span className="font-mono text-slate-300">{result?.request_details?.deadline || '—'}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">No saved runs yet for {requestId}.</p>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-2.5">
            <p className="micro-label text-[#2DD4BF]">GUARDRAILS</p>
            <p className="text-xs leading-relaxed text-slate-400">
              Cheapest bid is never auto-awarded if compliance flags, missing tax/shipping terms, or budget overruns exist.
              All POs require explicit human sign-off.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function AIWorkspace() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests, vendors, loadWorkflows } =
    useProcurement();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const selected = params.get('request') || purchaseRequests[0]?.requestId || '';
  const [tab, setTab] = useState('evaluation');
  const [selectedAgentId, setSelectedAgentId] = useState('orchestrator');

  return (
    <div className="review-workspace">
      <header className="review-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
              <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
              AUTONOMOUS PROCUREMENT ENGINE
            </p>
            <h1>AI Procurement Command Center</h1>
            <p>
              Inspect the multi-agent orchestration topology, resolve inline stock or quote blockers, and query policy documents via RAG.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="review-tabs" aria-label="Workspace views">
              <button type="button" aria-pressed={tab === 'evaluation'} onClick={() => setTab('evaluation')}>
                Pipeline Evaluation
              </button>
              <button type="button" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>
                Policy RAG Chat
              </button>
            </div>
          </div>
        </div>

        {tab === 'evaluation' && (
          <div className="mt-4 border-t border-white/[0.08] pt-4 flex flex-wrap items-end justify-between gap-4">
            <label className="run-picker max-w-xl flex-1">
              Target Purchase Request
              <select
                value={selected}
                onChange={(e) => setParams({ request: e.target.value })}
                disabled={Boolean(requestsError) && purchaseRequests.length === 0}
              >
                {!purchaseRequests.some((r) => r.requestId === selected) && (
                  <option value={selected}>
                    {selected ||
                      (requestsError
                        ? 'Requests unavailable (check backend)'
                        : requestsLoading
                        ? 'Loading requests…'
                        : 'Choose a saved request')}
                  </option>
                )}
                {purchaseRequests.map((r) => (
                  <option key={r.requestId} value={r.requestId}>
                    {r.title} · {r.requestId}
                  </option>
                ))}
              </select>
            </label>
            <Link
              to="/requests/new"
              className="rounded-xl border border-[#2DD4BF]/35 bg-[#2DD4BF]/10 px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] transition hover:bg-[#2DD4BF]/20"
            >
              + New Purchase Request
            </Link>
          </div>
        )}
      </header>

      <div className={tab === 'chat' ? 'block' : 'hidden'}>
        <RagChatPanel />
      </div>

      {tab === 'evaluation' && (
        <>
          {requestsError && (
            <ErrorBanner
              title="Purchase Requests Endpoint Unavailable"
              message={requestsError}
              onRetry={() => loadPurchaseRequests()}
            />
          )}

          {selected ? (
            <Evaluation
              key={selected}
              requestId={selected}
              initialError={state?.evaluationError}
              vendors={vendors}
              onWorkflowMutated={loadWorkflows}
              selectedAgentId={selectedAgentId}
              onSelectAgent={setSelectedAgentId}
            />
          ) : (
            <div className="space-y-5">
              {/* Keep React Flow orchestration topology visible in idle state even when no PR is selected or backend is unavailable */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
                <Suspense fallback={<GraphFallback />}>
                  <WorkflowGraph result={null} selectedAgentId={selectedAgentId} onSelectAgent={setSelectedAgentId} />
                </Suspense>
                <AgentDetailsPanel agentId={selectedAgentId} result={null} />
              </div>

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
                <WorkflowTimeline result={null} />
                <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-3 h-fit">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    <span>{requestsError ? 'Waiting for Purchase Request API' : 'No Purchase Request Selected'}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {requestsError
                      ? 'The orchestration topology remains inspectable in idle mode. Once /api/requests recovers, select a request above to trigger live multi-agent runs.'
                      : 'Create a purchase request to run Inventory Sage, Vendor Scout, Finance Guard, and Compliance Sentinel.'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {requestsError ? (
                      <button
                        type="button"
                        onClick={() => loadPurchaseRequests()}
                        className="review-primary"
                      >
                        Retry Request List
                      </button>
                    ) : (
                      <Link to="/requests/new" className="review-primary">
                        Create First Request →
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('chat')}
                      className="review-secondary"
                    >
                      Open Policy RAG Chat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
