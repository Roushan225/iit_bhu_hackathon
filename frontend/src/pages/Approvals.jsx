import { useState } from 'react';
import { CheckCircle2, MessageSquareWarning, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card } from '../components/common/Card';
import Modal from '../components/common/Modal';
import { FormField, TextAreaInput } from '../components/common/FormControls';
import { EmptyState } from '../components/common/StateFeedback';
import { formatCurrency, getStatusVariant } from '../utils/formatters';

export default function Approvals() {
  const { purchaseOrders, handleApprovalAction } = useProcurement();
  const [modalState, setModalState] = useState({ open: false, po: null, decision: null });
  const [comment, setComment] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  const pendingApprovals = purchaseOrders.filter((po) => po.status === 'Pending Approval');
  const reviewedApprovals = purchaseOrders.filter((po) =>
    ['Approved', 'Rejected', 'Changes Requested'].includes(po.status)
  );

  const openDecisionModal = (po, decision) => {
    setComment('');
    setModalState({ open: true, po, decision });
  };

  const confirmDecision = (e) => {
    e.preventDefault();
    if (!modalState.po || !modalState.decision) return;
    handleApprovalAction(modalState.po.id, modalState.decision, comment);
    const labelMap = {
      approve: 'approved and dispatched',
      reject: 'rejected',
      changes: 'returned for changes',
    };
    setFeedbackBanner(`Purchase Order ${modalState.po.id} was ${labelMap[modalState.decision]}.`);
    setModalState({ open: false, po: null, decision: null });
    setTimeout(() => setFeedbackBanner(''), 4500);
  };

  const decisionConfig = {
    approve: {
      title: 'Approve & Issue Purchase Order',
      btnLabel: 'Confirm Approval',
      btnClass: 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6] hover:brightness-105',
    },
    reject: {
      title: 'Reject Purchase Order',
      btnLabel: 'Confirm Rejection',
      btnClass: 'bg-rose-600 hover:bg-rose-700',
    },
    changes: {
      title: 'Request Changes',
      btnLabel: 'Return to Procurement',
      btnClass: 'bg-amber-500 hover:bg-amber-600',
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Manager Approvals Queue</h2>
        <p className="mt-1 text-sm text-slate-500">
          Human-in-the-loop governance gate. Inspect cost breakdown and compliance before authorizing dispatch.
        </p>
      </div>

      {feedbackBanner && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
          {feedbackBanner}
        </div>
      )}

      {/* Pending Queue */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Awaiting Authorization ({pendingApprovals.length})
        </h3>

        {pendingApprovals.length === 0 ? (
          <Card>
            <EmptyState
              icon={CheckCircle2}
              title="Approval queue is empty"
              description="New AI-recommended purchase orders will appear here for manager authorization."
            />
          </Card>
        ) : (
          pendingApprovals.map((po) => {
            const overBudget = po.totalAmount > po.budgetAllocated;
            const variance = po.totalAmount - po.budgetAllocated;
            const utilizationPct = Math.min(100, Math.round((po.totalAmount / Math.max(po.budgetAllocated, 1)) * 100));

            return (
              <Card key={po.id} hover className="p-6">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex-1 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EBF4FF] px-3 py-0.5 font-mono text-xs font-bold text-[#2563EB]">
                        {po.id}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{po.requestId}</span>
                      <Badge variant="amber" dot>
                        Pending Manager Approval
                      </Badge>
                      {po.recoveryApplied && (
                        <Badge variant="teal">
                          <ShieldAlert className="h-3 w-3" />
                          Vendor Recovered
                        </Badge>
                      )}
                    </div>

                    <div>
                      <h4 className="font-display text-lg font-bold text-[#13294B]">{po.title}</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Supplier: <span className="font-semibold text-[#13294B]">{po.vendorName}</span> •{' '}
                        {po.department} • Requested by {po.requester}
                      </p>
                    </div>

                    {po.recoveryApplied && po.recoveryNote && (
                      <div className="rounded-2xl border border-[#CFE2FA] bg-[#F2F7FF] px-4 py-3 text-xs text-[#13294B]">
                        <span className="font-bold text-[#2563EB]">Procurement Agent Recovery:</span> {po.recoveryNote}
                      </div>
                    )}

                    {overBudget && (
                      <div className="rounded-2xl border border-[#FDE2B8] bg-[#FFF7E8] px-4 py-3 text-xs text-amber-900">
                        <span className="font-bold">Finance Variance Alert:</span> Landed cost exceeds budget cap by{' '}
                        {formatCurrency(variance)}. Manager sign-off required.
                      </div>
                    )}

                    {/* Cost Breakdown Card */}
                    <div className="rounded-2xl border border-[#E8F0FA] bg-[#F7FAFF] p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                        <div>
                          <span className="block text-slate-400">PO Total</span>
                          <span className="font-display text-base font-extrabold text-[#13294B] tabular-nums">
                            {formatCurrency(po.totalAmount)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Budget Cap</span>
                          <span className="font-bold text-slate-700 tabular-nums">
                            {formatCurrency(po.budgetAllocated)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Compliance Score</span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#0F766E]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {po.complianceScore}/100
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Target Delivery</span>
                          <span className="font-mono font-semibold text-[#13294B]">{po.deliveryDate}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>Budget Utilization</span>
                          <span className="font-semibold tabular-nums">{utilizationPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3ECF7]">
                          <div
                            className={`h-full rounded-full ${
                              overBudget ? 'bg-amber-400' : 'bg-gradient-to-r from-[#3B82F6] to-[#14B8A6]'
                            }`}
                            style={{ width: `${utilizationPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Decision Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 lg:w-52 lg:flex-col lg:items-stretch">
                    <button
                      type="button"
                      onClick={() => openDecisionModal(po, 'approve')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#14B8A6] px-4 py-3 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.24)] transition hover:brightness-105"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Order
                    </button>
                    <button
                      type="button"
                      onClick={() => openDecisionModal(po, 'changes')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#FDE2B8] bg-[#FFF7E8] px-4 py-2.5 text-xs font-semibold text-amber-800 transition hover:bg-[#FFEFD1]"
                    >
                      <MessageSquareWarning className="h-4 w-4" />
                      Request Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => openDecisionModal(po, 'reject')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Reviewed History */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Recently Reviewed ({reviewedApprovals.length})
        </h3>
        <Card className="divide-y divide-[#EFF5FC]">
          {reviewedApprovals.map((po) => (
            <div key={po.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#2563EB]">{po.id}</span>
                  <span className="text-xs font-bold text-[#13294B]">{po.title}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {po.vendorName} • {formatCurrency(po.totalAmount)}
                  {po.managerNotes ? ` • Note: "${po.managerNotes}"` : ''}
                </p>
              </div>
              <Badge variant={getStatusVariant(po.status)} dot>
                {po.status}
              </Badge>
            </div>
          ))}
        </Card>
      </div>

      {/* Modal */}
      <Modal
        isOpen={modalState.open}
        onClose={() => setModalState({ open: false, po: null, decision: null })}
        title={modalState.decision ? decisionConfig[modalState.decision].title : ''}
        subtitle={modalState.po ? `${modalState.po.id} — ${modalState.po.vendorName}` : ''}
      >
        <form id="approval-decision-form" onSubmit={confirmDecision} className="space-y-4">
          <FormField
            label="Manager Review Notes"
            hint={
              modalState.decision === 'approve'
                ? 'Optional authorization note recorded in the audit log.'
                : 'Explain what needs to change or why this request is rejected.'
            }
          >
            <TextAreaInput
              rows={3}
              required={modalState.decision !== 'approve'}
              placeholder="Enter review notes..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </FormField>
        </form>
        <div className="mt-6 flex justify-end gap-2.5 border-t border-[#EDF3FA] pt-4">
          <button
            type="button"
            onClick={() => setModalState({ open: false, po: null, decision: null })}
            className="rounded-xl border border-[#DCE7F5] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F4F8FE]"
          >
            Cancel
          </button>
          {modalState.decision && (
            <button
              type="submit"
              form="approval-decision-form"
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition ${
                decisionConfig[modalState.decision].btnClass
              }`}
            >
              {decisionConfig[modalState.decision].btnLabel}
            </button>
          )}
        </div>
      </Modal>
    </div>
  );
}
