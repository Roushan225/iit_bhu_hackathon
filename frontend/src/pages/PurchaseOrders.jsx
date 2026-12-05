import { useMemo, useState } from 'react';
import { Eye, FileText, Printer, ShieldAlert } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function PurchaseOrders() {
  const { purchaseOrders } = useProcurement();
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedPO, setSelectedPO] = useState(null);

  const filteredPOs = useMemo(() => {
    if (statusFilter === 'All') return purchaseOrders;
    return purchaseOrders.filter((po) => po.status === statusFilter);
  }, [purchaseOrders, statusFilter]);

  const columns = [
    {
      key: 'id',
      label: 'PO Number',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-bold text-[#2563EB]">{row.id}</span>
          <p className="font-mono text-[11px] text-slate-400">{row.requestId}</p>
        </div>
      ),
    },
    {
      key: 'title',
      label: 'Order & Supplier',
      render: (row) => (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#13294B]">{row.title}</span>
            {row.recoveryApplied && (
              <Badge variant="sky">
                <ShieldAlert className="h-3 w-3" />
                Recovered
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {row.vendorName} • {row.department}
          </p>
        </div>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Total Value',
      align: 'right',
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="font-bold text-[#13294B]">{formatCurrency(row.totalAmount)}</p>
          <p className="text-[11px] text-slate-400">{row.paymentTerms}</p>
        </div>
      ),
    },
    {
      key: 'deliveryDate',
      label: 'Target Delivery',
      render: (row) => <span className="font-mono text-xs text-slate-600">{row.deliveryDate}</span>,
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
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedPO(row);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#13294B] transition hover:bg-[#F2F7FD]"
        >
          <Eye className="h-3.5 w-3.5 text-[#3B82F6]" />
          Details
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Purchase Orders</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review AI-generated purchase order drafts, approved dispatches, and delivery progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Pending Approval', 'Approved', 'In Transit', 'Delivered'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === status
                  ? 'bg-[#13294B] text-white'
                  : 'border border-[#DCE7F5] bg-white text-slate-600 hover:bg-[#F2F7FD]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader title="Order Register" subtitle={`Showing ${filteredPOs.length} purchase order(s)`} />
        <DataTable
          columns={columns}
          data={filteredPOs}
          onRowClick={(row) => setSelectedPO(row)}
          emptyTitle="No purchase orders in this status"
        />
      </Card>

      {/* PO Detail Modal */}
      <Modal
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPO(null)}
        title={selectedPO ? `Purchase Order ${selectedPO.id}` : ''}
        subtitle={selectedPO ? `Requisition ${selectedPO.requestId} • ${selectedPO.department}` : ''}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-4 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#F4F8FE]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print PO
            </button>
            <button
              type="button"
              onClick={() => setSelectedPO(null)}
              className="rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
            >
              Close
            </button>
          </>
        }
      >
        {selectedPO && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE7F5] bg-[#F6FAFF] p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Assigned Supplier</p>
                <p className="mt-0.5 text-sm font-bold text-[#13294B]">{selectedPO.vendorName}</p>
              </div>
              <Badge variant={getStatusVariant(selectedPO.status)} dot>
                {selectedPO.status}
              </Badge>
            </div>

            {selectedPO.recoveryApplied && selectedPO.recoveryNote && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] p-3.5 text-xs text-[#13294B]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div>
                  <span className="font-bold">Vendor Recovery Applied:</span> {selectedPO.recoveryNote}
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-[#E2ECF7]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6FAFF] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3 text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF5FC]">
                  {selectedPO.lineItems.map((item) => (
                    <tr key={item.sku}>
                      <td className="px-4 py-3 font-mono text-slate-500">{item.sku}</td>
                      <td className="px-4 py-3 font-semibold text-[#13294B]">{item.description}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.qty}</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatCurrency(item.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-2xl border border-[#EDF3FA] bg-[#FAFBFD] p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="block text-slate-400">Requester</span>
                <span className="font-semibold text-[#13294B]">{selectedPO.requester}</span>
              </div>
              <div>
                <span className="block text-slate-400">Payment Terms</span>
                <span className="font-semibold text-[#13294B]">{selectedPO.paymentTerms}</span>
              </div>
              <div>
                <span className="block text-slate-400">Compliance</span>
                <span className="font-bold text-[#0F766E]">{selectedPO.complianceScore}/100</span>
              </div>
              <div className="text-right">
                <span className="block text-slate-400">Total Landed PO</span>
                <span className="font-display text-lg font-extrabold text-[#2563EB] tabular-nums">
                  {formatCurrency(selectedPO.totalAmount)}
                </span>
              </div>
            </div>

            {selectedPO.managerNotes && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#E2ECF7] bg-[#F7FAFF] p-3.5 text-xs text-slate-700">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
                <div>
                  <span className="font-bold text-[#13294B]">Manager Note:</span> {selectedPO.managerNotes}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
