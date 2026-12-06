import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Award, Bot, CheckCircle2, History, MessageSquareText } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { DEMO_AGENTS } from '../data/agentData';
import { DEMO_AGENT_ACTIVITIES } from '../data/activityData';
import { DEMO_RECOMMENDATIONS } from '../data/recommendationData';
import {
  DEMO_WORKFLOW_ALERTS,
  DEMO_WORKFLOW_RUNS,
  DEMO_WORKSPACE_REQUESTS,
  WORKFLOW_STAGES_TEMPLATE,
} from '../data/workflowData';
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

export default function AIWorkspace() {
  const { purchaseRequests: liveRequests } = useProcurement();

  const [agents, setAgents] = useState(DEMO_AGENTS);
  const [workflows, setWorkflows] = useState(DEMO_WORKFLOW_RUNS);
  const [activeWorkflowId, setActiveWorkflowId] = useState(DEMO_WORKFLOW_RUNS[0].workflowId);
  const [activities, setActivities] = useState(DEMO_AGENT_ACTIVITIES);
  const [alerts, setAlerts] = useState(DEMO_WORKFLOW_ALERTS);
  const [recommendationsMap, setRecommendationsMap] = useState(DEMO_RECOMMENDATIONS);

  const [activeTab, setActiveTab] = useState('orchestration'); // workspace section
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [highlightedAgentId, setHighlightedAgentId] = useState(null);
  const [toast, setToast] = useState('');

  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  // Merge live MongoDB requests with demo requests so Start New Workflow works with both
  const availableRequests = useMemo(() => {
    const liveMapped = liveRequests.map((r) => ({
      id: r.requestId,
      title: r.title,
      itemName: r.itemName,
      department: r.department,
      quantity: r.quantity,
      estimatedBudget: r.estimatedTotalCost,
      inventoryAvailable: 0,
      inventoryReserved: 0,
      quotations: [],
      isLive: true,
    }));
    const existingIds = new Set(liveMapped.map((r) => r.id));
    const demoFallback = DEMO_WORKSPACE_REQUESTS.filter((dr) => !existingIds.has(dr.id));
    return [...liveMapped, ...demoFallback];
  }, [liveRequests]);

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

  const handleStartSimulatedWorkflow = ({ request, selectedQuotesCount }) => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];

    const newWfId = `WF-2026-0${85 + workflows.length}`;
    const today = new Date().toISOString().slice(0, 10);

    const initialStages = WORKFLOW_STAGES_TEMPLATE.map((s, idx) => ({
      ...s,
      status: idx === 0 ? 'Running' : 'Idle',
      timestamp: idx === 0 ? 'Running...' : '',
    }));

    const newWorkflow = {
      workflowId: newWfId,
      requestId: request.id,
      requestTitle: `${request.title} (${request.quantity} Units)`,
      startedDate: today,
      agentsInvolved: 4,
      status: 'Running',
      finalRecommendation: 'Simulating evaluation...',
      durationLabel: 'Running (Demo)',
      stages: initialStages,
    };

    setWorkflows((prev) => [newWorkflow, ...prev]);
    setActiveWorkflowId(newWfId);
    setActiveTab('orchestration');
    setSimulating(true);
    setHighlightedAgentId('agent-procurement');

    setAgents((prev) =>
      prev.map((a) =>
        a.id === 'agent-procurement'
          ? { ...a, status: 'Running', lastActivity: 'Just now' }
          : { ...a, status: 'Idle' }
      )
    );

    pushActivity(
      'Procurement Agent',
      `Started simulated workflow ${newWfId} for ${request.id}`,
      'Running',
      `Evaluating ${request.quantity}x ${request.itemName} with ${selectedQuotesCount} selected quotation(s).`
    );

    const sequence = [
      {
        delay: 600,
        stageIndex: 1,
        agentId: 'agent-procurement',
        agentName: 'Procurement Agent',
        desc: `Checked warehouse inventory for ${request.itemName}`,
        detail: `Warehouse snapshot: ${request.inventoryAvailable} on hand, ${request.inventoryReserved} reserved.`,
      },
      {
        delay: 1250,
        stageIndex: 2,
        agentId: 'agent-research',
        agentName: 'Vendor Research Agent',
        desc: `Analyzed ${selectedQuotesCount} quotation(s) for ${request.id}`,
        detail: 'Normalized pricing, delivery SLAs, and checked for line-item discrepancies (Demo).',
      },
      {
        delay: 1900,
        stageIndex: 3,
        agentId: 'agent-finance',
        agentName: 'Finance Agent',
        desc: `Validated estimated cost against ${request.department} budget`,
        detail: `Budget benchmark $${Number(request.estimatedBudget || 0).toLocaleString()} verified within limits (Demo).`,
      },
      {
        delay: 2550,
        stageIndex: 4,
        agentId: 'agent-compliance',
        agentName: 'Compliance Agent',
        desc: `Audited vendor eligibility and procurement policy rules`,
        detail: 'Verified active vendor status and quotation validity dates (Demo).',
      },
      {
        delay: 3200,
        stageIndex: 6,
        agentId: 'agent-procurement',
        agentName: 'Procurement Agent',
        desc: `Generated demonstration recommendation & draft PO for ${request.id}`,
        detail: 'Prepared recommendation summary and routed workflow to Human Approval gate.',
      },
    ];

    sequence.forEach((step) => {
      const t = setTimeout(() => {
        const nowStr = new Date().toTimeString().slice(0, 8);
        setHighlightedAgentId(step.agentId);

        setAgents((prev) =>
          prev.map((a) => {
            if (a.id === step.agentId) {
              return {
                ...a,
                status: 'Running',
                lastActivity: 'Just now',
                completedTasksCount: a.completedTasksCount + 1,
              };
            }
            return { ...a, status: a.status === 'Running' ? 'Completed' : a.status };
          })
        );

        setWorkflows((prev) =>
          prev.map((wf) =>
            wf.workflowId === newWfId
              ? {
                  ...wf,
                  stages: wf.stages.map((st, idx) => {
                    if (idx < step.stageIndex) {
                      return { ...st, status: 'Completed', timestamp: st.timestamp || nowStr };
                    }
                    if (idx === step.stageIndex) {
                      return { ...st, status: 'Running', timestamp: nowStr };
                    }
                    return st;
                  }),
                }
              : wf
          )
        );

        pushActivity(step.agentName, step.desc, 'Completed', step.detail);
      }, step.delay);
      timersRef.current.push(t);
    });

    // Final completion
    const finishTimer = setTimeout(() => {
      const topQuote = request.quotations?.[0];
      const recVendor = topQuote?.vendorName || 'Zenith Enterprise Hardware (Demo)';
      const recAmount = topQuote?.amount || Math.round(Number(request.estimatedBudget || 20000) * 0.94);

      setWorkflows((prev) =>
        prev.map((wf) =>
          wf.workflowId === newWfId
            ? {
                ...wf,
                status: 'Completed',
                durationLabel: '3.8s (Demo)',
                finalRecommendation: `${recVendor} ($${recAmount.toLocaleString()})`,
                stages: wf.stages.map((st, idx) => ({
                  ...st,
                  status: idx === 7 ? 'Pending' : 'Completed',
                  timestamp: idx === 7 ? 'Awaiting Manager' : st.timestamp || new Date().toTimeString().slice(0, 8),
                })),
              }
            : wf
        )
      );

      setAgents((prev) => prev.map((a) => ({ ...a, status: 'Completed' })));
      setRecommendationsMap((prev) => ({
        ...prev,
        [newWfId]: {
          workflowId: newWfId,
          requestId: request.id,
          recommendedVendor: recVendor,
          quotedAmount: recAmount,
          budgetCap: request.estimatedBudget || recAmount,
          budgetStatus: 'Within Budget (Simulated)',
          deliveryEstimate: '5 business days (Demo)',
          vendorReliabilityScore: null,
          financeFindings: [
            `Simulated total $${recAmount.toLocaleString()} fits within $${Number(
              request.estimatedBudget || recAmount
            ).toLocaleString()} request budget.`,
          ],
          complianceFindings: ['Demonstration policy rules passed with human approval gate active.'],
          advantages: ['Simulated workflow completed across all 4 agents.'],
          risks: ['Demonstration output only — connect backend LangGraph & Gemini for live evaluation.'],
          alternativeOptions: (request.quotations || []).slice(1).map((q) => ({
            vendorName: q.vendorName,
            quotedAmount: q.amount,
            deliveryEstimate: '6-14 business days',
            status: 'Alternative Bid',
            note: 'Evaluated during simulated workflow run.',
          })),
          explanation: `Simulated demonstration run ${newWfId} completed for ${request.id}. Real scoring will run in Python + LangGraph when integrated.`,
        },
      }));

      setSimulating(false);
      setHighlightedAgentId(null);
      showToast(`Simulated workflow ${newWfId} completed for ${request.id}.`);
    }, 3800);

    timersRef.current.push(finishTimer);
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
        onStart={handleStartSimulatedWorkflow}
      />
    </div>
  );
}
