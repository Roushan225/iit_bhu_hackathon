import { ArrowRight, Bot, CheckCircle2, Clock, SearchCheck, ShieldCheck, Wallet } from 'lucide-react';
import Badge from '../common/Badge';
import { Card } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

const AGENT_THEME = {
  'agent-procurement': {
    icon: Bot,
    iconBox: 'from-[#F3F0FF] to-[#EDE9FE] text-[#5B21B6] border-[#DDD6FE]',
  },
  'agent-research': {
    icon: SearchCheck,
    iconBox: 'from-[#E6F8F5] to-[#D1F4EE] text-[#0D9488] border-[#BDECE4]',
  },
  'agent-finance': {
    icon: Wallet,
    iconBox: 'from-[#F3F0FF] to-[#E6F8F5] text-[#5B21B6] border-[#DDD6FE]',
  },
  'agent-compliance': {
    icon: ShieldCheck,
    iconBox: 'from-[#EEF2F9] to-[#E4ECF7] text-[#1E1B4B] border-[#D4DFEE]',
  },
};

export default function AgentCard({ agent, isHighlighted = false, onViewDetails }) {
  const theme = AGENT_THEME[agent.id] || AGENT_THEME['agent-procurement'];
  const Icon = theme.icon;

  return (
    <Card
      hover
      className={`flex flex-col justify-between p-6 transition-all ${
        isHighlighted ? 'border-[#4F46E5] ring-4 ring-[#4F46E5]/12' : ''
      }`}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br ${theme.iconBox}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-sm font-bold text-[#1E1B4B]">{agent.name}</h3>
              <p className="truncate text-xs text-slate-500">{agent.role}</p>
            </div>
          </div>

          <Badge variant={getStatusVariant(agent.status)} dot>
            {agent.status}
          </Badge>
        </div>

        {/* Responsibilities */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Core Responsibilities</p>
          <ul className="mt-2 space-y-1.5">
            {agent.responsibilities.slice(0, 3).map((resp) => (
              <li key={resp} className="flex items-start gap-2 text-xs text-slate-600">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14B8A6]" />
                <span>{resp}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Footer Metrics + Action */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF3FA] pt-4">
        <div className="flex items-center gap-4 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#4F46E5]" />
            {agent.lastActivity}
          </span>
          <span>
            Tasks: <strong className="text-[#1E1B4B] tabular-nums">{agent.completedTasksCount}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(agent)}
          className="inline-flex items-center gap-1 rounded-xl border border-[#E4E6F1] bg-[#F9F8FC] px-3 py-1.5 text-xs font-semibold text-[#5B21B6] transition hover:bg-[#F3F0FF]"
        >
          View Details
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </Card>
  );
}
