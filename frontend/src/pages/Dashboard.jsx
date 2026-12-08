import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  DollarSign,
  FilePlus2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader, StatCard } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { LoadingSkeleton } from '../components/common/StateFeedback';
import { SpendingComparisonChart } from '../components/charts/Charts';
import { ANALYTICS_DATA } from '../data/mockData';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function Dashboard() {
  const {
    user,
    purchaseRequests,
    requestsLoading,
    requestsError,
    loadPurchaseRequests,
    purchaseOrders,
    vendors,
    activityLogs,
  } = useProcurement();

  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const pendingPOs = purchaseOrders.filter((po) => po.status === 'Pending Approval');
  const pendingRequestsCount = purchaseRequests.filter((r) =>
    ['Pending', 'Under Review'].includes(r.status)
  ).length;
  const totalSpendYTD = ANALYTICS_DATA.monthlySpend.reduce((acc, m) => acc + m.actual, 0);
  const totalSavingsYTD = ANALYTICS_DATA.monthlySpend.reduce((acc, m) => acc + m.savings, 0);

  const requestColumns = [
    {
      key: 'requestId',
      label: 'Request ID',
      render: (row) => <span className="font-mono text-xs font-semibold text-[#2563EB]">{row.requestId}</span>,
    },
    {
      key: 'title',
      label: 'Request & Department',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.itemName} • {row.department} • Qty {row.quantity}
          </p>
        </div>
      ),
    },
    {
      key: 'estimatedTotalCost',
      label: 'Estimated Total',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#13294B] tabular-nums">
          {formatCurrency(row.estimatedTotalCost)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-7">
      {/* Highlighted Pastel Gradient Banner */}
      <div className="relative overflow-hidden rounded-[20px] border border-[#CFE2FA] bg-gradient-to-br from-[#E9F3FF] via-[#F5FAFF] to-[#E6F8F5] p-6 sm:p-7 shadow-[0_8px_30px_rgba(59,130,246,0.06)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE2FA] bg-white/80 px-3 py-1 text-[11px] font-semibold text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5 text-[#14B8A6]" />
              Autonomous Procurement &amp; Vendor Recovery
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#13294B]">
              Welcome back, {user.name.split(' ')[0]}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Purchase Requests are synced live with Supabase Postgres.{' '}
              <span className="font-semibold text-[#13294B]">{purchaseRequests.length} request(s)</span> recorded and{' '}
              <span className="font-semibold text-[#0F766E]">{pendingRequestsCount} awaiting review</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadPurchaseRequests()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCE7F5] bg-white/90 px-4 py-2.5 text-xs font-semibold text-[#13294B] shadow-2xs transition hover:bg-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#3B82F6] ${requestsLoading ? 'animate-spin' : ''}`} />
              Sync Requests
            </button>
            <Link
              to="/requests/new"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105"
            >
              <FilePlus2 className="h-4 w-4" />
              New Purchase Request
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Sample 6-Month Procurement Spend"
          value={formatCurrency(totalSpendYTD)}
          change="-12.4% vs cap"
          trend="up"
          subtitle="Illustrative numbers, not database records"
          icon={DollarSign}
          accent="sky"
        />
        <StatCard
          title="Submitted Purchase Requests"
          value={requestsLoading ? '...' : purchaseRequests.length}
          change={`${pendingRequestsCount} pending/review`}
          trend="neutral"
          subtitle="Live Supabase records"
          icon={Bot}
          accent="navy"
        />
        <StatCard
          title="Sample Pending Approvals"
          value={pendingPOs.length}
          change={pendingPOs.length > 0 ? 'Needs review' : 'All clear'}
          trend={pendingPOs.length > 0 ? 'down' : 'up'}
          subtitle="Human-in-the-loop"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Sample AI Savings & Recovery"
          value={formatCurrency(totalSavingsYTD)}
          change="+18.6% efficiency"
          trend="up"
          subtitle="Negotiated & recovered"
          icon={TrendingUp}
          accent="teal"
        />
      </div>

      {/* Spending Overview + Pending Approvals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Spending Overview"
            subtitle="Illustrative monthly values; not calculated from saved procurement records"
            action={
              <Link
                to="/analytics"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EBF4FF]"
              >
                Full Analytics <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="p-6">
            {requestsLoading ? <LoadingSkeleton rows={4} /> : <SpendingComparisonChart data={ANALYTICS_DATA.monthlySpend} />}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Pending Approvals"
            subtitle="Orders awaiting manager sign-off"
            action={
              <Link
                to="/approvals"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EBF4FF]"
              >
                Review All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="space-y-2.5 p-4">
            {pendingPOs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CheckCircle2 className="h-9 w-9 text-[#14B8A6]" />
                <p className="mt-2.5 text-xs font-bold text-[#13294B]">Approval queue cleared</p>
                <p className="mt-0.5 text-xs text-slate-500">No purchase orders waiting for review.</p>
              </div>
            ) : (
              pendingPOs.map((po) => (
                <Link
                  key={po.id}
                  to="/approvals"
                  className="flex flex-col gap-2 rounded-2xl border border-[#E8F0FA] bg-[#F8FBFF] p-4 transition-all hover:border-[#CFE2FA] hover:bg-[#F1F7FF]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB]">{po.id}</span>
                    <span className="text-sm font-bold text-[#13294B] tabular-nums">
                      {formatCurrency(po.totalAmount)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#13294B] line-clamp-1">{po.title}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">{po.vendorName}</span>
                    {po.recoveryApplied && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F8F5] px-2 py-0.5 font-semibold text-[#0F766E]">
                        <ShieldAlert className="h-3 w-3" />
                        Recovered
                      </span>
                    )}
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Recent Purchase Requests (Live from Backend) + Vendor Performance & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent Purchase Requests"
            subtitle="Live requisitions fetched from Supabase — click a row to inspect or update its status"
            action={
              <Link
                to="/requests"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EBF4FF]"
              >
                All Requests <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <DataTable
            columns={requestColumns}
            data={purchaseRequests.slice(0, 6)}
            keyField="_id"
            loading={requestsLoading}
            error={requestsError}
            onRetry={() => loadPurchaseRequests()}
            emptyTitle="No purchase requests yet"
            emptyDescription="Create your first purchase request to save it in Supabase and list it here."
            onRowClick={(row) => setSelectedRequestId(row._id)}
          />
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Vendor Reliability"
              subtitle="Top suppliers by score"
              action={
                <Link to="/vendors" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  View all
                </Link>
              }
            />
            <div className="space-y-4 p-6">
              {vendors.length === 0 ? (
                <p className="text-xs text-slate-500">No vendors registered yet.</p>
              ) : (
                vendors.slice(0, 4).map((vendor) => {
                  const isEvaluated =
                    vendor.totalOrders > 0 && vendor.reliabilityScore !== null && vendor.reliabilityScore !== undefined;
                  return (
                    <div key={vendor._id || vendor.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-semibold text-[#13294B]">
                          {vendor.companyName || vendor.name}
                        </span>
                        <span className="font-bold text-[#0F766E] tabular-nums">
                          {isEvaluated ? `${vendor.reliabilityScore}%` : 'Not Evaluated'}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF3FA]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isEvaluated ? 'bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]' : 'bg-slate-200'
                          }`}
                          style={{ width: `${isEvaluated ? vendor.reliabilityScore : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent Activity"
              subtitle="Latest agent & manager updates"
              action={
                <Link to="/activity-logs" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  Timeline
                </Link>
              }
            />
            <div className="divide-y divide-[#EFF5FC] px-6 py-2">
              {activityLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#13294B]">{log.actor}</span>
                    <span className="rounded-full bg-[#F2F7FD] px-2 py-0.5 font-mono text-[10px] text-slate-500">
                      {log.timestamp.slice(11, 16)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-1">{log.action}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <RequestDetailModal
        requestId={selectedRequestId}
        isOpen={Boolean(selectedRequestId)}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
