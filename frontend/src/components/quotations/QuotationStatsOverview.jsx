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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Quotations"
          value={total}
          change="Saved records"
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
          accent="rose"
        />
      </div>

      {/* Status Overview + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Quotation Status Overview"
            subtitle="Distribution of saved supplier quotations by review status"
          />
          <div className="space-y-5 p-6">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
              {verified > 0 && (
                <div
                  className="bg-[#2DD4BF] transition-all duration-500"
                  style={{ width: `${pct(verified)}%` }}
                  title={`Verified: ${verified}`}
                />
              )}
              {pending > 0 && (
                <div
                  className="bg-blue-400 transition-all duration-500"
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
              <div className="rounded-xl border border-[#2DD4BF]/25 bg-[#06070A] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2DD4BF]">Verified</span>
                  <span className="font-bold text-white tabular-nums">{pct(verified)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-white tabular-nums">{verified}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Clean totals &amp; valid terms</p>
              </div>

              <div className="rounded-xl border border-blue-400/25 bg-[#06070A] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-blue-400">Pending</span>
                  <span className="font-bold text-white tabular-nums">{pct(pending)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-white tabular-nums">{pending}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Queued for line-item audit</p>
              </div>

              <div className="rounded-xl border border-rose-500/25 bg-[#06070A] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-rose-400">Flagged</span>
                  <span className="font-bold text-white tabular-nums">{pct(flagged)}%</span>
                </div>
                <p className="font-display mt-1.5 text-xl font-bold text-white tabular-nums">{flagged}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Anomalies or missing fields</p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Quotation Activity" subtitle="Latest uploads and rule checks" />
          <div className="divide-y divide-white/[0.04] px-6 py-2">
            {recentActivity.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Upload or review a quotation in this session to see activity updates here.
              </p>
            ) : (
              recentActivity.slice(0, 4).map((item) => (
                <div key={item.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#2DD4BF]">{item.quotationId}</span>
                    <Badge variant={getStatusVariant(item.type)}>{item.type}</Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">
                    {item.action} • {item.actor}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{item.detail}</p>
                  <p className="mt-1 text-[10px] text-slate-500">{item.time}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
