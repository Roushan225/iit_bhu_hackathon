import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import DataTable from '../common/DataTable';
import { formatINR, getStatusVariant } from '../../utils/formatters';

export default function VendorPerformanceAnalytics({ vendors = [] }) {
  const columns = [
    {
      key: 'vendorName',
      label: 'Vendor Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#13294B]">{row.vendorName}</p>
          <p className="text-[11px] text-slate-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'totalPurchaseOrders',
      label: 'Total POs',
      align: 'right',
      render: (row) => <span className="font-semibold text-[#13294B] tabular-nums">{row.totalPurchaseOrders}</span>,
    },
    {
      key: 'totalProcurementValue',
      label: 'Procurement Value (₹)',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-[#13294B] tabular-nums">{formatINR(row.totalProcurementValue)}</span>
      ),
    },
    {
      key: 'onTimeDeliveryRate',
      label: 'On-Time Delivery',
      align: 'right',
      render: (row) =>
        row.onTimeDeliveryRate !== null ? (
          <span className="font-semibold text-[#0F766E] tabular-nums">{row.onTimeDeliveryRate}%</span>
        ) : (
          <span className="text-xs italic text-slate-400">Not Evaluated</span>
        ),
    },
    {
      key: 'completedOrders',
      label: 'Completed',
      align: 'right',
      render: (row) => <span className="text-xs font-semibold text-[#0F766E] tabular-nums">{row.completedOrders}</span>,
    },
    {
      key: 'pendingOrders',
      label: 'Pending',
      align: 'right',
      render: (row) => <span className="text-xs font-semibold text-[#B45309] tabular-nums">{row.pendingOrders}</span>,
    },
    {
      key: 'avgDeliveryTimeDays',
      label: 'Avg Delivery Time',
      align: 'right',
      render: (row) => <span className="text-xs text-slate-600 tabular-nums">{row.avgDeliveryTimeDays} days</span>,
    },
    {
      key: 'reliabilityScore',
      label: 'Reliability Score',
      render: (row) =>
        row.reliabilityScore !== null ? (
          <Badge variant={row.reliabilityScore >= 90 ? 'teal' : 'amber'}>{row.reliabilityScore}/100</Badge>
        ) : (
          <Badge variant="slate">Not Evaluated</Badge>
        ),
    },
    {
      key: 'complianceStatus',
      label: 'Compliance',
      render: (row) => <Badge variant={getStatusVariant(row.complianceStatus)}>{row.complianceStatus}</Badge>,
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Vendor Performance Analytics (Demo Metrics)"
        subtitle="Supplier comparison using existing demo metrics — unevaluated vendors display Not Evaluated instead of invented scores"
        action={<Badge variant="sky">Demo Supplier Telemetry</Badge>}
      />

      {/* Visual Vendor Comparison Bars */}
      <div className="border-b border-[#EDF3FA] bg-[#FAFBFD] px-6 py-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <div key={v.vendorId} className="rounded-xl border border-[#E2ECF7] bg-white p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#13294B] truncate">{v.vendorName}</span>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">{v.avgDeliveryTimeDays} days</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>On-Time Rate</span>
                <span className="font-semibold text-[#0F766E]">
                  {v.onTimeDeliveryRate !== null ? `${v.onTimeDeliveryRate}%` : 'Not Evaluated'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF3FA]">
                <div
                  className={`h-full rounded-full ${
                    v.onTimeDeliveryRate !== null
                      ? 'bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]'
                      : 'bg-slate-200'
                  }`}
                  style={{ width: `${v.onTimeDeliveryRate ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={vendors}
        keyField="vendorId"
        emptyTitle="No vendors match filters"
        emptyDescription="Select All Vendors or another category to inspect supplier performance."
      />
    </Card>
  );
}
