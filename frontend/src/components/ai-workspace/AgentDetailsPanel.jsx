import { AlertTriangle, CheckCircle2, Clock, Sparkles, Wrench } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { getStatusVariant } from '../../utils/formatters';

export default function AgentDetailsPanel({ agent, isOpen, onClose }) {
  if (!agent) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={agent.name}
      subtitle={`${agent.role} • Demonstration Agent Profile`}
      maxWidth="max-w-3xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
        >
          Close
        </button>
      }
    >
      <div className="space-y-5 text-xs">
        {/* Status & Description */}
        <div className="rounded-2xl border border-[#DCE3DF] bg-[#F7FAF8] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant={getStatusVariant(agent.status)} dot>
              Demo Status: {agent.status}
            </Badge>
            <span className="font-mono text-[11px] text-slate-500">
              Completed Tasks: <strong className="text-[#16231E]">{agent.completedTasksCount}</strong> • Last Active:{' '}
              {agent.lastActivity}
            </span>
          </div>
          <p className="leading-relaxed text-slate-700">{agent.description}</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Responsibilities */}
          <div className="rounded-2xl border border-[#E7ECE9] bg-white p-4 space-y-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Responsibilities</p>
            <ul className="space-y-2">
              {agent.responsibilities.map((r) => (
                <li key={r} className="flex items-start gap-2 text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#217A5E]" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Planned Tools */}
          <div className="rounded-2xl border border-[#E7ECE9] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Wrench className="h-3.5 w-3.5 text-[#1B5E4A]" />
                Planned Tools (Future AI)
              </p>
              <span className="rounded-full bg-[#F5F8F6] px-2 py-0.5 text-[10px] font-semibold text-[#175240]">
                Not Connected
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {agent.plannedTools.map((tool) => (
                <span
                  key={tool}
                  className="rounded-full border border-[#DCE3DF] bg-[#F8FAF9] px-3 py-1 font-mono text-[11px] font-medium text-[#16231E]"
                >
                  {tool}()
                </span>
              ))}
            </div>
            <p className="pt-1 text-[11px] text-slate-500">
              These tool interfaces will be executed via LangGraph + Gemini when backend AI orchestration is connected.
            </p>
          </div>
        </div>

        {/* Findings & Warnings */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#CEE2D8] bg-[#F4F9FF] p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#175240]">
              <Sparkles className="h-3.5 w-3.5" />
              Demonstration Findings
            </p>
            <ul className="space-y-1.5 text-slate-700">
              {agent.findings.map((f, idx) => (
                <li key={idx}>• {f}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#FDE2B8] bg-[#FFF7E8]/70 p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              Warnings
            </p>
            {agent.warnings.length === 0 ? (
              <p className="text-slate-500">No warnings recorded for this agent.</p>
            ) : (
              <ul className="space-y-1.5 text-amber-900">
                {agent.warnings.map((w, idx) => (
                  <li key={idx}>• {w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Recent Activities & Task History */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E7ECE9] bg-white p-4 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recent Activities</p>
            <ul className="space-y-1.5 text-slate-600">
              {agent.recentActivities.map((act, idx) => (
                <li key={idx}>• {act}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E7ECE9] bg-white p-4 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Task History</p>
            <div className="space-y-2">
              {agent.taskHistory.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F8FAF9] px-3 py-2">
                  <div>
                    <p className="font-semibold text-[#16231E]">{t.task}</p>
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" /> {t.time}
                    </p>
                  </div>
                  <Badge variant={getStatusVariant(t.outcome)}>{t.outcome}</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
