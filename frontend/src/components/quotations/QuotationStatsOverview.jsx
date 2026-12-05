import { AlertTriangle, CheckCircle2, Clock, FileSpreadsheet } from 'lucide-react';
import { Card, CardHeader, StatCard } from '../common/Card';
import Badge from '../common/Badge';
import { getStatusVariant } from '../../utils/formatters';

export default function QuotationStatsOverview({ quotations, recentActivity }) {
  const total = quotations.length;
  const pending = quotations.filter((q) => q.status === 'Pending').length;
  const verified = quotations.filter((q) => q.status === 'Verified').length;
  const flagged = quotations.filter((q) => q.status === 'Flagged').length;

  const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Quotations"
          value={total}
          change="Demo Dataset"
          trend="neutral"
          subtitle="Across active requisitions"
          icon={FileSpreadsheet}
          accent="sky"
        />
        <StatCard
          title="Pending Quotations"
          value={pending}
          change={`${pct(pending)}% of total`}
          trend="neutral"
          subtitle="Awaiting verification"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Verified Quotations"
          value={verified}
          change={`${pct(verified)}% ready`}
          trend="up"
          subtitle="Passed rule checks"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Flagged Quotations"
          value={flagged}
          change={flagged > 0 ? 'Discrepancies found' : 'No flags'}
          trend={flagged > 0 ? 'down' : 'up'}
          subtitle="Requires review"
          icon={AlertTriangle}
          accent="navy"
        />
      </div>

      {/* Status Overview + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Quotation Status Overview"
            subtitle="Distribution of verified, pending, and flagged supplier quotations (demonstration data)"
          />
          <div className="space-y-5 p-6">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#EDF3FA]">
              {verified > 0 && (
                <div
                  className="bg-gradient-to-r from-[#0D9488] to-[#14B8A6] transition-all duration-500"
                  style={{ width: `${pct(verified)}%` }}
                  title={`Verified: ${verified}`}
                />
              )}
              {pending > 0 && (
                <div
                  className="bg-[#60A5FA] transition-all duration-500"
                  style={{ width: `${pct(pending)}%` }}
                  title={`Pending: ${pending}`}
                />
              )}
              {flagged > 0 && (
                <div
                  className="bg-rose-400 transition-all duration-500"
                  style={{ width: `${pct(flagged)}%` }}
                  title={`Flagged: ${flagged}`}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#BDECE4] bg-[#E6F8F5]/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F766E]">Verified</span>
                  <span className="font-bold text-[#13294B] tabular-nums">{pct(verified)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-[#13294B] tabular-nums">{verified}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Clean totals &amp; valid terms</p>
              </div>

              <div className="rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2563EB]">Pending</span>
                  <span className="font-bold text-[#13294B] tabular-nums">{pct(pending)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-[#13294B] tabular-nums">{pending}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Queued for line-item audit</p>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-rose-700">Flagged</span>
                  <span className="font-bold text-[#13294B] tabular-nums">{pct(flagged)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-[#13294B] tabular-nums">{flagged}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Anomalies or missing fields</p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Quotation Activity" subtitle="Latest uploads and rule checks" />
          <div className="divide-y divide-[#EFF5FC] px-6 py-2">
            {recentActivity.slice(0, 4).map((item) => (
              <div key={item.id} className="py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">{item.quotationId}</span>
                  <Badge variant={getStatusVariant(item.type)}>{item.type}</Badge>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#13294B]">
                  {item.action} • {item.actor}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">{item.detail}</p>
                <p className="mt-1 text-[10px] text-slate-400">{item.time}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
