import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Braces,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  FileSearch,
  FileText,
  Layers,
  Mic,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  Zap,
} from 'lucide-react';
import { UiBadge, UiCard, UiTabs } from '../ui/LandingPrimitives';

const GUARDRAIL_LAYERS = [
  {
    id: 'input',
    title: 'Prompt Injection Screening',
    module: 'guardrails/input.py',
    badge: '4k char cap',
    summary: 'Screens user prompts & documents via check_input() before model execution.',
  },
  {
    id: 'privacy',
    title: 'PII & Secret Redaction',
    module: 'guardrails/privacy.py',
    badge: 'redact_sensitive()',
    summary: 'Masks contact data, credentials, vendor names, and SQL from logs & traces.',
  },
  {
    id: 'schema',
    title: 'Pydantic v2 + Decimal Math',
    module: 'tools/finance.py',
    badge: 'Zero LLM Math',
    summary: 'All totals, GST, shipping, and splits run deterministically in Python Decimal.',
  },
  {
    id: 'rag_grounding',
    title: 'Extractive [S1] Citation Guard',
    module: 'guardrails/rag.py',
    badge: 'validate_rag_output()',
    summary: 'Verifies verbatim policy sentences or triggers canonical safe abstention.',
  },
  {
    id: 'hitl_policy',
    title: 'Fail-Closed HITL Gate',
    module: 'guardrails/policy.py',
    badge: '403 Server Block',
    summary: 'Blocks mock PO creation until an authorized human reviewer approves.',
  },
];

const TECH_CATEGORIES = [
  {
    category: 'Frontend',
    icon: Layers,
    items: ['React 19 + Vite 6', 'Tailwind CSS v4', 'React Flow + Motion', 'Lucide Icons + Sonner'],
  },
  {
    category: 'Backend',
    icon: Server,
    items: ['FastAPI + Uvicorn', 'Python 3.12', 'Pydantic v2 Settings', 'SQLAlchemy 2 + psycopg3'],
  },
  {
    category: 'Agentic AI',
    icon: Bot,
    items: ['Asyncio Orchestrator', 'LiteLLM Proxy Gateway', 'gpt-oss-20b & 120b', 'LiveKit Voice Agents'],
  },
  {
    category: 'Database',
    icon: Database,
    items: ['Supabase Postgres', 'pgvector (vector 768)', 'Idempotent Workflow Store'],
  },
  {
    category: 'RAG',
    icon: FileSearch,
    items: ['gemini-embedding-001', 'PyMuPDF / pypdf / docx', '[S1] Citation Validator'],
  },
  {
    category: 'Observability',
    icon: Activity,
    items: ['Pydantic Logfire', 'LangSmith (@traceable)', '48-case Guardrail Eval'],
  },
  {
    category: 'Deployment',
    icon: Workflow,
    items: ['FastAPI + Vite SPA', 'Supabase Managed DB', 'LiveKit Cloud (wss://)', 'OpenRouter + Gemini APIs'],
  },
];

export default function TechArchitectureSections() {
  const [activeGuardId, setActiveGuardId] = useState('input');
  const [gatewayMode, setGatewayMode] = useState('normal');
  const [ragSample, setRagSample] = useState('policy');

  const activeGuard = GUARDRAIL_LAYERS.find((g) => g.id === activeGuardId) || GUARDRAIL_LAYERS[0];

  return (
    <>
      {/* 5. Responsible AI */}
      <section id="responsible-ai" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <UiBadge variant="emerald">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Responsible AI
            </UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              Guardrails & Deterministic Controls
            </h2>
          </div>
          <UiBadge variant="emerald">Offline Eval: 48/48 Synthetic Cases Passed</UiBadge>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {GUARDRAIL_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveGuardId(layer.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  layer.id === activeGuardId
                    ? 'border-[#175240] bg-[#EAF3EF] text-[#16231E]'
                    : 'border-[#E2EAE6] bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <span className="text-xs font-semibold sm:text-sm">{layer.title}</span>
                <span className="shrink-0 rounded-md border border-[#D4DFD9] bg-white px-2 py-0.5 font-mono text-[10px] text-[#175240]">
                  {layer.badge}
                </span>
              </button>
            ))}
          </div>

          <UiCard className="lg:col-span-7 flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <UiBadge variant="teal">{activeGuard.badge}</UiBadge>
                <code className="font-mono text-xs text-slate-500">{activeGuard.module}</code>
              </div>
              <h3 className="mt-3 text-lg font-bold text-[#16231E]">{activeGuard.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{activeGuard.summary}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4">
              {[
                { label: 'User Injection', val: '10/10' },
                { label: 'Doc Injection', val: '5/5' },
                { label: 'RAG Grounding', val: '9/9' },
                { label: 'Policy Gate', val: '10/10' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border border-[#E5ECE8] bg-[#F8FAF9] p-2.5">
                  <p className="text-[10px] text-slate-500">{stat.label}</p>
                  <p className="font-mono text-xs font-bold text-[#175240]">{stat.val}</p>
                </div>
              ))}
            </div>
          </UiCard>
        </div>
      </section>

      {/* 6. AI Infrastructure */}
      <section id="ai-infrastructure" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <UiBadge variant="indigo">
              <Network className="h-3.5 w-3.5" aria-hidden="true" />
              AI Infrastructure
            </UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              LiteLLM Gateway, Retries & Fallbacks
            </h2>
          </div>
          <UiTabs
            label="LiteLLM routing mode"
            tabs={[
              { id: 'normal', label: 'Normal Routing' },
              { id: 'fallback', label: 'Simulate Failure' },
            ]}
            activeId={gatewayMode}
            onChange={setGatewayMode}
          />
        </div>

        <UiCard className="p-5">
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-11">
            <div className="md:col-span-3 rounded-xl border border-[#E2EAE6] bg-[#F8FAF9] p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#175240]">
                <Cpu className="h-4 w-4" aria-hidden="true" />
                Agent Routing
              </p>
              <div className="mt-3 space-y-2 text-xs text-slate-700">
                <div className="flex justify-between"><span>Intake & Finance</span><code className="text-[#175240]">gpt-oss-20b</code></div>
                <div className="flex justify-between"><span>Research & RAG</span><code className="text-indigo-700">gpt-oss-120b</code></div>
              </div>
            </div>

            <div className="hidden justify-center md:col-span-1 md:flex">
              <ArrowRight className="h-5 w-5 text-[#175240]" aria-hidden="true" />
            </div>

            <div className="md:col-span-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                <span className="flex items-center gap-1.5"><Zap className="h-4 w-4" aria-hidden="true" />LiteLLM Proxy</span>
                <code className="text-[10px]">num_retries: 1</code>
              </div>
              <p className="mt-2 text-xs text-indigo-950/80">Unified OpenAI-compatible gateway + PII redaction.</p>
            </div>

            <div className="hidden justify-center md:col-span-1 md:flex">
              <ArrowRight className={`h-5 w-5 ${gatewayMode === 'fallback' ? 'text-amber-600' : 'text-[#175240]'}`} aria-hidden="true" />
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className={`rounded-xl border px-3 py-2.5 text-xs ${gatewayMode === 'normal' ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-900'}`}>
                <div className="flex justify-between font-semibold">
                  <span>OpenRouter Primary</span>
                  <span className="font-mono text-[10px]">{gatewayMode === 'normal' ? 'ACTIVE' : 'TIMEOUT'}</span>
                </div>
              </div>
              <div className={`rounded-xl border px-3 py-2.5 text-xs ${gatewayMode === 'fallback' ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-[#E2EAE6] bg-[#F8FAF9] text-slate-500'}`}>
                <div className="flex justify-between font-semibold">
                  <span>gemini-fallback</span>
                  <span className="font-mono text-[10px]">{gatewayMode === 'fallback' ? 'ROUTED' : 'STANDBY'}</span>
                </div>
              </div>
              <div className={`rounded-xl border px-3 py-2.5 text-xs ${gatewayMode === 'fallback' ? 'border-[#175240] bg-[#EAF3EF] text-[#175240]' : 'border-[#E2EAE6] bg-[#F8FAF9] text-slate-600'}`}>
                <div className="flex justify-between font-semibold">
                  <span>Python Rule Engine</span>
                  <span className="font-mono text-[10px]">ALWAYS ON</span>
                </div>
              </div>
            </div>
          </div>
        </UiCard>
      </section>

      {/* 7. RAG Pipeline */}
      <section id="rag-pipeline" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <UiBadge variant="teal">
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
              RAG Pipeline
            </UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              Supabase pgvector Evidence Grounding
            </h2>
          </div>
          <UiTabs
            label="RAG behavior toggle"
            tabs={[
              { id: 'policy', label: 'Policy Query ([S1])' },
              { id: 'live', label: 'Live Order (Abstains)' },
            ]}
            activeId={ragSample}
            onChange={setRagSample}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { step: '01 · Upload', title: 'PDF / DOCX / TXT', icon: FileText, desc: 'SHA-256 dedupe · 1,200 char chunks' },
            { step: '02 · Embed', title: 'Gemini Embeddings', icon: Sparkles, desc: 'gemini-embedding-001 · 768d normalized' },
            { step: '03 · Retrieve', title: 'Supabase pgvector', icon: Database, desc: 'Cosine similarity (>= 0.55)' },
            { step: '04 · Verify', title: '[S1] Citation Guard', icon: ShieldCheck, desc: 'Verbatim match or canonical abstention' },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <UiCard key={s.step} className="p-4">
                <div className="flex items-center justify-between text-xs font-mono text-[#175240]">
                  <span>{s.step}</span>
                  <Icon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-[#16231E]">{s.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{s.desc}</p>
              </UiCard>
            );
          })}
        </div>

        <UiCard className="mt-4 p-4">
          {ragSample === 'policy' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <UiBadge variant="emerald"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />extractive_match</UiBadge>
                <p className="font-medium text-[#16231E]">
                  &ldquo;Purchases exceeding INR 50,000 require at least two verified supplier quotes <code className="font-mono text-[#175240]">[S1]</code>.&rdquo;
                </p>
              </div>
              <code className="rounded-lg border border-[#E2EAE6] bg-[#F8FAF9] px-3 py-1.5 text-[11px] text-slate-600">
                Procurement_Policy.pdf · [S1]
              </code>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <UiBadge variant="amber"><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />ABSTAIN · live_state</UiBadge>
                <p className="font-medium text-[#16231E]">
                  Live order status queries bypass RAG and resolve only from authorized Postgres records.
                </p>
              </div>
              <code className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
                question_scope: live_state
              </code>
            </div>
          )}
        </UiCard>
      </section>

      {/* 8. Observability & Evals */}
      <section id="observability" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6">
          <UiBadge variant="indigo">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Observability & Evals
          </UiBadge>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
            Logfire + LangSmith with Zero PII Leakage
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            <UiCard className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#16231E]">Pydantic Logfire</span>
                <UiBadge variant="teal">OpenTelemetry</UiBadge>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                <li>HTTP Starlette + psycopg SQL spans</li>
                <li>Pydantic validation metrics</li>
                <li>Auto-scrubbed vendor, budget & SQL</li>
              </ul>
            </UiCard>

            <UiCard className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#16231E]">LangSmith</span>
                <UiBadge variant="indigo">@traceable</UiBadge>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                <li>Correlation-ID scoped traces</li>
                <li>Allowlisted metadata summaries</li>
                <li>Latency & fallback monitoring</li>
              </ul>
            </UiCard>

            <UiCard className="sm:col-span-2 grid grid-cols-3 gap-3 p-4 text-xs">
              <div>
                <p className="text-slate-500">Guardrail Evals</p>
                <p className="font-mono text-base font-bold text-[#175240]">48 / 48</p>
              </div>
              <div>
                <p className="text-slate-500">Backend Tests</p>
                <p className="font-mono text-base font-bold text-indigo-700">160 tests</p>
              </div>
              <div>
                <p className="text-slate-500">Span Privacy</p>
                <p className="font-mono text-base font-bold text-emerald-700">Scrubbed</p>
              </div>
            </UiCard>
          </div>

          <UiCard className="lg:col-span-6 p-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="flex items-center gap-1.5 font-sans font-semibold text-[#16231E]">
                <Terminal className="h-4 w-4 text-[#175240]" aria-hidden="true" />
                LLMGateway Trace Envelope
              </span>
              <UiBadge variant="slate">Schema Preview</UiBadge>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-[#E2EAE6] bg-[#F8FAF9] p-3.5 text-[11px] leading-relaxed text-slate-700">
{`{
  "span": "llm.gateway",
  "correlation_id": "req-corr-...",
  "agent_name": "compliance",
  "model_alias": "gpt-oss-120b",
  "finish_reason": "stop",
  "reasoning_tokens": "<int | null>",
  "latency_ms": "<perf_counter_ms>",
  "fallback_attempted": false
}`}
            </pre>
          </UiCard>
        </div>
      </section>

      {/* 9. Technology Stack */}
      <section id="tech-stack" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6">
          <UiBadge variant="teal">
            <Braces className="h-3.5 w-3.5" aria-hidden="true" />
            Technology Stack
          </UiBadge>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
            Verified Stack Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {TECH_CATEGORIES.map((group) => {
            const Icon = group.icon;
            return (
              <UiCard key={group.category} className="p-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBE0D6] bg-[#EAF3EF] text-[#175240]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-[#16231E]">{group.category}</h3>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {group.items.map((item) => (
                    <li key={item} className="truncate">{item}</li>
                  ))}
                </ul>
              </UiCard>
            );
          })}

          <UiCard className="border-[#CBE0D6] bg-[#EAF3EF]/60 p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#175240] text-white">
                <Mic className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-[#16231E]">LiveKit Voice</h3>
            </div>
            <p className="mt-3 text-xs text-slate-700">
              Embedded voice worker (<code className="font-mono text-[#175240]">app.voice.agent</code>) auto-started with FastAPI.
            </p>
          </UiCard>
        </div>
      </section>
    </>
  );
}
