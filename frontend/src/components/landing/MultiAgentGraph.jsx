import { useEffect, useMemo, useState } from 'react';
import {
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Boxes,
  Calculator,
  Cpu,
  Database,
  FileSearch,
  History,
  Network,
  Pause,
  Play,
  ReceiptText,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { UiBadge, UiButton, UiCard } from '../ui/LandingPrimitives';

const AGENT_DETAILS = {
  intake: {
    id: 'intake',
    step: '01',
    title: 'Intake & Input Guard',
    role: 'Pydantic + Injection Screen',
    badge: 'check_input()',
    accent: 'teal',
    icon: ShieldCheck,
    responsibility: 'Validates schema bounds, scrubs PII, and screens prompts before routing.',
    guarantee: 'Blocks embedded prompt overrides while preserving valid IDs.',
    codeRef: 'app/guardrails/input.py',
  },
  orchestrator: {
    id: 'orchestrator',
    step: '02',
    title: 'Orchestrator Agent',
    role: 'Procurement Coordinator',
    badge: 'asyncio DAG',
    accent: 'teal',
    icon: Cpu,
    responsibility: 'Extracts structured specs, checks internal stock, and coordinates specialists.',
    guarantee: 'Halts recommendation if core specs or stock status remain unverified.',
    codeRef: 'app/agents/procurement.py',
  },
  inventory: {
    id: 'inventory',
    step: '03',
    title: 'Inventory Sage',
    role: 'Warehouse Stock',
    badge: 'Postgres Tool',
    accent: 'teal',
    icon: Boxes,
    responsibility: 'Computes available minus reserved warehouse stock before external sourcing.',
    guarantee: 'Never fabricates zero stock for unverified warehouse cities.',
    codeRef: 'app/tools/orchestrator.py',
  },
  history: {
    id: 'history',
    step: '03',
    title: 'Order History',
    role: 'Prior PO Context',
    badge: 'Reliability',
    accent: 'slate',
    icon: History,
    responsibility: 'Matches historical orders to inform supplier reliability thresholds.',
    guarantee: 'Read-only lookup from persisted Postgres order records.',
    codeRef: 'app/tools/orchestrator.py',
  },
  vendor: {
    id: 'vendor',
    step: '04',
    title: 'Vendor Scout + Split LP',
    role: 'Supplier Ranking',
    badge: 'gpt-oss-120b',
    accent: 'indigo',
    icon: SearchCheck,
    responsibility: 'Ranks verified INR offers and solves multi-vendor splits when capacity lacks.',
    guarantee: 'Excludes unverified or expired supplier offers automatically.',
    codeRef: 'app/tools/split_optimizer.py',
  },
  finance: {
    id: 'finance',
    step: '04',
    title: 'Finance Guard',
    role: 'Cost & Budget',
    badge: 'Decimal Math',
    accent: 'teal',
    icon: Calculator,
    responsibility: 'Verifies unit totals, GST, shipping, savings gap, and budget headroom.',
    guarantee: '100% deterministic Python Decimal math — LLMs never calculate.',
    codeRef: 'app/agents/finance.py',
  },
  compliance: {
    id: 'compliance',
    step: '04',
    title: 'Compliance Sentinel',
    role: 'Policy & Vendor Audit',
    badge: 'Rule + RAG',
    accent: 'indigo',
    icon: FileSearch,
    responsibility: 'Screens vendor status, quote expiry, warranty terms, and policy clauses.',
    guarantee: 'Abstains cleanly if supporting policy evidence is missing.',
    codeRef: 'app/agents/compliance.py',
  },
  rag: {
    id: 'rag',
    step: 'RAG',
    title: 'pgvector RAG Engine',
    role: '768d + [S1] Guard',
    badge: 'gemini-embed',
    accent: 'indigo',
    icon: Database,
    responsibility: 'Retrieves chunks (>= 0.55 similarity) and enforces verbatim [S1] citations.',
    guarantee: 'Abstains on live-state queries via question scope isolation.',
    codeRef: 'app/services/rag/retrieval.py',
  },
  gateway: {
    id: 'gateway',
    step: 'LLM',
    title: 'LiteLLM Gateway',
    role: 'Routing & Fallback',
    badge: 'OpenRouter -> Gemini',
    accent: 'amber',
    icon: Network,
    responsibility: 'Routes gpt-oss-20b / 120b with proxy retry and Gemini fallback.',
    guarantee: 'Deterministic Python rule outputs survive gateway timeouts.',
    codeRef: 'app/services/llm_gateway.py',
  },
  recovery: {
    id: 'recovery',
    step: '05',
    title: 'Recovery Handler',
    role: 'Fallback & Resume',
    badge: 'Auto-Resume',
    accent: 'amber',
    icon: RotateCcw,
    responsibility: 'Falls back when RAG fails and resumes saved runs on missing-quote arrival.',
    guarantee: 'Idempotent workflow state recovery without losing prior checks.',
    codeRef: 'app/services/procurement_app.py',
  },
  hitl: {
    id: 'hitl',
    step: '06',
    title: 'Policy & HITL Gate',
    role: 'Human Review',
    badge: 'Fail-Closed 403',
    accent: 'emerald',
    icon: UserCheck,
    responsibility: 'Revalidates selected quote terms and pauses for authorized human approval.',
    guarantee: 'Blocks caller-supplied or unauthenticated approvals server-side.',
    codeRef: 'app/guardrails/policy.py',
  },
  mockpo: {
    id: 'mockpo',
    step: '07',
    title: 'Simulated Mock PO',
    role: 'Audit Output Only',
    badge: 'Simulated',
    accent: 'emerald',
    icon: ReceiptText,
    responsibility: 'Records an internal Mock Purchase Order only after explicit human sign-off.',
    guarantee: 'Never transmits live external orders to vendor ERPs.',
    codeRef: 'app/services/procurement_app.py',
  },
};

const FLOW_STAGES = [
  {
    id: 'intake',
    label: '1. Input Guard',
    activeNodes: ['intake', 'orchestrator'],
    activeEdges: ['e-int-orch'],
  },
  {
    id: 'stock',
    label: '2. Stock & History',
    activeNodes: ['orchestrator', 'inventory', 'history'],
    activeEdges: ['e-orch-inv', 'e-orch-his'],
  },
  {
    id: 'parallel',
    label: '3. Parallel AI + RAG',
    activeNodes: ['inventory', 'vendor', 'finance', 'compliance', 'rag', 'gateway'],
    activeEdges: ['e-inv-ven', 'e-inv-fin', 'e-inv-com', 'e-rag-com', 'e-gw-ven', 'e-gw-fin'],
  },
  {
    id: 'recovery',
    label: '4. Recovery & Fallback',
    activeNodes: ['vendor', 'finance', 'compliance', 'recovery'],
    activeEdges: ['e-ven-rec', 'e-fin-rec', 'e-com-rec'],
  },
  {
    id: 'hitl',
    label: '5. Policy & HITL',
    activeNodes: ['recovery', 'hitl'],
    activeEdges: ['e-rec-hitl'],
  },
  {
    id: 'mockpo',
    label: '6. Mock PO',
    activeNodes: ['hitl', 'mockpo'],
    activeEdges: ['e-hitl-po'],
  },
];

function AgentNodeCard({ data, selected }) {
  const Icon = data.icon;
  const isActive = data.isHighlighted;
  const accentRing =
    data.accent === 'indigo'
      ? 'border-indigo-500 ring-2 ring-indigo-500/15 shadow-[0_8px_22px_rgba(79,70,229,0.14)]'
      : data.accent === 'amber'
        ? 'border-amber-500 ring-2 ring-amber-500/15 shadow-[0_8px_22px_rgba(217,119,6,0.13)]'
        : data.accent === 'emerald'
          ? 'border-emerald-600 ring-2 ring-emerald-600/15 shadow-[0_8px_22px_rgba(5,150,105,0.14)]'
          : 'border-[#175240] ring-2 ring-[#175240]/15 shadow-[0_8px_22px_rgba(23,82,64,0.14)]';

  const iconBg =
    data.accent === 'indigo'
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : data.accent === 'amber'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : data.accent === 'emerald'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : data.accent === 'slate'
            ? 'bg-slate-100 text-slate-700 border-slate-200'
            : 'bg-teal-50 text-[#175240] border-teal-200';

  return (
    <div
      className={`w-[186px] rounded-xl border bg-white px-2.5 py-2 text-left transition-all duration-200 ${
        selected || isActive ? accentRing : 'border-[#DCE5E0] hover:border-slate-400'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-white !bg-[#175240]" />
      <Handle type="target" position={Position.Top} id="top" className="!h-2 !w-2 !border-white !bg-indigo-600" />
      <Handle type="target" position={Position.Bottom} id="bottom-tgt" className="!h-2 !w-2 !border-white !bg-indigo-600" />
      <Handle type="source" position={Position.Top} id="top-src" className="!h-2 !w-2 !border-white !bg-amber-500" />
      <div className="flex items-center gap-2">
        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${iconBg}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p className="truncate text-[11px] font-bold text-[#16231E]">{data.title}</p>
            <span className="font-mono text-[9px] font-semibold text-slate-400">{data.step}</span>
          </div>
          <p className="truncate text-[10px] text-slate-500">{data.role}</p>
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1 text-[9px]">
        <span className="truncate font-mono text-slate-600">{data.badge}</span>
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? 'bg-[#175240]' : 'bg-slate-200'}`}
          aria-hidden="true"
        />
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-white !bg-[#175240]" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="!h-2 !w-2 !border-white !bg-indigo-600" />
    </div>
  );
}

const NODE_TYPES = { agentNode: AgentNodeCard };

export default function MultiAgentGraph({ prefersReducedMotion = false }) {
  const [selectedId, setSelectedId] = useState('orchestrator');
  const [stageIndex, setStageIndex] = useState(2);
  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion) setIsPlaying(false);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % FLOW_STAGES.length);
    }, 2300);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const currentStage = FLOW_STAGES[stageIndex];

  // Left-to-right multi-layer DAG with dedicated infra row underneath
  const nodes = useMemo(
    () => [
      { id: 'intake', type: 'agentNode', position: { x: 16, y: 120 }, data: { ...AGENT_DETAILS.intake, isHighlighted: currentStage.activeNodes.includes('intake') } },
      { id: 'orchestrator', type: 'agentNode', position: { x: 245, y: 120 }, data: { ...AGENT_DETAILS.orchestrator, isHighlighted: currentStage.activeNodes.includes('orchestrator') } },
      { id: 'inventory', type: 'agentNode', position: { x: 475, y: 55 }, data: { ...AGENT_DETAILS.inventory, isHighlighted: currentStage.activeNodes.includes('inventory') } },
      { id: 'history', type: 'agentNode', position: { x: 475, y: 185 }, data: { ...AGENT_DETAILS.history, isHighlighted: currentStage.activeNodes.includes('history') } },

      { id: 'vendor', type: 'agentNode', position: { x: 715, y: 15 }, data: { ...AGENT_DETAILS.vendor, isHighlighted: currentStage.activeNodes.includes('vendor') } },
      { id: 'finance', type: 'agentNode', position: { x: 715, y: 120 }, data: { ...AGENT_DETAILS.finance, isHighlighted: currentStage.activeNodes.includes('finance') } },
      { id: 'compliance', type: 'agentNode', position: { x: 715, y: 225 }, data: { ...AGENT_DETAILS.compliance, isHighlighted: currentStage.activeNodes.includes('compliance') } },

      { id: 'gateway', type: 'agentNode', position: { x: 475, y: 345 }, data: { ...AGENT_DETAILS.gateway, isHighlighted: currentStage.activeNodes.includes('gateway') } },
      { id: 'rag', type: 'agentNode', position: { x: 715, y: 345 }, data: { ...AGENT_DETAILS.rag, isHighlighted: currentStage.activeNodes.includes('rag') } },

      { id: 'recovery', type: 'agentNode', position: { x: 965, y: 120 }, data: { ...AGENT_DETAILS.recovery, isHighlighted: currentStage.activeNodes.includes('recovery') } },
      { id: 'hitl', type: 'agentNode', position: { x: 965, y: 245 }, data: { ...AGENT_DETAILS.hitl, isHighlighted: currentStage.activeNodes.includes('hitl') } },
      { id: 'mockpo', type: 'agentNode', position: { x: 965, y: 360 }, data: { ...AGENT_DETAILS.mockpo, isHighlighted: currentStage.activeNodes.includes('mockpo') } },
    ],
    [currentStage]
  );

  const edges = useMemo(() => {
    const specs = [
      { id: 'e-int-orch', source: 'intake', target: 'orchestrator', label: 'verified' },
      { id: 'e-orch-inv', source: 'orchestrator', target: 'inventory', label: 'stock' },
      { id: 'e-orch-his', source: 'orchestrator', target: 'history', label: 'orders' },
      { id: 'e-inv-ven', source: 'inventory', target: 'vendor', label: 'sourcing' },
      { id: 'e-inv-fin', source: 'inventory', target: 'finance', label: 'parallel' },
      { id: 'e-inv-com', source: 'inventory', target: 'compliance', label: 'audit' },
      { id: 'e-gw-ven', source: 'gateway', sourceHandle: 'top-src', target: 'vendor', targetHandle: 'bottom-tgt', label: '120b' },
      { id: 'e-gw-fin', source: 'gateway', sourceHandle: 'top-src', target: 'finance', targetHandle: 'bottom-tgt', label: '20b' },
      { id: 'e-rag-com', source: 'rag', sourceHandle: 'top-src', target: 'compliance', targetHandle: 'bottom-tgt', label: '768d [S1]' },
      { id: 'e-ven-rec', source: 'vendor', target: 'recovery' },
      { id: 'e-fin-rec', source: 'finance', target: 'recovery', label: 'merge' },
      { id: 'e-com-rec', source: 'compliance', target: 'recovery', label: 'fallback' },
      { id: 'e-rec-hitl', source: 'recovery', sourceHandle: 'bottom', target: 'hitl', targetHandle: 'top', label: '403 guard' },
      { id: 'e-hitl-po', source: 'hitl', sourceHandle: 'bottom', target: 'mockpo', targetHandle: 'top', label: 'approved' },
    ];
    return specs.map((edge) => {
      const active = currentStage.activeEdges.includes(edge.id);
      return {
        ...edge,
        type: 'smoothstep',
        animated: isPlaying && active,
        style: {
          stroke: active ? '#175240' : '#CBD5E1',
          strokeWidth: active ? 2.2 : 1.3,
        },
        labelStyle: {
          fill: active ? '#175240' : '#64748B',
          fontSize: 9.5,
          fontWeight: 700,
        },
        labelBgStyle: {
          fill: '#F8FAF9',
          fillOpacity: 0.94,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: active ? '#175240' : '#94A3B8',
        },
      };
    });
  }, [currentStage, isPlaying]);

  const selected = AGENT_DETAILS[selectedId] || AGENT_DETAILS.orchestrator;
  const SelectedIcon = selected.icon;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Execution trace steps">
          {FLOW_STAGES.map((stage, idx) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                setStageIndex(idx);
                setSelectedId(stage.activeNodes[stage.activeNodes.length - 1]);
              }}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                idx === stageIndex
                  ? 'border-[#175240] bg-[#EAF3EF] text-[#175240]'
                  : 'border-[#DCE5E0] bg-white text-slate-600 hover:text-[#16231E]'
              }`}
            >
              {stage.label}
            </button>
          ))}
        </div>

        <UiButton
          variant="secondary"
          size="sm"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? 'Pause execution flow animation' : 'Play execution flow animation'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
          {isPlaying ? 'Pause' : 'Play'}
        </UiButton>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <UiCard className="lg:col-span-8 overflow-hidden p-0">
          <div className="h-[520px] w-full bg-[#F8FAF9]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              fitView
              fitViewOptions={{ padding: 0.12 }}
              minZoom={0.45}
              maxZoom={1.25}
              nodesDraggable={false}
              nodesConnectable={false}
              zoomOnScroll={false}
              panOnScroll={false}
              proOptions={{ hideAttribution: true }}
              onNodeClick={(_, node) => setSelectedId(node.id)}
            >
              <Controls showInteractive={false} className="!border-[#DCE5E0] !bg-white !text-[#16231E]" />
            </ReactFlow>
          </div>
          <div className="flex items-center justify-between border-t border-[#E5ECE8] bg-white px-4 py-2 text-[11px] text-slate-500">
            <span>12-node Multi-Agent, RAG & Gateway architecture · Click any node to inspect</span>
            <span className="font-mono font-semibold text-[#175240]">{currentStage.label}</span>
          </div>
        </UiCard>

        <UiCard className="lg:col-span-4 flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between">
              <UiBadge variant={selected.accent}>{selected.badge}</UiBadge>
              <span className="font-mono text-[11px] text-slate-400">Layer {selected.step}</span>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CBE0D6] bg-[#EAF3EF] text-[#175240]">
                <SelectedIcon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#16231E]">{selected.title}</h3>
                <p className="text-xs text-slate-500">{selected.role}</p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">{selected.responsibility}</p>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Guarantee
              </p>
              <p className="mt-1 text-xs text-emerald-950">{selected.guarantee}</p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
            <span className="text-slate-500">Module</span>
            <code className="font-mono text-[#175240]">{selected.codeRef}</code>
          </div>
        </UiCard>
      </div>
    </div>
  );
}
