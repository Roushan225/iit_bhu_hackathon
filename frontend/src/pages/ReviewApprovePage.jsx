import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileCheck,
  Printer,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { evaluateSavedRequest } from '../services/procurementApi';
import RecommendationPanel from '../components/ai-workspace/RecommendationPanel';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

export default function ReviewApprovePage() {
  const { workflows, workflowsLoading, workflowsError, loadWorkflows, loadPurchaseRequests, appendLog } =
    useProcurement();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestParam = searchParams.get('request') || '';

  const [queueTab, setQueueTab] = useState('pending'); // 'pending' | 'decided'
  const [selectedWorkflowId, setSelectedWorkflowId] = useState('');
  const [workingId, setWorkingId] = useState(null);
  const [error, setError] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const inFlightRef = useRef(false);

  // History arrives newest first; keep latest run per request for active queue status.
  const latestByRequest = useMemo(() => {
    const map = new Map();
    for (const run of workflows) {
      if (!map.has(run.requestId)) map.set(run.requestId, run);
    }
    return Array.from(map.values());
  }, [workflows]);

  const pending = useMemo(
    () => latestByRequest.filter((run) => run.status === 'awaiting_human_approval'),
    [latestByRequest]
  );

  const decided = useMemo(
    () =>
      workflows.filter((run) =>
        ['mock_purchase_order_created', 'approval_rejected'].includes(run.status)
      ),
    [workflows]
  );

  const approvedCount = useMemo(
    () => latestByRequest.filter((r) => r.status === 'mock_purchase_order_created').length,
    [latestByRequest]
  );

  const rejectedCount = useMemo(
    () => latestByRequest.filter((r) => r.status === 'approval_rejected').length,
    [latestByRequest]
  );

  // Sync queue tab and selected workflow when ?request=... or workflows update
  useEffect(() => {
    if (requestParam) {
      const matchingLatest = latestByRequest.find((r) => r.requestId === requestParam);
      if (matchingLatest) {
        setSelectedWorkflowId(matchingLatest.workflowId);
        if (['mock_purchase_order_created', 'approval_rejected'].includes(matchingLatest.status)) {
          setQueueTab('decided');
        } else if (matchingLatest.status === 'awaiting_human_approval') {
          setQueueTab('pending');
        }
        return;
      }
    }

    const activeList = queueTab === 'pending' ? pending : decided;
    if (activeList.length > 0 && !activeList.some((r) => r.workflowId === selectedWorkflowId)) {
      setSelectedWorkflowId(activeList[0].workflowId);
    } else if (activeList.length === 0 && pending.length === 0 && decided.length > 0 && queueTab === 'pending') {
      setQueueTab('decided');
      setSelectedWorkflowId(decided[0].workflowId);
    }
  }, [requestParam, latestByRequest, pending, decided, queueTab, selectedWorkflowId]);

  const selectedRun = useMemo(() => {
    return (
      workflows.find((r) => r.workflowId === selectedWorkflowId) ||
      (queueTab === 'pending' ? pending[0] : decided[0]) ||
      null
    );
  }, [workflows, selectedWorkflowId, queueTab, pending, decided]);

  const selectedResponse = selectedRun?.response || null;
  const isLatestPending =
    Boolean(selectedRun) &&
    selectedRun.status === 'awaiting_human_approval' &&
    latestByRequest.some((r) => r.workflowId === selectedRun.workflowId);

  const selectRun = (run) => {
    setSelectedWorkflowId(run.workflowId);
    if (run.requestId) {
      setSearchParams({ request: run.requestId }, { replace: true });
    }
  };

  const confirmDecision = async () => {
    if (!pendingConfirmation || inFlightRef.current) return;
    const { workflow, decision } = pendingConfirmation;
    const requestId = workflow.response?.purchase_request_id || workflow.requestId;
    if (!requestId) return;

    inFlightRef.current = true;
    setWorkingId(workflow.workflowId);
    setError('');
    try {
      const updatedResult = await evaluateSavedRequest(requestId, decision, {
        workflowId: workflow.workflowId,
      });
      appendLog({
        actor: 'Jordan Miller',
        actorType: 'user',
        action:
          decision === 'approved'
            ? `Approved Mock PO for ${requestId}`
            : `Rejected Recommendation for ${requestId}`,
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
      setQueueTab('decided');
      if (updatedResult?.workflow_run_id) {
        setSelectedWorkflowId(updatedResult.workflow_run_id);
      }
      if (decision === 'approved' && updatedResult?.mock_purchase_order) {
        setPoModalOpen(true);
      }
    } catch (err) {
      setError(err.message || 'Could not save the approval decision.');
      setPendingConfirmation(null);
    } finally {
      inFlightRef.current = false;
      setWorkingId(null);
    }
  };

  const handleExportReport = (run) => {
    const resp = run?.response;
    const po = resp?.mock_purchase_order;
    if (!po) return;
    const report = {
      order_id: po.order_id,
      workflow_id: run.workflowId,
      purchase_request_id: resp.purchase_request_id || run.requestId,
      vendor_name: po.vendor_name,
      amount: po.amount,
      currency: po.currency,
      status: po.status,
      item_description: resp.request_details?.item_description || null,
      quantity: resp.request_details?.quantity || null,
      rationale: resp.rationale || null,
      finance_budget_status: resp.finance?.budget?.status || null,
      compliance_status: resp.compliance?.overall_status || null,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${po.order_id}-procurement-report.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported report for ${po.order_id}.`);
  };

  const confirmResponse = pendingConfirmation?.workflow?.response || {};
  const confirmQuote = confirmResponse.vendor_research?.quotes?.find(
    (q) => q.vendor_name === confirmResponse.recommended_vendor
  );

  const visibleList = queueTab === 'pending' ? pending : decided;
  const activePo = selectedResponse?.mock_purchase_order || null;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            STEP 3 · REVIEW &amp; APPROVE
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Review &amp; Approve
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect AI recommendations, supplier comparisons, and finance/compliance evidence before issuing a simulated purchase order.
          </p>
        </div>
        <button
          onClick={loadWorkflows}
          type="button"
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${workflowsLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Awaiting Review"
          value={workflowsLoading ? '…' : workflowsError ? 'Unavailable' : pending.length}
          subtitle="Pending human approval"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Simulated POs Issued"
          value={workflowsLoading ? '…' : workflowsError ? 'Unavailable' : approvedCount}
          subtitle="Approved mock orders"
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

      {(error || workflowsError) && (
        <ErrorBanner title="Review & Approval error" message={error || workflowsError} onRetry={loadWorkflows} />
      )}

      <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0D0F14] p-1">
        <button
          type="button"
          onClick={() => setQueueTab('pending')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            queueTab === 'pending' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          Pending Queue ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setQueueTab('decided')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            queueTab === 'decided' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          Decisions &amp; Mock POs ({decided.length})
        </button>
      </div>

      {workflowsLoading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <LoadingSkeleton rows={4} />
        </div>
      ) : workflowsError ? null : visibleList.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <EmptyState
            icon={CheckCircle2}
            title={
              queueTab === 'pending'
                ? 'No saved evaluations are awaiting approval'
                : 'No recorded decisions or simulated POs yet'
            }
            description={
              queueTab === 'pending'
                ? 'Run an evaluation in Step 2 (AI Evaluates) to generate a provisional recommendation for human review.'
                : 'Approve or reject a recommendation in the Pending Queue to see the decision and simulated PO here.'
            }
            action={
              <Link
                to="/evaluate"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
              >
                Open AI Evaluates →
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
          {/* Left Column: Queue Items */}
          <Card className="h-fit">
            <CardHeader
              title={queueTab === 'pending' ? 'Awaiting Decision' : 'Decision History & POs'}
              subtitle={`${visibleList.length} workflow run(s)`}
            />
            <div className="max-h-[680px] space-y-2.5 overflow-y-auto p-4">
              {visibleList.map((item) => {
                const resp = item.response || {};
                const isSelected = selectedRun?.workflowId === item.workflowId;
                const approved = item.status === 'mock_purchase_order_created';
                const recQuote = resp.vendor_research?.quotes?.find(
                  (q) => q.vendor_name === resp.recommended_vendor
                );
                return (
                  <button
                    key={item.workflowId}
                    type="button"
                    onClick={() => selectRun(item)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#2DD4BF]/55 bg-[#2DD4BF]/[0.08]'
                        : 'border-white/[0.08] bg-[#06070A] hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#2DD4BF]">
                        {resp.purchase_request_id || item.requestId}
                      </span>
                      <Badge
                        variant={
                          item.status === 'awaiting_human_approval'
                            ? 'amber'
                            : approved
                            ? 'teal'
                            : 'rose'
                        }
                        dot
                      >
                        {item.status === 'awaiting_human_approval'
                          ? 'Pending'
                          : approved
                          ? 'Mock PO'
                          : 'Rejected'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold text-white">
                      {resp.request_details?.item_description || item.requestId}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">{resp.recommended_vendor || 'No vendor'}</span>
                      {recQuote && (
                        <span className="shrink-0 font-mono text-slate-200">
                          {formatCurrency(recQuote.calculated_total, false, recQuote.currency)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Column: Detailed Findings, Human Gate & Simulated PO */}
          <div className="space-y-5 min-w-0">
            {selectedRun && selectedResponse && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0D0F14] px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2DD4BF]">
                        {selectedResponse.purchase_request_id || selectedRun.requestId}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        · {selectedRun.workflowId}
                      </span>
                    </div>
                    <h2 className="mt-1 truncate font-display text-lg font-bold text-white">
                      {selectedResponse.request_details?.item_description || selectedRun.requestId}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/evaluate?request=${encodeURIComponent(selectedRun.requestId)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#06070A] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#2DD4BF]" />
                      Inspect Graph
                    </Link>
                    {activePo && (
                      <button
                        type="button"
                        onClick={() => setPoModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3.5 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        View &amp; Print PO
                      </button>
                    )}
                  </div>
                </div>

                {/* AI Recommendation, Supplier Comparisons, Finance & Compliance Findings, and Human Gate */}
                <RecommendationPanel
                  result={selectedResponse}
                  canReview={isLatestPending}
                  busy={Boolean(workingId)}
                  onApprove={() =>
                    setPendingConfirmation({ workflow: selectedRun, decision: 'approved' })
                  }
                  onReject={() =>
                    setPendingConfirmation({ workflow: selectedRun, decision: 'rejected' })
                  }
                  onViewPo={() => setPoModalOpen(true)}
                />

                {/* Inline Simulated Purchase Order Preview when Approved */}
                {activePo && (
                  <Card glow className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2DD4BF]/35 bg-[#2DD4BF]/12 text-[#2DD4BF]">
                          <FileCheck className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="micro-label text-[#2DD4BF]">SIMULATED PURCHASE ORDER</p>
                          <h3 className="font-display text-base font-bold text-white">
                            {activePo.order_id} — {activePo.vendor_name}
                          </h3>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleExportReport(selectedRun)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#A78BFA]/35 bg-[#A78BFA]/15 px-3.5 py-2 text-xs font-semibold text-[#A78BFA] transition hover:bg-[#A78BFA]/25 hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Export JSON Report
                        </button>
                        <button
                          type="button"
                          onClick={() => setPoModalOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3.5 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print / Save PDF
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Order ID
                        </span>
                        <span className="mt-1 block font-mono font-bold text-[#2DD4BF]">
                          {activePo.order_id}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Supplier
                        </span>
                        <span className="mt-1 block font-semibold text-white">
                          {activePo.vendor_name}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Approved Total
                        </span>
                        <span className="mt-1 block font-mono font-bold text-white">
                          {formatCurrency(activePo.amount, false, activePo.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Status
                        </span>
                        <span className="mt-1 block font-mono text-amber-300">
                          Simulated ({activePo.status.replaceAll('_', ' ')})
                        </span>
                      </div>
                    </div>
                  </Card>
                )}
              </>
            )}
          </div>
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
            <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Item</span>
                <span className="text-right font-semibold text-white">
                  {confirmResponse.request_details?.item_description || pendingConfirmation.workflow.requestId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Recommended Vendor</span>
                <span className="font-semibold text-[#2DD4BF]">
                  {confirmResponse.recommended_vendor || 'N/A'}
                </span>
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
                Approving records a <strong className="text-white">simulated mock purchase order</strong> in the
                workflow audit log. No external ERP order or real payment is executed.
              </p>
            ) : (
              <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-rose-200">
                Rejecting closes this evaluation run as rejected so the requisition can be revised or re-evaluated.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Print-Ready Simulated Purchase Order Sheet Modal */}
      <Modal
        isOpen={poModalOpen && Boolean(activePo)}
        onClose={() => setPoModalOpen(false)}
        title={activePo ? `Simulated Purchase Order — ${activePo.order_id}` : 'Simulated Purchase Order'}
        subtitle="Print-ready simulated (mock) purchase order and multi-agent audit summary"
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Close
            </button>
            {selectedRun && activePo && (
              <button
                type="button"
                onClick={() => handleExportReport(selectedRun)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#A78BFA]/35 bg-[#A78BFA]/15 px-4 py-2 text-xs font-semibold text-[#A78BFA] hover:bg-[#A78BFA]/25 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON Report
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </>
        }
      >
        {selectedRun && selectedResponse && activePo && (
          <div id="po-print-sheet" className="space-y-5 rounded-xl border border-white/[0.08] bg-[#06070A] p-6 text-xs">
            <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Simulated Purchase Order (Mock Record) — Not a Live Financial Transaction
            </div>
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <p className="font-display text-lg font-bold text-white">
                  ProcurePilot Simulated Purchase Order &amp; Audit
                </p>
                <p className="text-slate-400">Authorized via Human-in-the-Loop Gate</p>
              </div>
              <div className="text-right font-mono">
                <p className="font-bold text-[#2DD4BF]">{activePo.order_id}</p>
                <p className="text-slate-400">Workflow: {selectedRun.workflowId}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Supplier</p>
                <p className="mt-1 text-sm font-bold text-white">{activePo.vendor_name}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Linked Requisition
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-white">
                  {selectedResponse.purchase_request_id || selectedRun.requestId}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Target Deadline
                </p>
                <p className="mt-1 font-mono text-sm text-slate-200">
                  {selectedResponse.request_details?.deadline || 'Standard SLA'}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0D0F14] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Item &amp; Quantity
              </p>
              <p className="text-sm font-semibold text-white">
                {selectedResponse.request_details?.item_description || selectedRun.requestId}
              </p>
              <p className="text-slate-400">
                Quantity:{' '}
                <strong className="text-white">
                  {selectedResponse.request_details?.quantity || 'As quoted'}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#2DD4BF]">
                  Finance Guard Verification
                </p>
                <p className="mt-1 text-slate-300">
                  Budget Status:{' '}
                  <strong className="text-white">
                    {selectedResponse.finance?.budget?.status?.replaceAll('_', ' ') || 'Verified'}
                  </strong>
                </p>
                {selectedResponse.finance?.budget?.remaining_amount != null && (
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Remaining:{' '}
                    {formatCurrency(
                      selectedResponse.finance.budget.remaining_amount,
                      false,
                      selectedResponse.finance.budget.currency
                    )}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#A78BFA]">
                  Compliance Sentinel Audit
                </p>
                <p className="mt-1 text-slate-300">
                  Policy Status:{' '}
                  <strong className="text-white">
                    {selectedResponse.compliance?.overall_status?.replaceAll('_', ' ') || 'Compliant'}
                  </strong>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {selectedResponse.compliance?.findings?.length || 0} policy check(s) recorded
                </p>
              </div>
            </div>

            {selectedResponse.rationale && (
              <div className="rounded-xl border border-white/[0.08] bg-[#0D0F14] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Decision Rationale
                </p>
                <p className="mt-1 leading-relaxed text-slate-300">{selectedResponse.rationale}</p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm font-bold">
              <span className="text-slate-300">Approved Order Total</span>
              <span className="font-mono text-lg text-[#2DD4BF]">
                {formatCurrency(activePo.amount, false, activePo.currency)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
