import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import ApprovalDecisionLogSection from '../components/approvals/ApprovalDecisionLogSection';
import ApprovalDetailModal from '../components/approvals/ApprovalDetailModal';
import ApprovalInboxTable from '../components/approvals/ApprovalInboxTable';
import ApprovalOverviewStats from '../components/approvals/ApprovalOverviewStats';
import { DEMO_APPROVAL_REQUESTS } from '../data/approvalData';

function nowTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 16);
}

export default function Approvals() {
  const { user } = useProcurement();
  const [approvals, setApprovals] = useState(DEMO_APPROVAL_REQUESTS);
  const [selectedApprovalId, setSelectedApprovalId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const selectedApproval = useMemo(
    () => approvals.find((item) => item.id === selectedApprovalId) || null,
    [approvals, selectedApprovalId]
  );

  const actorLabel = user?.name ? `${user.name} (Approver)` : 'Meera Iyer (Demo Approver)';

  const notify = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((curr) => (curr.message === message ? { type: '', message: '' } : curr));
    }, 5000);
  };

  const handleMarkUnderReview = (approvalId) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target || target.approvalStatus !== 'Pending') return;

    setApprovals((prev) =>
      prev.map((item) =>
        item.id === approvalId
          ? {
              ...item,
              approvalStatus: 'Under Review',
              decisionHistory: [
                ...(item.decisionHistory || []),
                {
                  id: `DH-${Date.now()}`,
                  action: 'Marked Under Review',
                  actor: actorLabel,
                  timestamp: nowTimestamp(),
                  comment: 'Approver opened request for detailed commercial & compliance check.',
                  resultingApprovalStatus: 'Under Review',
                  resultingPoStatus: item.poStatus,
                },
              ],
            }
          : item
      )
    );
    notify('success', `${target.id} moved to "Under Review" (local demo state).`);
  };

  const handleDecisionConfirm = (approvalId, mode, comment) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target) return;

    const decisionMap = {
      approve: {
        approvalStatus: 'Approved',
        poStatus: 'Approved',
        action: 'Approved',
        defaultComment: 'Approved in Approval Center; Purchase Order authorized for submission.',
        toastType: 'success',
        toastMsg: `${target.id} approved. Related Purchase Order ${target.poNumber} updated to "Approved" (demo state).`,
      },
      reject: {
        approvalStatus: 'Rejected',
        poStatus: 'Rejected',
        action: 'Rejected',
        defaultComment: 'Rejected in Approval Center.',
        toastType: 'error',
        toastMsg: `${target.id} rejected. Related Purchase Order ${target.poNumber} updated to "Rejected" (demo state).`,
      },
      return: {
        approvalStatus: 'Returned for Correction',
        poStatus: 'Draft (Correction Requested)',
        action: 'Returned for Correction',
        defaultComment: 'Returned for correction.',
        toastType: 'warning',
        toastMsg: `${target.id} returned for correction. ${target.poNumber} flagged for revision (demo state).`,
      },
    };

    const config = decisionMap[mode];
    if (!config) return;

    setApprovals((prev) =>
      prev.map((item) =>
        item.id === approvalId
          ? {
              ...item,
              approvalStatus: config.approvalStatus,
              poStatus: config.poStatus,
              decisionHistory: [
                ...(item.decisionHistory || []),
                {
                  id: `DH-${Date.now()}`,
                  action: config.action,
                  actor: actorLabel,
                  timestamp: nowTimestamp(),
                  comment: comment || config.defaultComment,
                  resultingApprovalStatus: config.approvalStatus,
                  resultingPoStatus: config.poStatus,
                },
              ],
            }
          : item
      )
    );

    notify(config.toastType, config.toastMsg);
  };

  return (
    <div className="space-y-6">
      {/* Frontend-Only Demo Disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] px-4 py-3 text-xs text-[#13294B]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
            <Info className="h-4 w-4" />
          </div>
          <p>
            <strong className="font-semibold">Demonstration Mode (Frontend Only):</strong> Manager approval decisions,
            PO status synchronization, and AI recommendations operate on local React state using INR (₹) mock data.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Human Authorization Gate
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-sm ${
            feedback.type === 'error'
              ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
              : feedback.type === 'warning'
              ? 'border-[#FDE2B8] bg-[#FFF7E8] text-[#B45309]'
              : 'border-[#BDECE4] bg-[#E6F8F5] text-[#0F766E]'
          }`}
        >
          {feedback.type === 'error' || feedback.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Overview KPIs */}
      <ApprovalOverviewStats approvals={approvals} />

      {/* Approval Inbox Table */}
      <ApprovalInboxTable
        approvals={approvals}
        onSelectApproval={(row) => setSelectedApprovalId(row.id)}
      />

      {/* Decision Activity Feed */}
      <ApprovalDecisionLogSection
        approvals={approvals}
        onSelectApproval={(row) => setSelectedApprovalId(row.id)}
      />

      {/* Detailed Approval Review & Decision Modal */}
      <ApprovalDetailModal
        approval={selectedApproval}
        isOpen={Boolean(selectedApproval)}
        onClose={() => setSelectedApprovalId(null)}
        onMarkUnderReview={handleMarkUnderReview}
        onDecisionConfirm={handleDecisionConfirm}
      />
    </div>
  );
}
