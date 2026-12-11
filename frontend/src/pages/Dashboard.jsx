import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Box,
  CheckCircle2,
  Cpu,
  CreditCard,
  GitBranch,
  LayoutTemplate,
  LifeBuoy,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { evaluateSavedRequest } from '../services/procurementApi';
import Badge from '../components/common/Badge';
import { ErrorBanner } from '../components/common/StateFeedback';
import RequestDetailModal from '../components/requests/RequestDetailModal';

const SpendTrendChart = lazy(() =>
  import('../components/charts/Charts').then((m) => ({ default: m.SpendTrendChart }))
);
import {
  formatCurrency,
  formatCurrencyGroups,
  formatShortDate,
  getRequestKey,
  getStatusVariant,
  groupMonetaryTotals,
} from '../utils/formatters';

const ORCHESTRATOR_NODES = [
  {
    id: 'scout',
    name: 'Vendor Scout',
    short: 'Scout',
    icon: Search,
    color: 'violet',
    position: 'top-[18px] left-[24px] sm:left-[40px]',
    role: 'Discovers registered suppliers & active catalogue quotes',
  },
  {
    id: 'inventory',
    name: 'Inventory Sage',
    short: 'Inventory',
    icon: Box,
    color: 'violet',
    position: 'top-[18px] right-[24px] sm:right-[40px]',
    role: 'Checks warehouse stock & unreserved fulfillable quantities',
  },
  {
    id: 'compliance',
    name: 'Compliance Sentinel',
    short: 'Compliance',
    icon: ShieldCheck,
    color: 'teal',
    position: 'top-[12px] left-1/2 -translate-x-1/2',
    role: 'Validates multi-quote rules, GST & policy RAG evidence',
  },
  {
    id: 'finance',
    name: 'Finance Guard',
    short: 'Finance',
    icon: CreditCard,
    color: 'amber',
    position: 'bottom-[18px] left-[24px] sm:left-[40px]',
    role: 'Audits landed cost, taxes, freight & budget thresholds',
  },
  {
    id: 'recovery',
    name: 'Recovery Handler',
    short: 'Recovery',
    icon: LifeBuoy,
    color: 'teal',
    position: 'bottom-[18px] right-[24px] sm:right-[40px]',
    role: 'Requests inline missing stock or supplier confirmations',
  },
  {
    id: 'human',
    name: 'Human Review',
    short: 'Human Gate',
    icon: UserCheck,
    color: 'emerald',
    position: 'bottom-[12px] left-1/2 -translate-x-1/2',
    role: 'Enforces final human-in-the-loop mock PO sign-off',
  },
];

const WORKFLOW_STATUS_LABELS = {
  clarification_required: 'Clarifying',
  internal_inventory_available: 'In Stock',
  awaiting_supplier_quotes: 'Awaiting Quotes',
  specialist_failure: 'Attention',
  specialists_complete: 'Review Needed',
  awaiting_human_approval: 'Awaiting Approval',
  approval_rejected: 'Rejected',
  mock_purchase_order_created: 'PO Created',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    vendors,
    vendorsError,
    inventory,
    inventoryError,
    quotations,
    purchaseRequests,
    requestsLoading,
    requestsError,
    requestsErrorStatus,
    loadPurchaseRequests,
    workflows,
    workflowsLoading,
    workflowsError,
    loadWorkflows,
    refreshAll,
    activityLogs,
    appendLog,
  } = useProcurement();

  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [timeframe, setTimeframe] = useState('30D');
  const [selectedCurrency, setSelectedCurrency] = useState('ALL');
  const [selectedAgentId, setSelectedAgentId] = useState('scout');
  const [approvingId, setApprovingId] = useState(null);
  const [approvalError, setApprovalError] = useState('');

  const latestByRequest = useMemo(() => {
    const map = new Map();
    for (const run of workflows) {
      if (!map.has(run.requestId)) map.set(run.requestId, run);
    }
    return map;
  }, [workflows]);

  const pendingApprovals = useMemo(
    () => Array.from(latestByRequest.values()).filter((run) => run.status === 'awaiting_human_approval'),
    [latestByRequest]
  );

  const kpis = useMemo(() => {
    const spendByCurrency = requestsError
      ? []
      : groupMonetaryTotals(
          purchaseRequests,
          (req) => req.estimatedTotalCost,
          (req) => req.currency || 'INR'
        );

    const savingsMap = new Map();
    if (!workflowsError) {
      for (const run of latestByRequest.values()) {
        const quotes = run.response?.finance?.quotes || run.response?.vendor_research?.quotes || [];
        const recName = run.response?.recommended_vendor;
        if (quotes.length >= 2 && recName) {
          const recQuote = quotes.find((q) => q.vendor_name === recName);
          const recCurrency = (recQuote?.currency || 'INR').toUpperCase();
          const recTotal = Number(recQuote?.calculated_total || 0);
          const sameCurrencyTotals = quotes
            .filter((q) => (q.currency || 'INR').toUpperCase() === recCurrency)
            .map((q) => Number(q.calculated_total || 0))
            .filter((n) => Number.isFinite(n) && n > 0);
          if (sameCurrencyTotals.length >= 2 && recTotal > 0) {
            const maxTotal = Math.max(...sameCurrencyTotals);
            if (maxTotal > recTotal) {
              savingsMap.set(recCurrency, (savingsMap.get(recCurrency) || 0) + (maxTotal - recTotal));
            }
          }
        }
      }
    }
    const savingsByCurrency = Array.from(savingsMap.entries()).map(([currency, total]) => ({
      currency,
      total,
    }));

    let singleCurrencySavingsPct = null;
    if (spendByCurrency.length === 1 && savingsByCurrency.length === 1 && spendByCurrency[0].currency === savingsByCurrency[0].currency && spendByCurrency[0].total > 0) {
      singleCurrencySavingsPct = ((savingsByCurrency[0].total / spendByCurrency[0].total) * 100).toFixed(1);
    }

    const budgetAudits = workflowsError
      ? []
      : Array.from(latestByRequest.values()).filter((run) => run.response?.finance?.budget?.status);
    const withinBudgetCount = budgetAudits.filter(
      (run) => run.response.finance.budget.status === 'within_budget'
    ).length;
    const budgetCompliancePct =
      budgetAudits.length > 0 ? Math.round((withinBudgetCount / budgetAudits.length) * 100) : null;

    const activeWorkflowsCount = workflows.filter((w) =>
      ['awaiting_supplier_quotes', 'awaiting_human_approval', 'clarification_required', 'specialists_complete'].includes(
        w.status
      )
    ).length;

    return {
      spendByCurrency,
      savingsByCurrency,
      singleCurrencySavingsPct,
      budgetAuditsCount: budgetAudits.length,
      withinBudgetCount,
      budgetCompliancePct,
      activeWorkflowsCount,
    };
  }, [purchaseRequests, requestsError, latestByRequest, workflows, workflowsError]);

  const availableCurrencies = useMemo(
    () => Array.from(new Set(purchaseRequests.map((r) => (r.currency || 'INR').toUpperCase()))),
    [purchaseRequests]
  );

  const activeTrendCurrency =
    selectedCurrency !== 'ALL' && availableCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : availableCurrencies[0] || 'INR';

  const datedRequestsForCurrency = useMemo(() => {
    if (requestsError) return [];
    return purchaseRequests
      .map((req) => ({
        date: formatShortDate(req.createdAt),
        amount: Number(req.estimatedTotalCost || 0),
        currency: (req.currency || 'INR').toUpperCase(),
      }))
      .filter((entry) => entry.date && entry.amount > 0 && entry.currency === activeTrendCurrency);
  }, [purchaseRequests, requestsError, activeTrendCurrency]);

  const spendSeries = useMemo(() => {
    if (datedRequestsForCurrency.length === 0) return [];
    const days = timeframe === '7D' ? 7 : timeframe === '30D' ? 30 : 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const inWindow = datedRequestsForCurrency
      .filter((entry) => entry.date >= cutoffIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    let running = 0;
    return inWindow.map((entry) => {
      running += entry.amount;
      return {
        label: entry.date,
        cumulative: running,
      };
    });
  }, [datedRequestsForCurrency, timeframe]);

  const latestWorkflow = workflows[0]?.response || null;
  const selectedAgent = ORCHESTRATOR_NODES.find((n) => n.id === selectedAgentId) || ORCHESTRATOR_NODES[0];

  const getAgentStatusText = (agentId) => {
    if (!latestWorkflow) return 'Standby — Ready for next evaluation';
    if (agentId === 'scout') {
      const count = latestWorkflow.vendor_research?.quotes?.length ?? 0;
      return `Evaluated ${count} supplier quote(s) • ${latestWorkflow.recommended_vendor || 'Discovery active'}`;
    }
    if (agentId === 'inventory') return latestWorkflow.inventory?.message || 'Checked warehouse stock levels';
    if (agentId === 'finance') {
      return latestWorkflow.finance?.budget?.status
        ? `Budget: ${latestWorkflow.finance.budget.status.replaceAll('_', ' ')}`
        : 'Cost & discrepancy check ready';
    }
    if (agentId === 'compliance') {
      return latestWorkflow.compliance?.overall_status
        ? `Policy: ${latestWorkflow.compliance.overall_status.replaceAll('_', ' ')}`
        : 'Policy guardrails active';
    }
    if (agentId === 'recovery') {
      const missing = latestWorkflow.missing_requirements?.length || 0;
      return missing > 0 ? `${missing} inline confirmation(s) requested` : 'No recovery blockers';
    }
    if (agentId === 'human') {
      return latestWorkflow.workflow_status === 'awaiting_human_approval'
        ? 'Paused for human approval sign-off'
        : 'Human-in-loop gate armed';
    }
    return 'Orchestrating';
  };

  const timelineEvents = useMemo(() => {
    const items = [];
    activityLogs.slice(0, 4).forEach((log) => {
      items.push({
        id: log.id,
        title: log.action,
        detail: log.details,
        meta: `${log.timestamp.slice(11, 16)} • ${log.actor}`,
        tone: log.severity === 'success' ? 'emerald' : log.severity === 'warning' ? 'rose' : 'violet',
      });
    });

    workflows.slice(0, 4).forEach((wf) => {
      const status = wf.status;
      const resp = wf.response || {};
      const title =
        status === 'mock_purchase_order_created'
          ? `Order Created for ${wf.requestId}`
          : status === 'awaiting_human_approval'
          ? `Ready for Review: ${wf.requestId}`
          : status === 'internal_inventory_available'
          ? `Stock Matched: ${wf.requestId}`
          : `Evaluated ${wf.requestId}`;

      items.push({
        id: wf.workflowId,
        title,
        detail: resp.recommended_vendor
          ? `Recommended ${resp.recommended_vendor}`
          : resp.rationale?.slice(0, 72) || WORKFLOW_STATUS_LABELS[status] || status,
        meta: `${wf.workflowId} • Orchestrator`,
        tone:
          status === 'mock_purchase_order_created' || status === 'internal_inventory_available'
            ? 'emerald'
            : status === 'specialist_failure' || status === 'approval_rejected'
            ? 'rose'
            : 'violet',
      });
    });

    return items.slice(0, 4);
  }, [activityLogs, workflows]);

  const handleQuickApprove = async (item) => {
    const reqId = item.response?.purchase_request_id || item.requestId;
    if (!reqId) return;
    setApprovingId(item.workflowId);
    setApprovalError('');
    try {
      await evaluateSavedRequest(reqId, 'approved', { workflowId: item.workflowId });
      appendLog({
        actor: 'Jordan Miller',
        actorType: 'user',
        action: `Approved Mock PO for ${reqId}`,
        target: item.workflowId,
        details: `Approved ${item.response?.recommended_vendor || 'recommended vendor'} from Mission Control.`,
        severity: 'success',
      });
      toast.success(`Approved Mock PO for ${reqId}.`);
      await Promise.all([loadWorkflows(), loadPurchaseRequests()]);
    } catch (err) {
      setApprovalError(err.message || 'Could not approve workflow.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleSyncAll = async () => {
    await refreshAll();
    toast.info('Synced dashboard telemetry with backend.');
  };

  return (
    <div className="space-y-5">
      {/* Command Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF] status-glow-teal" />
            PROCUREMENT INTELLIGENCE HUB
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">
            Procurement Overview
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Real-time supplier sourcing, INR budget telemetry, and multi-agent verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2DD4BF]/35 bg-[#2DD4BF]/[0.08] px-3.5 py-2 text-xs font-semibold text-[#2DD4BF] transition hover:bg-[#2DD4BF]/15"
          >
            <Zap className="h-3.5 w-3.5" />
            New Intake
          </Link>
          <button
            type="button"
            onClick={handleSyncAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-slate-400 ${requestsLoading || workflowsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/data-imports"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#06070A] transition hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Import Offers
          </Link>
          <Link
            to="/ai-workspace"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2DD4BF] to-[#14B8A6] px-4 py-2 text-xs font-bold text-[#06070A] shadow-[0_0_20px_rgba(45,212,191,0.22)] transition hover:brightness-110"
          >
            Open AI Workspace
          </Link>
        </div>
      </div>

      {requestsError && (
        <ErrorBanner
          title={requestsErrorStatus === 500 ? 'Purchase Requests API Returned HTTP 500' : 'Purchase Requests Unavailable'}
          message={requestsError}
          onRetry={() => loadPurchaseRequests()}
        />
      )}

      {/* Hero Showcase Card */}
      <div className="showcase-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="micro-label text-[#2DD4BF]">AUTONOMOUS SOURCING PIPELINE</span>
              <span className="rounded-md border border-[#A78BFA]/30 bg-[#A78BFA]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#A78BFA]">
                3-Step Human-in-Loop
              </span>
            </div>

            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              Evidence-Driven Autonomous Procurement
            </h2>

            <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
              Step through ProcurePilot&apos;s end-to-end sourcing lifecycle: warehouse stock verification, verified
              supplier offer discovery, landed-cost &amp; tax discrepancy checks, policy RAG citations, and mandatory
              human approval gating across{' '}
              <span className="text-white font-semibold">
                {requestsError ? 'unavailable PRs' : `${purchaseRequests.length} requests`}
              </span>{' '}
              and{' '}
              <span className="text-white font-semibold">
                {vendorsError ? 'unavailable suppliers' : `${vendors.length} suppliers`}
              </span>
              .
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 font-mono text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#2DD4BF]">✓</span> 7 Specialist Agents
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#2DD4BF]">✓</span> Inline Missing-Data Recovery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[#A78BFA]">✓</span> Supabase + pgvector Grounding
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <Link
              to="/ai-workspace"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2DD4BF] via-[#22D3EE] to-[#A78BFA] px-5 py-3 text-xs font-bold text-[#06070A] shadow-[0_0_28px_rgba(45,212,191,0.28)] transition hover:brightness-110 active:scale-95"
            >
              <span>Launch AI Command Center</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Crisp KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="group rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 transition-all hover:border-[#2DD4BF]/35">
          <div className="flex items-center justify-between">
            <p className="micro-label text-slate-400">TOTAL MANAGED SPEND</p>
            <CreditCard className="h-4 w-4 text-[#2DD4BF]/60 transition-colors group-hover:text-[#2DD4BF]" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-[26px]">
              {requestsLoading
                ? '…'
                : requestsError
                ? 'Unavailable'
                : kpis.spendByCurrency.length > 0
                ? formatCurrencyGroups(kpis.spendByCurrency, true)
                : '₹0'}
            </span>
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                requestsError
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : 'border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]'
              }`}
            >
              {requestsError ? `HTTP ${requestsErrorStatus || 'ERR'}` : `${purchaseRequests.length} PRs`}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            {kpis.spendByCurrency.length > 1
              ? 'Grouped by original PR currency (no FX conversion)'
              : 'Estimated total across saved requisitions'}
          </p>
        </div>

        <div className="group rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 transition-all hover:border-[#A78BFA]/35">
          <div className="flex items-center justify-between">
            <p className="micro-label text-slate-400">AI SAVINGS YIELD</p>
            <Sparkles className="h-4 w-4 text-[#A78BFA]/60 transition-colors group-hover:text-[#A78BFA]" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-[26px]">
              {workflowsLoading
                ? '…'
                : workflowsError
                ? 'Unavailable'
                : kpis.savingsByCurrency.length > 0
                ? formatCurrencyGroups(kpis.savingsByCurrency, true)
                : 'No spread yet'}
            </span>
            {kpis.singleCurrencySavingsPct !== null && (
              <span className="rounded border border-[#A78BFA]/25 bg-[#A78BFA]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#A78BFA]">
                {kpis.singleCurrencySavingsPct}% opt
              </span>
            )}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            {workflowsError
              ? 'Workflow telemetry unavailable'
              : 'Spread vs. highest same-currency bid in evaluated runs'}
          </p>
        </div>

        <div className="group rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 transition-all hover:border-sky-400/35">
          <div className="flex items-center justify-between">
            <p className="micro-label text-slate-400">ORCHESTRATOR SCOPE</p>
            <Bot className="h-4 w-4 text-sky-400/60 transition-colors group-hover:text-sky-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-[26px]">
              {workflowsLoading ? '…' : workflowsError ? 'Unavailable' : `${workflows.length} Runs`}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {vendorsError ? 'Vendors N/A' : `${vendors.length} Vendors`} ·{' '}
              {inventoryError ? 'SKUs N/A' : `${inventory.length} SKUs`}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            {workflowsError ? 'Workflow history offline' : `${kpis.activeWorkflowsCount} workflow(s) awaiting action`}
          </p>
        </div>

        <div className="group rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 transition-all hover:border-emerald-400/35">
          <div className="flex items-center justify-between">
            <p className="micro-label text-slate-400">BUDGET COMPLIANCE</p>
            <PieChart className="h-4 w-4 text-emerald-400/60 transition-colors group-hover:text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-[26px]">
              {workflowsLoading
                ? '…'
                : workflowsError
                ? 'Unavailable'
                : kpis.budgetCompliancePct === null
                ? 'No audits'
                : `${kpis.budgetCompliancePct}%`}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {kpis.budgetAuditsCount > 0
                ? `${kpis.withinBudgetCount}/${kpis.budgetAuditsCount} within cap`
                : 'Awaiting finance audit'}
            </span>
          </div>
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {kpis.budgetCompliancePct !== null && (
              <div
                className="h-full rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.45)] transition-all duration-500"
                style={{ width: `${Math.max(4, kpis.budgetCompliancePct)}%` }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Spending Intelligence (Recharts) & AI Agent Orchestration Topology Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0D0F14] lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
            <div>
              <p className="micro-label text-[#2DD4BF]">SPEND TELEMETRY</p>
              <h2 className="mt-0.5 text-sm font-bold text-white">Spending Intelligence</h2>
              <p className="text-[11px] text-slate-500">
                Cumulative requisition spend in {activeTrendCurrency} ({quotations.length} supplier quotes)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {availableCurrencies.length > 1 && (
                <div className="flex gap-1 rounded-lg border border-white/[0.08] bg-[#06070A] p-1">
                  {availableCurrencies.map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setSelectedCurrency(curr)}
                      className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold transition ${
                        activeTrendCurrency === curr
                          ? 'bg-[#A78BFA]/20 text-[#A78BFA]'
                          : 'text-slate-500 hover:text-white'
                      }`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-1 rounded-lg border border-white/[0.08] bg-[#06070A] p-1">
                {['7D', '30D', '90D'].map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                      timeframe === tf
                        ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]'
                        : 'text-slate-500 hover:text-white'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {requestsError ? (
              <div className="flex h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-rose-500/30 bg-rose-500/[0.05] px-4 text-center">
                <AlertTriangle className="h-5 w-5 text-rose-400" />
                <p className="mt-2 text-xs font-semibold text-rose-200">Spend telemetry unavailable</p>
                <p className="mt-1 max-w-md text-[11px] text-rose-300/80">{requestsError}</p>
                <button
                  type="button"
                  onClick={() => loadPurchaseRequests()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-[#06070A] px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            ) : datedRequestsForCurrency.length === 0 && purchaseRequests.length > 0 ? (
              <div className="flex h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-[#06070A] px-4 text-center">
                <p className="text-xs font-semibold text-slate-200">Historical spend timeline unavailable</p>
                <p className="mt-1 max-w-md text-[11px] text-slate-400">
                  The backend /api/requests payload does not expose request creation timestamps yet. Current totals by currency:{' '}
                  <span className="font-mono font-semibold text-[#2DD4BF]">
                    {formatCurrencyGroups(kpis.spendByCurrency, false)}
                  </span>
                  .
                </p>
              </div>
            ) : spendSeries.length === 0 ? (
              <div className="flex h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-[#06070A] px-4 text-center">
                <p className="text-xs font-semibold text-slate-300">No requisition spend in this window</p>
                <Link to="/requests/new" className="mt-2 text-xs font-semibold text-[#2DD4BF] hover:underline">
                  Create a purchase request →
                </Link>
              </div>
            ) : (
              <Suspense fallback={<div className="h-[210px] animate-pulse rounded-xl bg-white/[0.04]" />}>
                <SpendTrendChart data={spendSeries} currency={activeTrendCurrency} />
              </Suspense>
            )}
          </div>
        </div>

        {/* AI Agent Orchestration Graph Preview */}
        <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <p className="micro-label text-[#A78BFA]">MULTI-AGENT TOPOLOGY</p>
              <h2 className="mt-0.5 text-sm font-bold text-white">AI Agent Orchestration</h2>
            </div>
            <Link
              to="/ai-workspace"
              className="rounded border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2DD4BF] hover:bg-[#2DD4BF]/20"
            >
              {workflows.length > 0 ? 'LIVE GRAPH' : 'OPEN GRAPH'}
            </Link>
          </div>

          <div className="relative flex min-h-[225px] flex-1 items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 220">
              <line x1="150" y1="110" x2="65" y2="48" stroke="#2DD4BF" strokeOpacity="0.35" className="workflow-line" strokeWidth="1.2" />
              <line x1="150" y1="110" x2="235" y2="48" stroke="#2DD4BF" strokeOpacity="0.35" className="workflow-line" strokeWidth="1.2" />
              <line x1="150" y1="110" x2="150" y2="34" stroke="#2DD4BF" strokeOpacity="0.35" className="workflow-line" strokeWidth="1.2" />
              <line x1="150" y1="110" x2="65" y2="172" stroke="#A78BFA" strokeOpacity="0.35" className="workflow-line" strokeWidth="1.2" />
              <line x1="150" y1="110" x2="235" y2="172" stroke="#2DD4BF" strokeOpacity="0.35" className="workflow-line" strokeWidth="1.2" />
              <line x1="150" y1="110" x2="150" y2="186" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.2" />
            </svg>

            <Link
              to="/ai-workspace"
              className="z-10 flex h-14 w-16 flex-col items-center justify-center rounded-xl border border-[#2DD4BF]/70 bg-[#2DD4BF]/12 shadow-[0_0_24px_rgba(45,212,191,0.22)] transition hover:scale-105"
              title="Open AI Evaluation Workspace"
            >
              <Cpu className="h-4 w-4 text-[#2DD4BF]" />
              <span className="mt-1 font-mono text-[7px] font-bold tracking-wider text-white">ORCHESTRATOR</span>
            </Link>

            {ORCHESTRATOR_NODES.map((node) => {
              const Icon = node.icon;
              const isSelected = selectedAgentId === node.id;
              const ringClass =
                node.color === 'violet'
                  ? 'border-[#A78BFA]/45 text-[#A78BFA]'
                  : node.color === 'amber'
                  ? 'border-amber-400/45 text-amber-400'
                  : node.color === 'emerald'
                  ? 'border-emerald-400/45 text-emerald-400'
                  : 'border-[#2DD4BF]/45 text-[#2DD4BF]';

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedAgentId(node.id)}
                  className={`absolute ${node.position} z-10 flex flex-col items-center focus:outline-none`}
                  title={node.role}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full border bg-[#06070A] transition ${ringClass} ${
                      isSelected ? 'scale-110 ring-2 ring-[#2DD4BF]/60' : 'hover:scale-105'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className={`mt-1 text-[8px] font-semibold ${isSelected ? 'text-[#2DD4BF]' : 'text-slate-400'}`}>
                    {node.short}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#06070A] p-3">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="font-semibold text-white">{selectedAgent.name}</span>
              <span className="font-mono text-[#2DD4BF]">{selectedAgent.short} · Orchestrator Node</span>
            </div>
            <p className="mt-1 truncate text-[10px] text-slate-400">{getAgentStatusText(selectedAgent.id)}</p>
          </div>
        </div>
      </div>

      {/* Secondary Data Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0F14] lg:col-span-2">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
            <div>
              <p className="micro-label text-[#A78BFA]">EXECUTION QUEUE</p>
              <h2 className="mt-0.5 text-sm font-bold text-white">Active AI Workflows</h2>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {workflowsError ? 'Unavailable' : `${kpis.activeWorkflowsCount} Processing`}
              </span>
              <Link to="/analytics" className="text-xs font-semibold text-[#2DD4BF] hover:underline">
                Monitor All
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            {workflowsError ? (
              <div className="p-5">
                <ErrorBanner title="Workflow history unavailable" message={workflowsError} onRetry={loadWorkflows} />
              </div>
            ) : workflows.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-400">
                {workflowsLoading ? (
                  'Loading agent workflow evaluations…'
                ) : (
                  <>
                    No saved AI evaluations yet.{' '}
                    <Link to="/ai-workspace" className="font-semibold text-[#2DD4BF] hover:underline">
                      Open AI Workspace to evaluate a request →
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#06070A]/50 font-mono text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    <th className="px-5 py-3">Workflow ID</th>
                    <th className="px-5 py-3">Orchestrator Activity</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Agents</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {workflows.slice(0, 4).map((wf) => {
                    const resp = wf.response || {};
                    const label = WORKFLOW_STATUS_LABELS[wf.status] || wf.status?.replaceAll('_', ' ');
                    const badgeVariant =
                      wf.status === 'mock_purchase_order_created' || wf.status === 'internal_inventory_available'
                        ? 'teal'
                        : wf.status === 'awaiting_human_approval'
                        ? 'amber'
                        : wf.status === 'specialist_failure' || wf.status === 'approval_rejected'
                        ? 'rose'
                        : 'sky';

                    return (
                      <tr
                        key={wf.workflowId}
                        onClick={() => navigate(`/ai-workspace?request=${encodeURIComponent(wf.requestId)}`)}
                        className="group cursor-pointer transition-colors hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-3 font-mono text-xs text-[#2DD4BF]">{wf.workflowId}</td>
                        <td className="px-5 py-3">
                          <p className="text-xs font-semibold text-white">
                            {resp.request_details?.item_description || wf.requestId}
                          </p>
                          <p className="line-clamp-1 text-[10px] text-slate-500">
                            {resp.recommended_vendor
                              ? `Recommended: ${resp.recommended_vendor}`
                              : resp.rationale || `Request ${wf.requestId}`}
                          </p>
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant={badgeVariant} dot>
                            {label}
                          </Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex -space-x-1.5">
                            <div
                              className="flex h-6 w-6 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#A78BFA]/15 text-[#A78BFA]"
                              title="Vendor Scout"
                            >
                              <Search className="h-3 w-3" />
                            </div>
                            <div
                              className="flex h-6 w-6 items-center justify-center rounded-full border border-[#2DD4BF]/40 bg-[#2DD4BF]/15 text-[#2DD4BF]"
                              title="Procurement Orchestrator"
                            >
                              <Cpu className="h-3 w-3" />
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            to={`/ai-workspace?request=${encodeURIComponent(wf.requestId)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-slate-500 transition-colors group-hover:text-[#2DD4BF]"
                            title="Open evaluation"
                          >
                            <LayoutTemplate className="inline h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Recent Purchase Requests */}
          <div className="mt-auto flex items-center justify-between border-b border-t border-white/[0.07] px-5 py-3.5">
            <h2 className="text-sm font-bold text-white">Recent Purchase Requests</h2>
            <Link to="/requests" className="text-xs font-semibold text-[#2DD4BF] hover:underline">
              {requestsError ? 'Open Registry' : `View All (${purchaseRequests.length})`}
            </Link>
          </div>
          <div className="overflow-x-auto">
            {requestsError ? (
              <div className="p-5">
                <ErrorBanner title="Purchase requests unavailable" message={requestsError} onRetry={() => loadPurchaseRequests()} />
              </div>
            ) : purchaseRequests.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-400">
                {requestsLoading ? (
                  'Loading purchase requests…'
                ) : (
                  <>
                    No purchase requests saved yet.{' '}
                    <Link to="/requests/new" className="font-semibold text-[#2DD4BF] hover:underline">
                      Create your first request →
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#06070A]/50 font-mono text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    <th className="px-5 py-3">PR ID</th>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {purchaseRequests.slice(0, 5).map((req) => (
                    <tr
                      key={req._id || req.requestId}
                      onClick={() => setSelectedRequestId(getRequestKey(req))}
                      className="cursor-pointer text-xs transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3 font-mono text-slate-400">{req.requestId}</td>
                      <td className="px-5 py-3 font-medium text-white">
                        {req.title || req.itemName}
                        <span className="ml-2 font-mono text-[10px] text-slate-500">×{req.quantity}</span>
                      </td>
                      <td className="px-5 py-3 text-slate-400">{req.department}</td>
                      <td className="px-5 py-3 font-semibold text-white tabular-nums">
                        {formatCurrency(req.estimatedTotalCost, false, req.currency || 'INR')}
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={getStatusVariant(req.status)} dot>
                          {req.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right Col: Pending Approvals + Recent Execution */}
        <div className="flex flex-col space-y-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="micro-label text-amber-400">APPROVAL GATE</p>
                <h2 className="mt-0.5 text-sm font-bold text-white">Pending Approvals</h2>
              </div>
              <Link to="/approvals" className="text-xs font-semibold text-[#2DD4BF] hover:underline">
                Queue ({workflowsError ? '—' : pendingApprovals.length})
              </Link>
            </div>

            {approvalError && (
              <p className="mb-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
                {approvalError}
              </p>
            )}

            {pendingApprovals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#06070A] p-5 text-center text-xs text-slate-500">
                {workflowsError ? 'Approvals queue unavailable while workflow API is offline.' : 'No workflows awaiting human approval right now.'}
              </div>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.slice(0, 3).map((item) => {
                  const resp = item.response || {};
                  const estCost = resp.request_details?.budget_amount;
                  const curr = resp.request_details?.currency || 'INR';
                  const isBusy = approvingId === item.workflowId;

                  return (
                    <div key={item.workflowId} className="rounded-xl border border-white/[0.08] bg-[#06070A] p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-400">
                          Human Gate
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">{item.requestId}</span>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-white">
                        {resp.request_details?.item_description || item.requestId}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] text-slate-400">
                          {estCost ? formatCurrency(estCost, true, curr) : 'Evaluated'} •{' '}
                          {resp.recommended_vendor || 'Vendor TBD'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Link
                            to={`/ai-workspace?request=${encodeURIComponent(item.requestId)}`}
                            className="rounded-lg border border-white/[0.1] bg-[#0D0F14] px-2 py-1 text-[10px] font-bold text-white hover:border-white/25"
                          >
                            Review
                          </Link>
                          {resp.recommended_vendor && (
                            <button
                              type="button"
                              disabled={Boolean(approvingId)}
                              onClick={() => handleQuickApprove(item)}
                              className="rounded-lg bg-[#2DD4BF] px-2 py-1 text-[10px] font-bold text-[#06070A] hover:bg-[#5EEAD4] disabled:opacity-50"
                            >
                              {isBusy ? 'Saving…' : 'Approve'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex-1 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="micro-label text-[#2DD4BF]">TELEMETRY FEED</p>
                <h2 className="mt-0.5 text-sm font-bold text-white">Recent Execution</h2>
              </div>
              <Link to="/activity-logs" className="text-xs font-semibold text-[#2DD4BF] hover:underline">
                Full Log
              </Link>
            </div>

            {timelineEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#06070A] p-5 text-center text-xs text-slate-500">
                No execution events recorded yet. Run an evaluation or create a request to populate the feed.
              </div>
            ) : (
              <div className="relative space-y-4">
                <div className="absolute bottom-2 left-[11px] top-2 w-px bg-white/[0.08]" />
                {timelineEvents.map((evt) => {
                  const toneClasses =
                    evt.tone === 'emerald'
                      ? 'bg-emerald-400/15 border-emerald-400/35 text-emerald-400'
                      : evt.tone === 'rose'
                      ? 'bg-rose-400/15 border-rose-400/35 text-rose-400'
                      : 'bg-[#A78BFA]/15 border-[#A78BFA]/35 text-[#A78BFA]';

                  const Icon =
                    evt.tone === 'emerald'
                      ? CheckCircle2
                      : evt.tone === 'rose'
                      ? AlertTriangle
                      : GitBranch;

                  return (
                    <div key={evt.id} className="relative pl-8">
                      <div
                        className={`absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border ${toneClasses}`}
                      >
                        <Icon className="h-3 w-3" />
                      </div>
                      <p className="text-xs font-semibold text-white">{evt.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-400">{evt.detail}</p>
                      <p className="mt-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        {evt.meta}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <RequestDetailModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
