import { AlertTriangle, Bot, CheckCircle2, Clock, Play, Sparkles, Workflow } from 'lucide-react';
import { StatCard } from '../common/Card';

export default function AIOverviewStats({ workflows, onStartWorkflow, simulating }) {
  const total = workflows.length;
  const running = workflows.filter((w) => w.status === 'Running').length;
  const completed = workflows.filter((w) => w.status === 'Completed').length;
  const attention = workflows.filter((w) => w.status === 'Needs Attention').length;

  return (
    <div className="space-y-5">
      {/* Command Center Highlight Banner */}
      <div className="rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#EAF3FF] via-[#F6FAFF] to-[#E6F8F5] p-6 shadow-[0_8px_30px_rgba(59,130,246,0.06)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE2FA] bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              Frontend Multi-Agent Simulation (Demo Mode)
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#13294B]">
              AI Procurement Command Center
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Visual orchestration across Procurement, Vendor Research, Finance, and Compliance agents. All agent runs,
              tool plans, and recommendations use controlled demonstration state prior to LangGraph + Gemini integration.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onStartWorkflow}
              disabled={simulating}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#14B8A6] px-5 py-3 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(59,130,246,0.28)] transition hover:brightness-105 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {simulating ? 'Simulation In Progress...' : 'Start New Workflow'}
            </button>
          </div>
        </div>
      </div>

      {/* 5 Overview KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Workflows"
          value={total}
          subtitle="Demonstration runs"
          icon={Workflow}
          accent="sky"
        />
        <StatCard
          title="Running Workflows"
          value={running}
          change={running > 0 ? 'Active simulation' : 'Idle'}
          trend="neutral"
          subtitle="Executing graph"
          icon={Bot}
          accent="navy"
        />
        <StatCard
          title="Completed Workflows"
          value={completed}
          change={`${total > 0 ? Math.round((completed / total) * 100) : 0}% finished`}
          trend="up"
          subtitle="Ready for review"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Needs Attention"
          value={attention}
          change={attention > 0 ? 'Flagged checks' : 'All clear'}
          trend={attention > 0 ? 'down' : 'up'}
          subtitle="Policy / variance flags"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Avg Completion Time"
          value="4.2s"
          change="Demo Data"
          trend="neutral"
          subtitle="Simulated pipeline speed"
          icon={Clock}
          accent="sky"
        />
      </div>
    </div>
  );
}
