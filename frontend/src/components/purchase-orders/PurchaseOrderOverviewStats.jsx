import {
  CheckCircle2,
  Clock,
  FileEdit,
  FilePlus2,
  IndianRupee,
  ReceiptText,
  Send,
} from 'lucide-react';
import { StatCard } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function PurchaseOrderOverviewStats({ orders = [], onCreatePO }) {
  const totalCount = orders.length;
  const draftCount = orders.filter((o) => o.status === 'Draft').length;
  const awaitingCount = orders.filter((o) => o.status === 'Awaiting Approval').length;
  const approvedCount = orders.filter((o) => o.status === 'Approved').length;
  const submittedCount = orders.filter((o) => o.status === 'Submitted').length;

  // Exclude cancelled/rejected orders from committed active PO value, or show active total clearly
  const totalPoValue = orders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1E1B4B]">
            Purchase Order Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate, edit, preview, and govern purchase orders with Approval Center gating (Demo figures in ₹).
          </p>
        </div>

        <button
          type="button"
          onClick={onCreatePO}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5B21B6] to-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(91,33,182,0.24)] transition hover:brightness-105"
        >
          <FilePlus2 className="h-4 w-4" />
          Create Purchase Order
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total Purchase Orders"
          value={totalCount}
          subtitle="All tracked orders"
          icon={ReceiptText}
          accent="navy"
        />
        <StatCard
          title="Draft Purchase Orders"
          value={draftCount}
          subtitle="Editable drafts"
          icon={FileEdit}
          accent="sky"
        />
        <StatCard
          title="Awaiting Approval"
          value={awaitingCount}
          subtitle="In Approval Center"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Approved Purchase Orders"
          value={approvedCount}
          subtitle="Ready for dispatch"
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Submitted Purchase Orders"
          value={submittedCount}
          subtitle="Dispatched (demo)"
          icon={Send}
          accent="sky"
        />
        <StatCard
          title="Total PO Value"
          value={formatINR(totalPoValue, true)}
          subtitle="Active order value (₹)"
          icon={IndianRupee}
          accent="teal"
        />
      </div>
    </div>
  );
}
