import { Award, Clock, DollarSign, ShieldCheck } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import { CategoryDonutChart, CycleTimeTrendChart, SpendingComparisonChart } from '../components/charts/Charts';
import { ANALYTICS_DATA } from '../data/mockData';
import { formatCurrency } from '../utils/formatters';

export default function Analytics() {
  const { vendors } = useProcurement();

  const totalBudget = ANALYTICS_DATA.monthlySpend.reduce((s, m) => s + m.budget, 0);
  const totalActual = ANALYTICS_DATA.monthlySpend.reduce((s, m) => s + m.actual, 0);
  const totalSavings = ANALYTICS_DATA.monthlySpend.reduce((s, m) => s + m.savings, 0);
  const evaluatedVendors = vendors.filter(
    (v) => v.totalOrders > 0 && v.reliabilityScore !== null && v.reliabilityScore !== undefined
  );
  const avgReliability =
    evaluatedVendors.length > 0
      ? Math.round(evaluatedVendors.reduce((s, v) => s + v.reliabilityScore, 0) / evaluatedVendors.length)
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Procurement Analytics</h2>
        <p className="mt-1 text-sm text-slate-500">
          Spend efficiency, category allocation, supplier reliability, and autonomous cycle-time compression.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="6-Month Actual Spend"
          value={formatCurrency(totalActual)}
          change={`${Math.round(((totalBudget - totalActual) / totalBudget) * 100)}% under cap`}
          trend="up"
          subtitle={`Budget: ${formatCurrency(totalBudget)}`}
          icon={DollarSign}
          accent="sky"
        />
        <StatCard
          title="Negotiated & Recovery Savings"
          value={formatCurrency(totalSavings)}
          change="+14.2% QoQ"
          trend="up"
          subtitle="Automated benchmarking"
          icon={Award}
          accent="teal"
        />
        <StatCard
          title="Avg Procurement Cycle"
          value="3.2 hrs"
          change="-93% vs manual"
          trend="up"
          subtitle="Down from 51h baseline"
          icon={Clock}
          accent="navy"
        />
        <StatCard
          title="Supplier Reliability Index"
          value={avgReliability !== null ? `${avgReliability}/100` : 'Not Evaluated'}
          change={evaluatedVendors.length > 0 ? `${evaluatedVendors.length} evaluated` : 'Awaiting orders'}
          trend={evaluatedVendors.length > 0 ? 'up' : 'neutral'}
          subtitle={`Across ${vendors.length} registered vendors`}
          icon={ShieldCheck}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Monthly Budget vs. Actual Spend"
            subtitle="Hover bars to inspect monthly variance and AI cost savings"
          />
          <div className="p-6">
            <SpendingComparisonChart data={ANALYTICS_DATA.monthlySpend} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Spend by Category"
            subtitle="Year-to-date procurement distribution across cost centers"
          />
          <div className="p-6">
            <CategoryDonutChart data={ANALYTICS_DATA.categorySpend} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Autonomous Cycle Time Trend"
            subtitle="Legacy manual sourcing workflow vs. ProcurePilot multi-agent pipeline"
          />
          <div className="p-6">
            <CycleTimeTrendChart data={ANALYTICS_DATA.cycleTimeTrend} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Vendor Performance Scorecard"
            subtitle="On-time delivery rate and reliability ranking"
          />
          <div className="space-y-4 p-6">
            {vendors.length === 0 ? (
              <p className="text-xs text-slate-500">No vendors registered yet.</p>
            ) : (
              vendors.map((v) => {
                const isEvaluated =
                  v.totalOrders > 0 && v.reliabilityScore !== null && v.reliabilityScore !== undefined;
                return (
                  <div key={v._id || v.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#13294B]">{v.companyName || v.name}</span>
                      <span className="text-slate-500 tabular-nums">
                        {v.deliveryTime} •{' '}
                        <strong className="text-[#0F766E]">
                          {isEvaluated ? `${v.reliabilityScore}%` : 'Not Evaluated'}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF3FA]">
                      <div
                        className={`h-full rounded-full ${
                          isEvaluated ? 'bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]' : 'bg-slate-200'
                        }`}
                        style={{ width: `${isEvaluated ? v.reliabilityScore : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
