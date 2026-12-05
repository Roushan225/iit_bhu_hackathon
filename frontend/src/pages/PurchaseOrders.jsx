import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import PurchaseOrderDetailModal from '../components/purchase-orders/PurchaseOrderDetailModal';
import PurchaseOrderDirectoryTable from '../components/purchase-orders/PurchaseOrderDirectoryTable';
import PurchaseOrderFormModal from '../components/purchase-orders/PurchaseOrderFormModal';
import PurchaseOrderOverviewStats from '../components/purchase-orders/PurchaseOrderOverviewStats';
import {
  DEMO_PURCHASE_ORDERS,
  getPoQuotationOptions,
  getPoRequestOptions,
  getPoVendorOptions,
} from '../data/purchaseOrderData';

function nowTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 16);
}

export default function PurchaseOrders() {
  const { purchaseRequests, vendors, user } = useProcurement();

  const [orders, setOrders] = useState(DEMO_PURCHASE_ORDERS);
  const [selectedPoId, setSelectedPoId] = useState(null);
  const [formState, setFormState] = useState({ open: false, mode: 'create', targetPO: null });
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const requestOptions = useMemo(() => getPoRequestOptions(purchaseRequests), [purchaseRequests]);
  const vendorOptions = useMemo(() => getPoVendorOptions(vendors), [vendors]);
  const quotationOptions = useMemo(() => getPoQuotationOptions(), []);

  const selectedPO = useMemo(
    () => orders.find((po) => po.id === selectedPoId) || null,
    [orders, selectedPoId]
  );

  const actorName = user?.name ? `${user.name} (Demo User)` : 'Aarav Mehta (Demo User)';

  const notify = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((curr) => (curr.message === message ? { type: '', message: '' } : curr));
    }, 5000);
  };

  const openCreateModal = () => {
    setFormState({ open: true, mode: 'create', targetPO: null });
  };

  const openEditModal = (po) => {
    if (po.status !== 'Draft') {
      notify(
        'error',
        `Editing Blocked: ${po.poNumber} is "${po.status}". Only Draft purchase orders can be edited.`
      );
      return;
    }
    setSelectedPoId(null);
    setFormState({ open: true, mode: 'edit', targetPO: po });
  };

  const openDuplicateModal = (po) => {
    setSelectedPoId(null);
    setFormState({ open: true, mode: 'duplicate', targetPO: po });
  };

  const handleSavePO = (payload) => {
    if (formState.mode === 'edit' && formState.targetPO) {
      const targetId = formState.targetPO.id;
      setOrders((prev) =>
        prev.map((po) => {
          if (po.id !== targetId) return po;
          return {
            ...po,
            ...payload,
            activityHistory: [
              ...(po.activityHistory || []),
              {
                id: `ACT-${Date.now()}`,
                eventType: 'edited',
                title: 'PO Edited',
                actor: actorName,
                timestamp: nowTimestamp(),
                description: `Updated draft line items/terms (Final total: ₹${payload.totalAmount.toLocaleString('en-IN')}).`,
              },
            ],
          };
        })
      );
      setFormState({ open: false, mode: 'create', targetPO: null });
      notify('success', `Draft ${payload.poNumber} saved locally.`);
      return;
    }

    const newPo = {
      ...payload,
      id: payload.poNumber,
      status: 'Draft',
      approvedBy: null,
      approvedAt: null,
      submittedAt: null,
      activityHistory: [
        {
          id: `ACT-${Date.now()}`,
          eventType: 'created',
          title: formState.mode === 'duplicate' ? 'PO Duplicated as Draft' : 'PO Created',
          actor: actorName,
          timestamp: nowTimestamp(),
          description: `Created Draft PO ${payload.poNumber} for ${payload.vendorName} (${payload.requestId}).`,
        },
      ],
    };

    setOrders((prev) => [newPo, ...prev]);
    setFormState({ open: false, mode: 'create', targetPO: null });
    notify('success', `Draft Purchase Order ${newPo.poNumber} created in local state.`);
  };

  const handleSendForApproval = (poId) => {
    const target = orders.find((po) => po.id === poId);
    if (!target || target.status !== 'Draft') return;

    setOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: 'Awaiting Approval',
              activityHistory: [
                ...(po.activityHistory || []),
                {
                  id: `ACT-${Date.now()}`,
                  eventType: 'approval_requested',
                  title: 'Sent for Approval',
                  actor: actorName,
                  timestamp: nowTimestamp(),
                  description: 'Routed to Approval Center for manager authorization (demo workflow).',
                },
              ],
            }
          : po
      )
    );
    notify('success', `${target.poNumber} sent to Approval Center (Demo status: Awaiting Approval).`);
  };

  const handleSimulateApprove = (poId) => {
    const target = orders.find((po) => po.id === poId);
    if (!target || target.status !== 'Awaiting Approval') return;
    const today = new Date().toISOString().slice(0, 10);

    setOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: 'Approved',
              approvedBy: 'Approval Center (Demo Approver)',
              approvedAt: today,
              activityHistory: [
                ...(po.activityHistory || []),
                {
                  id: `ACT-${Date.now()}`,
                  eventType: 'approved',
                  title: 'Approved in Approval Center (Demo)',
                  actor: 'Meera Iyer (Simulated Approver)',
                  timestamp: nowTimestamp(),
                  description: 'Approval gate satisfied; Purchase Order is now eligible for submission.',
                },
              ],
            }
          : po
      )
    );
    notify('success', `${target.poNumber} approved (Demo). It can now be submitted.`);
  };

  const handleSimulateReject = (poId) => {
    const target = orders.find((po) => po.id === poId);
    if (!target || target.status !== 'Awaiting Approval') return;

    setOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: 'Rejected',
              approvedBy: 'Approval Center (Demo)',
              approvedAt: new Date().toISOString().slice(0, 10),
              activityHistory: [
                ...(po.activityHistory || []),
                {
                  id: `ACT-${Date.now()}`,
                  eventType: 'rejected',
                  title: 'Rejected in Approval Center (Demo)',
                  actor: 'Meera Iyer (Simulated Approver)',
                  timestamp: nowTimestamp(),
                  description: 'Rejected during simulated Approval Center review.',
                },
              ],
            }
          : po
      )
    );
    notify('error', `${target.poNumber} marked as Rejected in demo workflow.`);
  };

  const handleSubmitPO = (poId) => {
    const target = orders.find((po) => po.id === poId);
    if (!target) return;

    // STRICT BUSINESS RULE: Cannot submit unless Approved through Approval Center.
    if (target.status !== 'Approved') {
      notify(
        'error',
        `Cannot submit ${target.poNumber}: PO must be Approved through the Approval Center first (current status: ${target.status}).`
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    setOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: 'Submitted',
              submittedAt: today,
              activityHistory: [
                ...(po.activityHistory || []),
                {
                  id: `ACT-${Date.now()}`,
                  eventType: 'submitted',
                  title: 'Submitted to Vendor (Demo)',
                  actor: actorName,
                  timestamp: nowTimestamp(),
                  description: `Simulated vendor dispatch to ${po.vendorName}. PO locked against further edits.`,
                },
              ],
            }
          : po
      )
    );
    notify('success', `${target.poNumber} marked as Submitted (Demo simulation — no external email/API sent).`);
  };

  const handleCancelPO = (poId) => {
    const target = orders.find((po) => po.id === poId);
    if (!target || target.status === 'Submitted' || target.status === 'Cancelled') return;

    setOrders((prev) =>
      prev.map((po) =>
        po.id === poId
          ? {
              ...po,
              status: 'Cancelled',
              activityHistory: [
                ...(po.activityHistory || []),
                {
                  id: `ACT-${Date.now()}`,
                  eventType: 'cancelled',
                  title: 'PO Cancelled',
                  actor: actorName,
                  timestamp: nowTimestamp(),
                  description: 'Cancelled locally before vendor submission.',
                },
              ],
            }
          : po
      )
    );
    notify('success', `${target.poNumber} has been cancelled.`);
  };

  return (
    <div className="space-y-6">
      {/* Frontend-Only Demo Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] px-4 py-3 text-xs text-[#13294B]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
            <Info className="h-4 w-4" />
          </div>
          <p>
            <strong className="font-semibold">Demonstration Mode (Frontend Only):</strong> Purchase orders, Approval
            Center gating, and vendor submissions run in local React state using INR (₹) demonstration data.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Approval-Gated Workflow
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-sm ${
            feedback.type === 'error'
              ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
              : 'border-[#BDECE4] bg-[#E6F8F5] text-[#0F766E]'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Overview Cards */}
      <PurchaseOrderOverviewStats orders={orders} onCreatePO={openCreateModal} />

      {/* PO Directory Table */}
      <PurchaseOrderDirectoryTable
        orders={orders}
        onViewDetails={(po) => setSelectedPoId(po.id)}
        onEditDraft={openEditModal}
        onDuplicatePO={openDuplicateModal}
      />

      {/* Create / Edit / Duplicate Modal */}
      <PurchaseOrderFormModal
        isOpen={formState.open}
        onClose={() => setFormState({ open: false, mode: 'create', targetPO: null })}
        mode={formState.mode}
        initialPO={formState.targetPO}
        existingOrders={orders}
        requestOptions={requestOptions}
        vendorOptions={vendorOptions}
        quotationOptions={quotationOptions}
        onSavePO={handleSavePO}
      />

      {/* Formal Preview, Workflow & Activity Modal */}
      <PurchaseOrderDetailModal
        po={selectedPO}
        isOpen={Boolean(selectedPO)}
        onClose={() => setSelectedPoId(null)}
        onEditDraft={openEditModal}
        onDuplicatePO={openDuplicateModal}
        onSendForApproval={handleSendForApproval}
        onSimulateApprove={handleSimulateApprove}
        onSimulateReject={handleSimulateReject}
        onSubmitPO={handleSubmitPO}
        onCancelPO={handleCancelPO}
        onDownloadNotice={(poNum) =>
          notify('success', `Downloaded printable PO sheet for ${poNum} (use browser Print -> Save as PDF).`)
        }
      />
    </div>
  );
}
