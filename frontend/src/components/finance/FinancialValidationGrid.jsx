import { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { formatINR, getStatusVariant } from '../../utils/formatters';

const STATUS_META = {
  'Within Budget': {
    icon: CheckCircle2,
    iconClass: 'text-[#0D9488] bg-[#E6F8F5]',
    borderClass: 'border-[#BDECE4]',
  },
  'Over Budget': {
    icon: AlertTriangle,
    iconClass: 'text-amber-600 bg-[#FFF7E8]',
    borderClass: 'border-[#FDE2B8]',
  },
  'Insufficient Budget': {
    icon: AlertCircle,
    iconClass: 'text-rose-600 bg-rose-50',
    borderClass: 'border-rose-200',
  },
  'Pending Validation': {
    icon: Clock,
    iconClass: 'text-[#5B21B6] bg-[#F3F0FF]',
    borderClass: 'border-[#DDD6FE]',
  },
};

export default function FinancialValidationGrid({ reviews, onSelectReview }) {
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return reviews;
    return reviews.filter((r) => r.budgetStatus === statusFilter);
  }, [reviews, statusFilter]);

  return (
    <Card>
      <CardHeader
        title="Financial Validation Results"
        subtitle="Budget headroom and cost validation across purchase requests (demo)"
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', 'Within Budget', 'Over Budget', 'Insufficient Budget', 'Pending Validation'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  statusFilter === st
                    ? 'bg-[#1E1B4B] text-white'
                    : 'border border-[#E4E6F1] bg-white text-slate-600 hover:bg-[#F3F0FF]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
        {filtered.map((rev) => {
          const meta = STATUS_META[rev.budgetStatus] || STATUS_META['Pending Validation'];
          const Icon = meta.icon;

          return (
            <button
              key={rev.id}
              type="button"
              onClick={() => onSelectReview(rev)}
              className={`flex flex-col justify-between gap-3 rounded-2xl border ${meta.borderClass} bg-[#FAFBFD] p-4 text-left transition hover:bg-white hover:shadow-xs`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.iconClass}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-bold text-[#5B21B6]">{rev.requestId}</span>
                    <h4 className="truncate text-sm font-bold text-[#1E1B4B]">{rev.itemName}</h4>
                    <p className="text-[11px] text-slate-500">{rev.department}</p>
                  </div>
                </div>
                <Badge variant={getStatusVariant(rev.budgetStatus)} dot>
                  {rev.budgetStatus}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-white p-3 text-xs w-full border border-[#EDF3FA] tabular-nums">
                <div>
                  <span className="block text-[10px] text-slate-400">Est. Purchase Amount</span>
                  <span className="font-bold text-[#1E1B4B]">{formatINR(rev.requestedAmount)}</span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Available Dept Budget</span>
                  <span className="font-bold text-[#0F766E]">{formatINR(rev.availableBudget)}</span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">{rev.validationSummary}</p>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
