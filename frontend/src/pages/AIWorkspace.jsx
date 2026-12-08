import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, Bot, CheckCircle2, History, MessageSquareText } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { DEMO_AGENTS } from '../data/agentData';
import { WORKFLOW_STAGES_TEMPLATE } from '../data/workflowData';
import AIOverviewStats from '../components/ai-workspace/AIOverviewStats';
import AgentCard from '../components/ai-workspace/AgentCard';
import AgentDetailsPanel from '../components/ai-workspace/AgentDetailsPanel';
import WorkflowTimeline from '../components/ai-workspace/WorkflowTimeline';
import StartWorkflowModal from '../components/ai-workspace/StartWorkflowModal';
import AgentActivityPanel from '../components/ai-workspace/AgentActivityPanel';
import RecommendationPanel from '../components/ai-workspace/RecommendationPanel';
import WorkflowAlerts from '../components/ai-workspace/WorkflowAlerts';
import WorkflowHistoryTable from '../components/ai-workspace/WorkflowHistoryTable';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import { evaluateSavedRequest, fetchWorkflowHistory } from '../services/procurementApi';

function mapSavedWorkflow(response, workflowId = response.workflow_run_id, createdAt = new Date().toISOString()) {
  const awaiting = response.workflow_status === 'awaiting_human_approval';
  const status = awaiting
    ? 'Awaiting Approval'
    : response.workflow_status === 'approval_rejected'
      ? 'Rejected'
      : ['clarification_required', 'specialist_failure', 'awaiting_supplier_quotes'].includes(response.workflow_status)
        || (response.workflow_status === 'specialists_complete' && !response.recommended_vendor)
        ? 'Needs Attention'
        : 'Completed';
  const stages = WORKFLOW_STAGES_TEMPLATE.map((stage, index) => ({
    ...stage,
    status: index === 7 ? (awaiting ? 'Pending' : 'Completed') : ['clarification_required', 'specialist_failure', 'awaiting_supplier_quotes'].includes(response.workflow_status) && index > 0 ? 'Needs Attention' : 'Completed',
    timestamp: index === 7 && awaiting ? 'Awaiting human review' : '',
  }));
  return {
    workflowId,
    requestId: response.purchase_request_id,
    requestTitle: response.request_details?.item_description || response.purchase_request_id,
    startedDate: String(createdAt).slice(0, 10),
    agentsInvolved: [response.vendor_research, response.finance, response.compliance].filter(Boolean).length + 1,
    status,
    finalRecommendation: response.recommended_vendor || response.rationale || 'No supplier recommendation',
    durationLabel: 'Saved to Supabase',
    stages,
  };
}

function mapRecommendation(response, workflowId) {
  const selected = response.vendor_research?.quotes?.find((quote) => quote.vendor_name === response.recommended_vendor);
  const financeFindings = [
    ...(response.finance?.quotes || []).flatMap((quote) => quote.discrepancies.map((item) => `${quote.vendor_name}: ${item}`)),
    ...(response.finance?.warnings || []),
    response.finance?.budget ? `Budget status: ${response.finance.budget.status}. Remaining: ${response.finance.budget.remaining_amount} ${response.finance.budget.currency}.` : 'Budget result unavailable.',
  ];
  const complianceFindings = (response.compliance?.findings || []).map((finding) => `${finding.status.toUpperCase()}: ${finding.message}`);
  const risks = [...(response.warnings || []), ...(response.agent_errors || []), ...(response.compliance?.warnings || []), ...(response.vendor_research?.warnings || [])];
  const alternativeOptions = (response.vendor_research?.quotes || [])
    .filter((quote) => quote.vendor_name !== response.recommended_vendor)
    .map((quote) => ({
      vendorName: quote.vendor_name,
      quotedAmount: Number(quote.calculated_total),
      deliveryEstimate: quote.delivery_days == null ? 'Not provided' : `${quote.delivery_days} days`,
      status: 'Evaluated',
      note: quote.findings.join(' ') || quote.quote_checks.join(' ') || 'No additional findings.',
    }));
  return {
    workflowId,
    requestId: response.purchase_request_id,
    recommendedVendor: response.recommended_vendor || 'No vendor recommended',
    quotedAmount: Number(selected?.calculated_total || 0),
    budgetStatus: response.finance?.budget?.status || 'Not evaluated',
    deliveryEstimate: selected?.delivery_days == null ? 'Not provided' : `${selected.delivery_days} days`,
    vendorReliabilityScore: selected?.reliability_percent == null ? null : Number(selected.reliability_percent),
    financeFindings: financeFindings.length ? financeFindings : ['Finance evaluation unavailable.'],
    complianceFindings: complianceFindings.length ? complianceFindings : ['Compliance evaluation unavailable.'],
    advantages: selected?.findings?.length ? selected.findings : selected?.quote_checks || [],
    risks,
    alternativeOptions,
    explanation: response.rationale,
    approvalStatus: response.approval?.status,
    workflowStatus: response.workflow_status,
    mockPurchaseOrder: response.mock_purchase_order,
  };
}

export default function AIWorkspace() {
  const { purchaseRequests: liveRequests, inventory, quotations: liveQuotes } = useProcurement();

  const [agents, setAgents] = useState(DEMO_AGENTS);
  const [workflows, setWorkflows] = useState([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState(null);
  const [activities, setActivities] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [recommendationsMap, setRecommendationsMap] = useState({});

  const [activeTab, setActiveTab] = useState('orchestration'); // workspace section
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [highlightedAgentId, setHighlightedAgentId] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    fetchWorkflowHistory().then((saved) => {
      const savedWorkflows = saved.map((entry) => mapSavedWorkflow(entry.response, entry.workflowId, entry.createdAt));
      setWorkflows(savedWorkflows);
      if (savedWorkflows.length) setActiveWorkflowId(savedWorkflows[0].workflowId);
      saved.forEach((entry) => setRecommendationsMap((prev) => ({
        ...prev,
        [entry.workflowId]: mapRecommendation(entry.response, entry.workflowId),
      })));
    }).catch((error) => showToast(error.message || 'Could not load saved workflows.'));
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  const availableRequests = useMemo(() => {
    const liveMapped = liveRequests.map((r) => ({
      id: r.requestId,
      title: r.title,
      itemName: r.itemName,
      department: r.department,
      quantity: r.quantity,
      estimatedBudget: r.estimatedTotalCost,
      inventoryAvailable: inventory.find((item) => item.productName?.toLowerCase() === r.itemName?.toLowerCase())?.availableQuantity || 0,
      inventoryReserved: inventory.find((item) => item.productName?.toLowerCase() === r.itemName?.toLowerCase())?.reservedQuantity || 0,
      quotations: liveQuotes.filter((q) => q.requestId === r.requestId && !['Flagged', 'Rejected', 'Superseded'].includes(q.status)).map((q) => ({
        id: q.id,
        vendorName: q.vendorName,
        amount: q.totalAmount,
      })),
      isLive: true,
    }));
    return liveMapped;
  }, [liveRequests, inventory, liveQuotes]);

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.workflowId === activeWorkflowId) || workflows[0],
    [workflows, activeWorkflowId]
  );

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const activeRecommendation = useMemo(
    () => recommendationsMap[activeWorkflow?.workflowId] || null,
    [recommendationsMap, activeWorkflow]
  );

  const openAlertsCount = alerts.filter((a) => a.status !== 'Resolved').length;

  const pushActivity = (agentName, description, status, details) => {
    const nowTime = new Date().toISOString().replace('T', ' ').slice(0, 19);
    setActivities((prev) => [
      {
        id: `ACT-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        agentName,
        description,
        status,
        timestamp: nowTime,
        details,
      },
      ...prev,
    ]);
  };

  const saveAgentResult = (response, request) => {
    const workflow = mapSavedWorkflow(response, response.workflow_run_id);
    const recommendation = mapRecommendation(response, response.workflow_run_id);
    setWorkflows((prev) => [workflow, ...prev.filter((item) => item.workflowId !== workflow.workflowId)]);
    setActiveWorkflowId(workflow.workflowId);
    setRecommendationsMap((prev) => ({ ...prev, [workflow.workflowId]: recommendation }));
    setAgents((prev) => prev.map((agent) => ({ ...agent, status: 'Completed', lastActivity: 'Just now' })));
    setHighlightedAgentId(null);
    pushActivity('Procurement Coordinator', `Saved evaluation for ${request.id}`, 'Completed', response.rationale);
    setActiveTab('recommendation');
  };

  const handleStartWorkflow = async ({ request }) => {
    setSimulating(true);
    try {
      const response = await evaluateSavedRequest(request.id);
      saveAgentResult(response, request);
      showToast(`Live evaluation saved for ${request.id}.`);
    } catch (error) {
      showToast(error.message || 'Workflow evaluation failed. Check the backend and request data.');
    } finally {
      setSimulating(false);
    }
  };

  const handleApproval = async (decision) => {
    const request = liveRequests.find((item) => item.requestId === activeRecommendation?.requestId);
    if (!request) return showToast('The purchase request is no longer available.');
    setSimulating(true);
    try {
      const response = await evaluateSavedRequest(request.requestId, decision);
      saveAgentResult(response, { id: request.requestId });
      showToast(decision === 'approved' ? 'Approval saved and mock purchase order created.' : 'Recommendation rejected and saved.');
    } catch (error) {
      showToast(error.message || 'Could not save the approval decision.');
    } finally {
      setSimulating(false);
    }
  };

  const handleRetryAlert = (alertId) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, status: 'Resolved' } : a))
    );
    const target = alerts.find((a) => a.id === alertId);
    pushActivity(
      'Procurement Agent',
      `Simulated recovery completed for ${alertId} (${target?.title || 'Alert'})`,
      'Completed',
      'Local frontend retry demonstration resolved the flagged issue.'
    );
    showToast(`Simulated retry succeeded for ${alertId}.`);
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner & 5 KPI Cards */}
      <AIOverviewStats
        workflows={workflows}
        onStartWorkflow={() => setShowStartModal(true)}
        simulating={simulating}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#DCE7F5] bg-white p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('orchestration')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'orchestration'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <Bot className="h-3.5 w-3.5 text-[#2563EB]" />
          Agents &amp; Workflow Pipeline
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('knowledge_chat')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'knowledge_chat'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <MessageSquareText className="h-3.5 w-3.5 text-[#0D9488]" />
          Knowledge Chat
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recommendation')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'recommendation'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <Award className="h-3.5 w-3.5 text-[#0D9488]" />
          Recommendation Report
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts_history')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'alerts_history'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          Alerts &amp; Workflow History
          {openAlertsCount > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {openAlertsCount}
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: 4 Agent Cards + Workflow Timeline + Live Activity Panel */}
      {activeTab === 'orchestration' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {agents.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                isHighlighted={highlightedAgentId === agent.id}
                onViewDetails={(a) => setSelectedAgentId(a.id)}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <WorkflowTimeline workflow={activeWorkflow} />
            </div>
            <div>
              <AgentActivityPanel activities={activities} />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Final Recommendation Panel + Quick Workflow Switcher */}
      {activeTab === 'recommendation' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500">
              <History className="h-3.5 w-3.5" />
              Viewing Workflow:
            </span>
            {workflows.map((wf) => (
              <button
                key={wf.workflowId}
                type="button"
                onClick={() => setActiveWorkflowId(wf.workflowId)}
                className={`rounded-full px-3 py-1 font-mono font-semibold transition ${
                  wf.workflowId === activeWorkflowId
                    ? 'bg-[#13294B] text-white'
                    : 'border border-[#DCE7F5] bg-white text-slate-600 hover:bg-[#EBF4FF]'
                }`}
              >
                {wf.workflowId} ({wf.requestId})
              </button>
            ))}
          </div>

          {activeRecommendation?.approvalStatus === 'pending' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
              <div><strong>Human review required.</strong> The agent recommendation is provisional; no real purchase order will be placed.</div>
              <div className="flex gap-2">
                <button type="button" disabled={simulating} onClick={() => handleApproval('rejected')} className="rounded-lg border border-rose-300 px-4 py-2 font-semibold text-rose-700 disabled:opacity-50">Reject</button>
                <button type="button" disabled={simulating} onClick={() => handleApproval('approved')} className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Approve mock PO</button>
              </div>
            </div>
          )}
          <RecommendationPanel recommendation={activeRecommendation} />
        </div>
      )}

      {/* Tab 3: Alerts & Failure Recovery + Workflow History */}
      {activeTab === 'alerts_history' && (
        <div className="space-y-6">
          <WorkflowAlerts alerts={alerts} onRetryAlert={handleRetryAlert} />
          <WorkflowHistoryTable
            workflows={workflows}
            activeWorkflowId={activeWorkflowId}
            onSelectWorkflow={(wfId) => {
              setActiveWorkflowId(wfId);
              setActiveTab('orchestration');
            }}
            onViewRecommendation={(wfId) => {
              setActiveWorkflowId(wfId);
              setActiveTab('recommendation');
            }}
          />
        </div>
      )}

      {/* Tab 4: Document-grounded RAG chat and upload */}
      {activeTab === 'knowledge_chat' && <RagChatPanel />}

      {/* Agent Details Modal */}
      <AgentDetailsPanel
        agent={selectedAgent}
        isOpen={Boolean(selectedAgent)}
        onClose={() => setSelectedAgentId(null)}
      />

      {/* Start New Workflow Modal */}
      <StartWorkflowModal
        isOpen={showStartModal}
        onClose={() => setShowStartModal(false)}
        requests={availableRequests}
        onStart={handleStartWorkflow}
      />
    </div>
  );
}
