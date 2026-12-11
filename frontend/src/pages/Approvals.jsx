import { Link } from 'react-router-dom';
import { useRef, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { evaluateSavedRequest } from '../services/procurementApi';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import { StatCard } from '../components/common/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

export default function Approvals() {
  const { workflows, workflowsLoading, workflowsError, loadWorkflows, loadPurchaseRequests, appendLog } =
    useProcurement();
  const [workingId, setWorkingId] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('pending'); // 'pending' | 'history'
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const inFlightRef = useRef(false);

  const confirmDecision = async () => {
    if (!pendingConfirmation || inFlightRef.current) return;
    const { workflow, decision } = pendingConfirmation;
    const requestId = workflow.response?.purchase_request_id || workflow.requestId;
    if (!requestId) return;

    inFlightRef.current = true;
    setWorkingId(workflow.workflowId);
    setError('');
    try {
      await evaluateSavedRequest(requestId, decision, { workflowId: workflow.workflowId });
      appendLog({
        actor: 'Jordan Miller',
        actorType: 'user',
        action: decision === 'approved' ? `Approved Mock PO for ${requestId}` : `Rejected Recommendation for ${requestId}`,
        target: workflow.workflowId,
        details: `${decision.toUpperCase()} vendor ${workflow.response?.recommended_vendor || 'recommendation'}.`,
        severity: decision === 'approved' ? 'success' : 'warning',
      });
      toast.success(
        decision === 'approved'
          ? `Approved simulated Mock PO for ${requestId}.`
          : `Rejected recommendation for ${requestId}.`
      );
      setPendingConfirmation(null);
      await Promise.all([loadWorkflows(), loadPurchaseRequests()]);
    } catch (err) {
      setError(err.message || 'Could not save the approval decision.');
      setPendingConfirmation(null);
    } finally {
      inFlightRef.current = false;
      setWorkingId(null);
    }
  };

  // History arrives newest first. A later decision supersedes an earlier pending run.
  const latest = new Map();
  for (const run of workflows) {
    if (!latest.has(run.requestId)) latest.set(run.requestId, run);
  }
  const latestRuns = Array.from(latest.values());
  const pending = latestRuns.filter((run) => run.status === 'awaiting_human_approval');
  const decided = workflows.filter((run) =>
    ['mock_purchase_order_created', 'approval_rejected'].includes(run.status)
  );
  const approvedCount = latestRuns.filter((r) => r.status === 'mock_purchase_order_created').length;
  const rejectedCount = latestRuns.filter((r) => r.status === 'approval_rejected').length;

  const confirmResponse = pendingConfirmation?.workflow?.response || {};
  const confirmQuote = confirmResponse.vendor_research?.quotes?.find(
    (q) => q.vendor_name === confirmResponse.recommended_vendor
  );

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            HUMAN APPROVAL GATE
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">Human Approvals</h1>
          <p className="mt-1 text-sm text-slate-400">
            Provisional AI recommendations awaiting final human-in-the-loop sign-off before simulated PO issuance.
          </p>
        </div>
        <button
          onClick={loadWorkflows}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          type="button"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${workflowsLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Awaiting Review"
          value={workflowsLoading ? '…' : workflowsError ? 'Unavailable' : pending.length}
          subtitle="Pending human gate"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Approved Mock POs"
          value={workflowsLoading ? '…' : workflowsError ? 'Unavailable' : approvedCount}
          subtitle="Simulated orders cleared"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Rejected"
          value={workflowsLoading ? '…' : workflowsError ? 'Unavailable' : rejectedCount}
          subtitle="Returned for revision"
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0D0F14] p-1">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === 'pending' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          Pending Queue ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            tab === 'history' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          Decision History ({decided.length})
        </button>
      </div>

      {(error || workflowsError) && (
        <ErrorBanner title="Approvals error" message={error || workflowsError} onRetry={loadWorkflows} />
      )}

      {workflowsLoading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <LoadingSkeleton rows={4} />
        </div>
      ) : workflowsError ? null : tab === 'pending' ? (
        pending.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
            <EmptyState
              icon={CheckCircle2}
              title="No saved workflows are awaiting approval"
              description="Evaluate a purchase request in AI Workspace to generate a provisional recommendation."
            />
          </div>
        ) : (
          <div className="space-y-4">
            {pending.map((item) => {
              const response = item.response || {};
              const recQuote = response.vendor_research?.quotes?.find(
                (q) => q.vendor_name === response.recommended_vendor
              );
              return (
                <article
                  key={item.workflowId}
                  className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 transition hover:border-[#2DD4BF]/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="amber" dot>
                          Awaiting Human Approval
                        </Badge>
                        <span className="font-mono text-xs text-slate-400">
                          Request {response.purchase_request_id || item.requestId} · {item.workflowId}
                        </span>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold text-white">
                        {response.request_details?.item_description || response.purchase_request_id}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                        <span>
                          Recommended vendor:{' '}
                          <strong className="text-[#2DD4BF]">{response.recommended_vendor || 'No vendor selected'}</strong>
                        </span>
                        {recQuote && (
                          <span className="font-mono text-white">
                            Landed Total: {formatCurrency(recQuote.calculated_total, false, recQuote.currency)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        {response.rationale || 'No rationale was saved.'}
                      </p>
                      <Link
                        className="mt-3 inline-block text-xs font-semibold text-[#2DD4BF] hover:underline"
                        to={'/ai-workspace?request=' + encodeURIComponent(item.requestId)}
                      >
                        Review agent findings →
                      </Link>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(workingId)}
                        onClick={() => setPendingConfirmation({ workflow: item, decision: 'rejected' })}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(workingId) || !response.recommended_vendor}
                        onClick={() => setPendingConfirmation({ workflow: item, decision: 'approved' })}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {workingId === item.workflowId ? 'Saving…' : 'Approve Mock Order'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : decided.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <EmptyState
            title="No recorded decisions yet"
            description="Approved or rejected workflow decisions will appear here."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {decided.map((item) => {
            const approved = item.status === 'mock_purchase_order_created';
            return (
              <div
                key={item.workflowId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={approved ? 'teal' : 'rose'} dot>
                      {approved ? 'Approved (Mock PO)' : 'Rejected'}
                    </Badge>
                    <span className="font-mono text-xs text-slate-400">{item.workflowId}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-white">
                    {item.response?.request_details?.item_description || item.requestId}
                  </p>
                  <p className="text-xs text-slate-400">
                    Vendor: {item.response?.recommended_vendor || 'N/A'} • Request {item.requestId}
                  </p>
                </div>
                <Link
                  to={'/ai-workspace?request=' + encodeURIComponent(item.requestId)}
                  className="text-xs font-semibold text-[#2DD4BF] hover:underline"
                >
                  Inspect run →
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialog with Contextual Audit Summary */}
      <Modal
        isOpen={Boolean(pendingConfirmation)}
        onClose={() => {
          if (!workingId) setPendingConfirmation(null);
        }}
        title={
          pendingConfirmation?.decision === 'approved'
            ? 'Confirm Simulated Purchase Order Approval'
            : 'Confirm Recommendation Rejection'
        }
        subtitle={
          pendingConfirmation
            ? `Request ${confirmResponse.purchase_request_id || pendingConfirmation.workflow.requestId} · ${pendingConfirmation.workflow.workflowId}`
            : ''
        }
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              disabled={Boolean(workingId)}
              onClick={() => setPendingConfirmation(null)}
              className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(workingId)}
              onClick={confirmDecision}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-55 ${
                pendingConfirmation?.decision === 'approved'
                  ? 'bg-[#2DD4BF] text-[#06070A] hover:bg-[#5EEAD4]'
                  : 'border border-rose-500/40 bg-rose-600 text-white hover:bg-rose-700'
              }`}
            >
              {workingId
                ? 'Recording Decision…'
                : pendingConfirmation?.decision === 'approved'
                ? 'Confirm & Issue Mock PO'
                : 'Confirm Rejection'}
            </button>
          </>
        }
      >
        {pendingConfirmation && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-white/[0.08] bg-[#06070A] p-4 space-y-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Item</span>
                <span className="font-semibold text-white text-right">
                  {confirmResponse.request_details?.item_description || pendingConfirmation.workflow.requestId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Recommended Vendor</span>
                <span className="font-semibold text-[#2DD4BF]">{confirmResponse.recommended_vendor || 'N/A'}</span>
              </div>
              {confirmQuote && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Landed Total</span>
                  <span className="font-mono font-bold text-white">
                    {formatCurrency(confirmQuote.calculated_total, false, confirmQuote.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Finance Audit</span>
                <span className="font-semibold text-slate-200">
                  {confirmResponse.finance?.budget?.status?.replaceAll('_', ' ') || 'Not reported'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Compliance</span>
                <span className="font-semibold text-slate-200">
                  {confirmResponse.compliance?.overall_status?.replaceAll('_', ' ') || 'Not reported'}
                </span>
              </div>
            </div>

            {pendingConfirmation.decision === 'approved' ? (
              <p className="rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 p-3 text-slate-200">
                Approving records a <strong className="text-white">simulated mock purchase order</strong> in the workflow
                audit log. No external ERP order or real payment is executed.
              </p>
            ) : (
              <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-rose-200">
                Rejecting closes this evaluation run as rejected so the requisition can be revised or re-evaluated.
              </p>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}
