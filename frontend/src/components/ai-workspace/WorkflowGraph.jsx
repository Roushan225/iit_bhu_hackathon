import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Boxes,
  CircleDollarSign,
  Cpu,
  LifeBuoy,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDialogFocus } from '../../hooks/useDialogFocus';

const STATUS_STYLE = {
  idle: {
    border: 'border-white/[0.12]',
    bg: 'bg-[#0B0D12]',
    iconWrap: 'border-white/[0.1] bg-[#06070A] text-slate-400',
    pill: 'border-white/[0.1] bg-white/[0.04] text-slate-400',
    minimap: '#475569',
  },
  running: {
    border: 'border-sky-400/65 shadow-[0_0_24px_rgba(56,189,248,0.2)]',
    bg: 'bg-[#091018]',
    iconWrap: 'border-sky-400/40 bg-sky-400/15 text-sky-400 animate-pulse',
    pill: 'border-sky-400/40 bg-sky-400/15 text-sky-300',
    minimap: '#38BDF8',
  },
  completed: {
    border: 'border-[#2DD4BF]/55 shadow-[0_0_24px_rgba(45,212,191,0.14)]',
    bg: 'bg-[#0B0F14]',
    iconWrap: 'border-[#2DD4BF]/35 bg-[#2DD4BF]/12 text-[#2DD4BF]',
    pill: 'border-[#2DD4BF]/30 bg-[#2DD4BF]/12 text-[#2DD4BF]',
    minimap: '#2DD4BF',
  },
  recovery: {
    border: 'border-[#A78BFA]/60 shadow-[0_0_24px_rgba(167,139,250,0.18)]',
    bg: 'bg-[#0D0C16]',
    iconWrap: 'border-[#A78BFA]/40 bg-[#A78BFA]/15 text-[#A78BFA]',
    pill: 'border-[#A78BFA]/35 bg-[#A78BFA]/15 text-[#A78BFA]',
    minimap: '#A78BFA',
  },
  blocked: {
    border: 'border-amber-400/55 shadow-[0_0_24px_rgba(251,191,36,0.12)]',
    bg: 'bg-[#120F0A]',
    iconWrap: 'border-amber-400/35 bg-amber-400/12 text-amber-400',
    pill: 'border-amber-400/35 bg-amber-400/12 text-amber-300',
    minimap: '#FBBF24',
  },
  approval: {
    border: 'border-amber-400/70 shadow-[0_0_26px_rgba(251,191,36,0.2)]',
    bg: 'bg-[#141009]',
    iconWrap: 'border-amber-400/45 bg-amber-400/15 text-amber-300',
    pill: 'border-amber-400/45 bg-amber-400/15 text-amber-200',
    minimap: '#F59E0B',
  },
  failed: {
    border: 'border-rose-500/60 shadow-[0_0_24px_rgba(244,63,94,0.16)]',
    bg: 'bg-[#140B0E]',
    iconWrap: 'border-rose-500/35 bg-rose-500/12 text-rose-400',
    pill: 'border-rose-500/35 bg-rose-500/12 text-rose-300',
    minimap: '#FB7185',
  },
};

const ICON_MAP = {
  orchestrator: Cpu,
  inventory: Boxes,
  vendor_research: Store,
  finance: CircleDollarSign,
  compliance: ShieldCheck,
  recovery: LifeBuoy,
  human_approval: UserCheck,
};

const AgentNode = memo(function AgentNode({ data, selected }) {
  const Icon = ICON_MAP[data.id] || Cpu;
  const style = STATUS_STYLE[data.state] || STATUS_STYLE.idle;

  return (
    <div
      className={cn(
        'w-[254px] rounded-2xl border px-3.5 py-3 text-left transition-all duration-150',
        style.border,
        style.bg,
        selected && 'ring-2 ring-[#2DD4BF] ring-offset-2 ring-offset-[#06070A]'
      )}
    >
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-[#06070A] !bg-[#2DD4BF]"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-[#06070A] !bg-[#A78BFA]"
      />
      <Handle
        id="bottom-target"
        type="target"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-[#06070A] !bg-[#A78BFA]"
      />
      <Handle
        id="bottom-source"
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !border-[#06070A] !bg-[#A78BFA]"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', style.iconWrap)}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-xs font-bold leading-snug text-white">{data.label}</p>
            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">{data.stage}</p>
          </div>
        </div>
        <span
          className={cn(
            'shrink-0 whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase',
            style.pill
          )}
        >
          {data.statusLabel}
        </span>
      </div>

      <p className="mt-2.5 line-clamp-2 text-[11px] leading-snug text-slate-300">{data.summary}</p>
    </div>
  );
});

const nodeTypes = { agentNode: AgentNode };

export function buildAgentTopology(result, working = false) {
  const hasRun = Boolean(result);
  const invStatus = result?.inventory?.status;
  const quotesCount = result?.vendor_research?.quotes?.length ?? 0;
  const pendingCount = result?.pending_candidates?.length ?? 0;
  const missingReqs = result?.missing_requirements || [];
  const hasRecovery =
    hasRun &&
    (missingReqs.length > 0 ||
      pendingCount > 0 ||
      result.workflow_status === 'awaiting_supplier_quotes' ||
      result.workflow_status === 'clarification_required');

  const isFailed = result?.workflow_status === 'specialist_failure';

  const orchState = working
    ? 'running'
    : !hasRun
    ? 'idle'
    : isFailed
    ? 'failed'
    : result?.intake_status === 'clarification_required'
    ? 'blocked'
    : 'completed';

  const invState = working
    ? 'running'
    : !hasRun
    ? 'idle'
    : invStatus === 'sufficient'
    ? 'completed'
    : invStatus === 'partial' || invStatus === 'unavailable' || invStatus === 'item_mismatch'
    ? 'blocked'
    : invStatus
    ? 'completed'
    : 'idle';

  const vendorState = working
    ? 'running'
    : !hasRun
    ? 'idle'
    : result?.workflow_status === 'internal_inventory_available'
    ? 'idle'
    : quotesCount >= 2
    ? 'completed'
    : quotesCount > 0 || pendingCount > 0 || missingReqs.includes('supplier_quotes')
    ? 'blocked'
    : isFailed
    ? 'failed'
    : 'idle';

  const financeState = working
    ? 'running'
    : !hasRun
    ? 'idle'
    : result?.finance?.budget?.status === 'within_budget'
    ? 'completed'
    : result?.finance?.budget?.status === 'over_budget'
    ? 'failed'
    : result?.finance
    ? 'blocked'
    : 'idle';

  const complianceState = working
    ? 'running'
    : !hasRun
    ? 'idle'
    : result?.compliance?.overall_status === 'compliant'
    ? 'completed'
    : result?.compliance?.overall_status === 'non_compliant'
    ? 'failed'
    : result?.compliance
    ? 'blocked'
    : 'idle';

  const recoveryState = working
    ? 'idle'
    : !hasRun
    ? 'idle'
    : hasRecovery
    ? 'recovery'
    : 'completed';

  const gateState = working
    ? 'idle'
    : !hasRun
    ? 'idle'
    : result?.workflow_status === 'mock_purchase_order_created'
    ? 'completed'
    : result?.workflow_status === 'approval_rejected'
    ? 'failed'
    : result?.workflow_status === 'awaiting_human_approval'
    ? 'approval'
    : hasRecovery
    ? 'blocked'
    : 'idle';

  const nodes = [
    {
      id: 'orchestrator',
      type: 'agentNode',
      position: { x: 20, y: 150 },
      data: {
        id: 'orchestrator',
        label: 'Procurement Orchestrator',
        stage: 'Stage 1 · Intake',
        state: orchState,
        statusLabel: working
          ? 'Running'
          : !hasRun
          ? 'Idle'
          : isFailed
          ? 'Failed'
          : result.intake_status === 'ready'
          ? 'Ready'
          : 'Clarify',
        summary: working
          ? 'Coordinating specialist agents and querying backend state…'
          : !hasRun
          ? 'Standby. Select a purchase request or run evaluation to inspect orchestration.'
          : result.rationale || `Coordinating ${result.purchase_request_id}`,
      },
    },
    {
      id: 'inventory',
      type: 'agentNode',
      position: { x: 345, y: 20 },
      data: {
        id: 'inventory',
        label: 'Inventory Sage',
        stage: 'Stage 2 · Stock',
        state: invState,
        statusLabel: working ? 'Checking' : !hasRun ? 'Idle' : invStatus || 'Checked',
        summary: working
          ? 'Inspecting warehouse stock and unreserved quantities…'
          : !hasRun
          ? 'Verifies warehouse on-hand & unreserved stock before external sourcing.'
          : result.inventory?.message || 'Stock check complete.',
      },
    },
    {
      id: 'vendor_research',
      type: 'agentNode',
      position: { x: 345, y: 245 },
      data: {
        id: 'vendor_research',
        label: 'Vendor Scout',
        stage: 'Stage 3 · Sourcing',
        state: vendorState,
        statusLabel: working
          ? 'Sourcing'
          : !hasRun
          ? 'Idle'
          : result?.workflow_status === 'internal_inventory_available'
          ? 'Bypassed'
          : `${quotesCount} Quote${quotesCount === 1 ? '' : 's'}`,
        summary: working
          ? 'Discovering registered suppliers and catalogue offers…'
          : !hasRun
          ? 'Discovers registered suppliers, active catalogue offers, and historical orders.'
          : result?.workflow_status === 'internal_inventory_available'
          ? 'External sourcing not required; warehouse stock covers demand.'
          : quotesCount > 0
          ? `Shortlisted ${quotesCount} quote(s). Lowest: ${result.vendor_research?.lowest_cost_vendor || 'N/A'}`
          : pendingCount > 0
          ? `${pendingCount} candidate offer(s) require confirmation.`
          : 'Awaiting verified supplier offers.',
      },
    },
    {
      id: 'finance',
      type: 'agentNode',
      position: { x: 670, y: 20 },
      data: {
        id: 'finance',
        label: 'Finance Guard',
        stage: 'Stage 4 · Audit',
        state: financeState,
        statusLabel: working
          ? 'Auditing'
          : !hasRun
          ? 'Idle'
          : result.finance?.budget?.status?.replaceAll('_', ' ') || 'Standby',
        summary: working
          ? 'Verifying line-item totals and budget headroom…'
          : !hasRun
          ? 'Audits unit price, tax, shipping totals, and remaining budget ceiling.'
          : result.finance
          ? `Lowest landed cost: ${result.finance.lowest_cost_vendor || 'Evaluated'}`
          : 'Awaiting verified quotes for financial audit.',
      },
    },
    {
      id: 'compliance',
      type: 'agentNode',
      position: { x: 670, y: 215 },
      data: {
        id: 'compliance',
        label: 'Compliance Sentinel',
        stage: 'Stage 5 · Policy RAG',
        state: complianceState,
        statusLabel: working
          ? 'Auditing'
          : !hasRun
          ? 'Idle'
          : result.compliance?.overall_status?.replaceAll('_', ' ') || 'Standby',
        summary: working
          ? 'Validating multi-quote rules and retrieving RAG citations…'
          : !hasRun
          ? 'Validates multi-quote policy rules and cites RAG policy evidence chunks.'
          : result.compliance
          ? `${result.compliance.findings?.length || 0} policy check(s) recorded.`
          : 'Awaiting quotes for compliance verification.',
      },
    },
    {
      id: 'recovery',
      type: 'agentNode',
      position: { x: 670, y: 410 },
      data: {
        id: 'recovery',
        label: 'Recovery Handler',
        stage: 'Inline Recovery',
        state: recoveryState,
        statusLabel: working ? 'Standby' : !hasRun ? 'Idle' : hasRecovery ? 'Action Needed' : 'Clear',
        summary: !hasRun
          ? 'Prompts inline for missing stock counts or supplier terms and auto-resumes.'
          : hasRecovery
          ? `Missing: ${missingReqs.join(', ') || `${pendingCount} candidate offer(s)`}`
          : 'All required stock & supplier inputs verified.',
      },
    },
    {
      id: 'human_approval',
      type: 'agentNode',
      position: { x: 995, y: 135 },
      data: {
        id: 'human_approval',
        label: 'Human Approval Gate',
        stage: 'Stage 6 · Sign-off',
        state: gateState,
        statusLabel: !hasRun
          ? 'Idle'
          : result.workflow_status === 'mock_purchase_order_created'
          ? 'PO Issued'
          : result.workflow_status === 'approval_rejected'
          ? 'Rejected'
          : result.workflow_status === 'awaiting_human_approval'
          ? 'Pending Gate'
          : hasRecovery
          ? 'Blocked'
          : 'Gated',
        summary: !hasRun
          ? 'Enforces human-in-the-loop approval before mock purchase order issuance.'
          : result.mock_purchase_order
          ? `Issued simulated ${result.mock_purchase_order.order_id} to ${result.mock_purchase_order.vendor_name}`
          : result.approval?.message || 'Awaiting specialist completion.',
      },
    },
  ];

  const makeEdge = (
    id,
    source,
    target,
    {
      sourceHandle = 'right',
      targetHandle = 'left',
      active = false,
      color = '#2DD4BF',
      dashed = false,
      label = '',
      type = 'smoothstep',
    } = {}
  ) => ({
    id,
    source,
    target,
    sourceHandle,
    targetHandle,
    type,
    animated: active,
    label: label || undefined,
    labelStyle: label ? { fill: '#cbd5e1', fontSize: 10, fontWeight: 600, fontFamily: 'JetBrains Mono' } : undefined,
    labelBgStyle: label
      ? { fill: '#06070A', fillOpacity: 0.95, stroke: 'rgba(167,139,250,0.35)', strokeWidth: 1 }
      : undefined,
    labelBgPadding: label ? [6, 3] : undefined,
    labelBgBorderRadius: label ? 6 : undefined,
    style: {
      stroke: active ? color : 'rgba(148, 163, 184, 0.28)',
      strokeWidth: active ? 2.2 : 1.4,
      strokeDasharray: dashed ? '5 4' : undefined,
    },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: active ? color : 'rgba(148, 163, 184, 0.45)',
      width: 16,
      height: 16,
    },
  });

  const edges = [
    makeEdge('e-orch-inv', 'orchestrator', 'inventory', { active: working || hasRun, color: '#2DD4BF' }),
    makeEdge('e-orch-ven', 'orchestrator', 'vendor_research', { active: working || hasRun, color: '#A78BFA' }),
    makeEdge('e-inv-fin', 'inventory', 'finance', {
      active: Boolean(result?.finance),
      color: '#2DD4BF',
    }),
    makeEdge('e-ven-fin', 'vendor_research', 'finance', {
      active: Boolean(result?.finance),
      color: '#2DD4BF',
    }),
    makeEdge('e-ven-comp', 'vendor_research', 'compliance', {
      active: Boolean(result?.compliance),
      color: '#A78BFA',
    }),
    makeEdge('e-inv-rec', 'inventory', 'recovery', {
      active: hasRecovery && missingReqs.includes('inventory_confirmation'),
      color: '#FBBF24',
      dashed: true,
    }),
    makeEdge('e-ven-rec', 'vendor_research', 'recovery', {
      active: hasRecovery && (missingReqs.includes('supplier_quotes') || pendingCount > 0),
      color: '#A78BFA',
      dashed: true,
    }),
    makeEdge('e-rec-orch', 'recovery', 'orchestrator', {
      sourceHandle: 'bottom-source',
      targetHandle: 'bottom-target',
      active: hasRecovery,
      color: '#A78BFA',
      dashed: true,
      label: 'auto-resume',
    }),
    makeEdge('e-fin-gate', 'finance', 'human_approval', {
      active: gateState === 'approval' || gateState === 'completed',
      color: '#2DD4BF',
    }),
    makeEdge('e-comp-gate', 'compliance', 'human_approval', {
      active: gateState === 'approval' || gateState === 'completed',
      color: '#2DD4BF',
    }),
  ];

  return { nodes, edges };
}

function FlowCanvas({ nodes, edges, onSelectAgent, fitTrigger, showMinimap }) {
  const { fitView } = useReactFlow();
  const canvasHostRef = useRef(null);
  const lastSizeRef = useRef({ width: 0, height: 0 });

  const handleResetView = useCallback(() => {
    fitView({ padding: 0.16, duration: 240 });
  }, [fitView]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      fitView({ padding: 0.16, duration: 240 });
    });
    return () => window.cancelAnimationFrame(id);
  }, [fitView, fitTrigger]);

  useEffect(() => {
    const el = canvasHostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let rafId = null;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const widthDelta = Math.abs(rect.width - lastSizeRef.current.width);
      const heightDelta = Math.abs(rect.height - lastSizeRef.current.height);
      if (widthDelta <= 2 && heightDelta <= 2) return;
      lastSizeRef.current = { width: rect.width, height: rect.height };
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        fitView({ padding: 0.16, duration: 150 });
      });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [fitView]);

  return (
    <div ref={canvasHostRef} className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelectAgent?.(node.id)}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.35}
        maxZoom={1.7}
        proOptions={{ hideAttribution: true }}
        colorMode="dark"
      >
        <Background color="rgba(255,255,255,0.06)" gap={22} size={1} />
        <Controls showInteractive={false} />
        {showMinimap && (
          <MiniMap
            pannable
            zoomable
            position="bottom-left"
            style={{ marginLeft: 52 }}
            nodeColor={(n) => STATUS_STYLE[n.data?.state]?.minimap || '#475569'}
            maskColor="rgba(6, 7, 10, 0.72)"
          />
        )}
      </ReactFlow>

      <button
        type="button"
        onClick={handleResetView}
        title="Reset topology zoom & center"
        className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0D0F14]/90 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-slate-300 backdrop-blur transition hover:border-[#2DD4BF]/40 hover:text-white"
      >
        <RotateCcw className="h-3 w-3 text-[#2DD4BF]" />
        Reset View
      </button>
    </div>
  );
}

export default function WorkflowGraph({ result, working = false, selectedAgentId, onSelectAgent }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);
  const fullscreenRef = useRef(null);

  const { nodes: rawNodes, edges } = useMemo(() => buildAgentTopology(result, working), [result, working]);
  const nodes = useMemo(
    () =>
      rawNodes.map((n) => ({
        ...n,
        selected: n.id === selectedAgentId,
      })),
    [rawNodes, selectedAgentId]
  );

  useDialogFocus({
    isOpen: isFullscreen,
    containerRef: fullscreenRef,
    onClose: () => setIsFullscreen(false),
    enabled: isFullscreen,
  });

  const fitTrigger = `${result?.workflow_run_id || 'idle'}-${result?.workflow_status || 'none'}-${working}-${isFullscreen}`;

  return (
    <div
      ref={isFullscreen ? fullscreenRef : undefined}
      tabIndex={isFullscreen ? -1 : undefined}
      className={cn(
        'overflow-hidden border border-white/[0.08] bg-[#07090D] focus:outline-none',
        isFullscreen ? 'fixed inset-2 z-50 flex flex-col rounded-2xl shadow-[0_32px_100px_rgba(0,0,0,0.92)] sm:inset-3' : 'rounded-2xl'
      )}
      role={isFullscreen ? 'dialog' : undefined}
      aria-modal={isFullscreen ? 'true' : undefined}
      aria-label={isFullscreen ? 'Fullscreen Multi-Agent Orchestration Graph' : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0B0D12] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              working ? 'bg-sky-400 animate-pulse' : 'bg-[#2DD4BF] status-glow-teal'
            )}
          />
          <span className="micro-label text-white">MULTI-AGENT ORCHESTRATION GRAPH</span>
          <span className="rounded border border-white/[0.08] bg-[#06070A] px-2 py-0.5 font-mono text-[9px] text-slate-300">
            {working
              ? 'Executing Agents…'
              : result
              ? `Run ${result.workflow_run_id || result.purchase_request_id}`
              : 'Idle Topology'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] text-slate-400">
          <div className="hidden flex-wrap items-center gap-2.5 sm:flex">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2DD4BF]" /> Done
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-400" /> Running
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#A78BFA]" /> Recovery
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> Blocked / Gate
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-400" /> Failed
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowMinimap((prev) => !prev)}
            aria-pressed={showMinimap}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition',
              showMinimap
                ? 'border-[#2DD4BF]/40 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                : 'border-white/[0.09] bg-[#06070A] text-slate-300 hover:text-white'
            )}
          >
            <MapIcon className="h-3 w-3" />
            Minimap
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-label={isFullscreen ? 'Exit fullscreen graph' : 'Open fullscreen graph'}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            {isFullscreen ? <Minimize2 className="h-3 w-3 text-[#2DD4BF]" /> : <Maximize2 className="h-3 w-3 text-[#2DD4BF]" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>

      <div className={cn('relative w-full', isFullscreen ? 'flex-1 min-h-0' : 'h-[340px] sm:h-[420px] xl:h-[470px]')}>
        <ReactFlowProvider>
          <FlowCanvas
            nodes={nodes}
            edges={edges}
            onSelectAgent={onSelectAgent}
            fitTrigger={fitTrigger}
            showMinimap={showMinimap}
          />
        </ReactFlowProvider>
      </div>
    </div>
  );
}
