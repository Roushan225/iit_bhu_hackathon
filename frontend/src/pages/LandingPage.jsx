import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bot,
  Boxes,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FilePlus2,
  FileSearch,
  GitBranch,
  Github,
  Menu,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  Scale,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { ProcurePilotMark } from '../components/common/Illustrations';
import MultiAgentGraph from '../components/landing/MultiAgentGraph';
import TechArchitectureSections from '../components/landing/TechArchitectureSections';
import { UiBadge, UiButton, UiCard, UiTabs } from '../components/ui/LandingPrimitives';
import '../components/landing/landing.css';

const GITHUB_URL = 'https://github.com/Roushan225/iit_bhu_hackathon';

const NAV_LINKS = [
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Agents', href: '#multi-agent' },
  { label: 'Features', href: '#core-features' },
  { label: 'Guardrails', href: '#responsible-ai' },
  { label: 'RAG & Infra', href: '#ai-infrastructure' },
  { label: 'Stack', href: '#tech-stack' },
];

const CORE_FEATURES = [
  {
    title: 'Inventory Verification',
    badge: 'Stock First',
    icon: Boxes,
    span: 'lg:col-span-4',
    body: 'Checks on-hand minus reserved quantities before external sourcing.',
  },
  {
    title: 'Vendor Discovery',
    badge: '200+ Indian Vendors',
    icon: Store,
    span: 'lg:col-span-4',
    body: 'Matches active supplier offers from seeded INR catalogues or CSV imports.',
  },
  {
    title: 'Split Optimization',
    badge: 'LP Allocation',
    icon: Scale,
    span: 'lg:col-span-4',
    body: 'Compares landed cost, GST, and lead days, splitting quantities when needed.',
  },
  {
    title: 'Financial Validation',
    badge: 'Decimal Math',
    icon: Calculator,
    span: 'lg:col-span-3',
    body: 'Deterministic line-item totals, tax checks, and budget headroom verification.',
  },
  {
    title: 'RAG Compliance',
    badge: 'pgvector [S1]',
    icon: FileSearch,
    span: 'lg:col-span-3',
    body: 'Retrieves policy clauses with Gemini 768d embeddings and citation verification.',
  },
  {
    title: 'Evidence Gating',
    badge: 'No Hallucination',
    icon: ShieldCheck,
    span: 'lg:col-span-3',
    body: 'Ties vendor eligibility and warranties strictly to verified database facts.',
  },
  {
    title: 'Workflow Recovery',
    badge: 'Auto-Resume',
    icon: RotateCcw,
    span: 'lg:col-span-3',
    body: 'Degrades safely on RAG errors and resumes automatically on new quotes.',
  },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export default function LandingPage() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [previewTab, setPreviewTab] = useState('workspace');
  const [activeStep, setActiveStep] = useState(1);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const motionProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 14 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
      };

  return (
    <div className="pp-landing">
      <a href="#main-content" className="pp-skip-link">
        Skip to main content
      </a>

      {/* Sticky Light Header */}
      <header className="sticky top-0 z-40 border-b border-[#E2EAE6] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 text-[#16231E]">
            <ProcurePilotMark className="h-9 w-9 shrink-0" />
            <div>
              <span className="block text-sm font-bold tracking-tight">ProcurePilot</span>
              <span className="block text-[10px] font-semibold tracking-wider text-[#175240]">
                AGENTIC PROCUREMENT
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-xs font-medium text-slate-600 transition-colors hover:text-[#175240]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <UiButton href={GITHUB_URL} target="_blank" rel="noreferrer" variant="ghost" size="sm">
              <Github className="h-4 w-4" aria-hidden="true" />
              GitHub
            </UiButton>
            <UiButton to="/dashboard" variant="primary" size="sm">
              Launch App
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </UiButton>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#DCE5E0] text-[#16231E] md:hidden"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileNavOpen && (
          <nav aria-label="Mobile" className="border-t border-[#E2EAE6] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1.5">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-[#F3F7F5]"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
                <UiButton to="/dashboard" variant="primary" className="flex-1">
                  Launch App
                </UiButton>
                <UiButton href={GITHUB_URL} target="_blank" rel="noreferrer" variant="secondary">
                  <Github className="h-4 w-4" aria-hidden="true" />
                </UiButton>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* 1. Hero + Actual Dashboard Preview */}
        <section className="pp-landing-grid border-b border-[#E2EAE6]">
          <div className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <UiBadge variant="teal">
                <span className="pp-pulse-dot h-2 w-2 rounded-full bg-[#175240]" aria-hidden="true" />
                Multi-Agent Procurement · No Login Required
              </UiBadge>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#16231E] sm:text-5xl lg:text-6xl">
                Procurement on Autopilot.{' '}
                <span className="bg-gradient-to-r from-[#175240] via-teal-600 to-indigo-600 bg-clip-text text-transparent">
                  Decisions in Your Control.
                </span>
              </h1>

              <p className="mx-auto mt-4 max-w-xl text-base text-slate-600 sm:text-lg">
                Automated stock verification, Indian supplier comparison, and compliance checks — paused cleanly at a
                human approval gate.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <UiButton to="/dashboard" variant="primary" size="lg">
                  Launch App
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </UiButton>
                <UiButton to="/requests/new" variant="secondary" size="lg">
                  <Sparkles className="h-4 w-4 text-[#175240]" aria-hidden="true" />
                  Try AI Intake
                </UiButton>
                <UiButton href={GITHUB_URL} target="_blank" rel="noreferrer" variant="ghost" size="lg">
                  <Github className="h-4 w-4" aria-hidden="true" />
                  GitHub
                </UiButton>
              </div>
            </div>

            {/* Interactive Dashboard Preview */}
            <motion.div {...motionProps} className="mt-11">
              <UiCard className="overflow-hidden border-[#D5E0DA] shadow-[0_24px_60px_rgba(21,34,29,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5ECE8] bg-[#F4F7F5] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" aria-hidden="true" />
                    <span className="ml-2 rounded-md border border-[#DCE5E0] bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
                      procurepilot/{previewTab === 'overview' ? 'dashboard' : previewTab === 'workspace' ? 'ai-workspace' : 'approvals'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <UiBadge variant="slate">Simulated Preview</UiBadge>
                    <UiTabs
                      label="Dashboard preview tabs"
                      tabs={[
                        { id: 'overview', label: 'Overview' },
                        { id: 'workspace', label: 'AI Workspace' },
                        { id: 'approval', label: 'HITL & Mock PO' },
                      ]}
                      activeId={previewTab}
                      onChange={setPreviewTab}
                    />
                  </div>
                </div>

                <div className="bg-[#F8FAF9] p-5">
                  {previewTab === 'overview' && (
                    <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                          { label: 'Intake Modes', val: 'Form · Chat · Voice' },
                          { label: 'Indian Catalogue', val: '200 Vendors' },
                          { label: 'Verified Offers', val: '3,347 Offers (INR)' },
                          { label: 'Order Safety', val: 'HITL Enforced' },
                        ].map((k) => (
                          <div key={k.label} className="rounded-xl border border-[#E2EAE6] bg-white p-3.5">
                            <p className="text-[11px] text-slate-500">{k.label}</p>
                            <p className="mt-1 text-sm font-bold text-[#16231E]">{k.val}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2EAE6] bg-white p-4">
                        <p className="text-xs font-medium text-slate-700">
                          Ready to explore live inventory, 200+ seeded suppliers, and AI Workspace?
                        </p>
                        <UiButton to="/dashboard" size="sm">
                          Open Live Dashboard
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </UiButton>
                      </div>
                    </div>
                  )}

                  {previewTab === 'workspace' && (
                    <div id="panel-workspace" role="tabpanel" aria-labelledby="tab-workspace" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      <div className="space-y-3 lg:col-span-8">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2EAE6] bg-white p-3.5">
                          <div>
                            <span className="font-mono text-[11px] font-semibold text-[#175240]">SAMPLE-PR · 10x Business Laptop</span>
                            <h3 className="text-sm font-bold text-[#16231E]">Parallel Specialist Run</h3>
                          </div>
                          <UiBadge variant="emerald">awaiting_human_approval</UiBadge>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          {[
                            { name: 'Vendor Scout', icon: SearchCheck, summary: 'Landed cost & lead-time ranking.', tag: 'gpt-oss-120b' },
                            { name: 'Finance Guard', icon: Calculator, summary: 'Tax, shipping & budget verified.', tag: 'Decimal' },
                            { name: 'Compliance', icon: ShieldCheck, summary: 'Vendor status + [S1] policy check.', tag: 'pgvector' },
                          ].map((agent) => {
                            const Icon = agent.icon;
                            return (
                              <div key={agent.name} className="rounded-xl border border-[#E2EAE6] bg-white p-3.5">
                                <div className="flex items-center justify-between">
                                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#16231E]">
                                    <Icon className="h-3.5 w-3.5 text-[#175240]" aria-hidden="true" />
                                    {agent.name}
                                  </span>
                                  <code className="text-[10px] text-indigo-700">{agent.tag}</code>
                                </div>
                                <p className="mt-1.5 text-[11px] text-slate-600">{agent.summary}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-xl border border-[#CBE0D6] bg-[#EAF3EF]/70 p-4 lg:col-span-4">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#175240]">
                            Human Gate
                          </span>
                          <p className="mt-1.5 text-sm font-bold text-[#16231E]">Provisional Recommendation</p>
                          <p className="mt-1 text-xs text-slate-600">
                            Requires explicit reviewer approval before creating a Mock Purchase Order.
                          </p>
                        </div>
                        <UiButton to="/ai-workspace" size="sm" className="mt-4 w-full">
                          Open AI Workspace
                        </UiButton>
                      </div>
                    </div>
                  )}

                  {previewTab === 'approval' && (
                    <div id="panel-approval" role="tabpanel" aria-labelledby="tab-approval" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#E2EAE6] bg-white p-4">
                        <p className="flex items-center gap-2 text-xs font-bold text-[#175240]">
                          <UserCheck className="h-4 w-4" aria-hidden="true" />
                          Fail-Closed Policy Guard
                        </p>
                        <p className="mt-1.5 text-xs text-slate-600">
                          Rejects unauthenticated or caller-supplied approvals and revalidates quote math before signing.
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                        <p className="flex items-center gap-2 text-xs font-bold text-amber-800">
                          <ReceiptText className="h-4 w-4" aria-hidden="true" />
                          Simulated Mock Purchase Order
                        </p>
                        <p className="mt-1.5 text-xs text-amber-950/80">
                          Generates an internal Mock PO for audit inspection — never sent to live vendor ERPs.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </UiCard>
            </motion.div>
          </div>
        </section>

        {/* 2. How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-6">
            <UiBadge variant="teal">Workflow</UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              Three Steps from Request to Approval
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                step: 1,
                title: '1. Create Request',
                icon: FilePlus2,
                summary: 'Direct Form, AI Chat Specialist, or LiveKit Voice with live draft preview.',
                tags: ['Pydantic schema', 'Live stock check'],
              },
              {
                step: 2,
                title: '2. AI Evaluation',
                icon: Bot,
                summary: 'Stock check + parallel Vendor Research, Finance & RAG Compliance agents.',
                tags: ['Split optimization', 'Auto recovery'],
              },
              {
                step: 3,
                title: '3. Human Approval',
                icon: ClipboardCheck,
                summary: 'Review findings & [S1] evidence, then approve to record a Mock PO.',
                tags: ['HITL Policy Gate', 'Simulated Mock PO'],
              },
            ].map((item) => {
              const Icon = item.icon;
              const selected = activeStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(item.step)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#175240] bg-[#EAF3EF]/55 shadow-sm'
                      : 'border-[#E2EAE6] bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBE0D6] bg-[#EAF3EF] text-[#175240]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-400">0{item.step}</span>
                    </div>
                    <h3 className="mt-3.5 text-base font-bold text-[#16231E]">{item.title}</h3>
                    <p className="mt-1.5 text-xs text-slate-600">{item.summary}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    {item.tags.map((t) => (
                      <span key={t} className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-[#E2EAE6]">
                        <CheckCircle2 className="h-3 w-3 text-[#175240]" aria-hidden="true" />
                        {t}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Multi-Agent System */}
        <section id="multi-agent" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-6">
            <UiBadge variant="indigo">
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              Multi-Agent DAG
            </UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              Interactive Orchestration Flow
            </h2>
          </div>

          <MultiAgentGraph prefersReducedMotion={prefersReducedMotion} />
        </section>

        {/* 4. Core Features */}
        <section id="core-features" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-6">
            <UiBadge variant="teal">
              <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Core Features
            </UiBadge>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#16231E] sm:text-3xl">
              End-to-End Sourcing Reliability
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <UiCard key={feat.title} className={`${feat.span} p-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBE0D6] bg-[#EAF3EF] text-[#175240]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <UiBadge variant="slate">{feat.badge}</UiBadge>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#16231E]">{feat.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{feat.body}</p>
                </UiCard>
              );
            })}
          </div>
        </section>

        {/* 5, 6, 7, 8, 9 */}
        <TechArchitectureSections />

        {/* 10. Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <UiCard className="border-[#CBE0D6] bg-gradient-to-br from-[#EAF3EF] via-white to-indigo-50/70 p-8 sm:p-10">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#16231E] sm:text-3xl">
                Launch ProcurePilot Live
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Raise a purchase request and inspect multi-agent evaluations without mandatory login.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <UiButton to="/dashboard" variant="primary" size="lg">
                  Launch ProcurePilot
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </UiButton>
                <UiButton href={GITHUB_URL} target="_blank" rel="noreferrer" variant="secondary" size="lg">
                  <Github className="h-4 w-4" aria-hidden="true" />
                  View GitHub Repository
                </UiButton>
              </div>
            </div>
          </UiCard>
        </section>
      </main>

      <footer className="border-t border-[#E2EAE6] bg-white py-7">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <ProcurePilotMark className="h-7 w-7" />
            <span>ProcurePilot · Simulated Mock Purchase Orders only</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-[#175240]">Launch App</Link>
            <Link to="/requests/new" className="hover:text-[#175240]">AI Intake</Link>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-[#175240]">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
