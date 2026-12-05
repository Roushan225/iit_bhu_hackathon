import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  History,
  Info,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import ComplianceChecklistBoard from '../components/compliance/ComplianceChecklistBoard';
import ComplianceHistoryTable from '../components/compliance/ComplianceHistoryTable';
import ComplianceOverviewStats from '../components/compliance/ComplianceOverviewStats';
import ComplianceReviewCenter from '../components/compliance/ComplianceReviewCenter';
import ComplianceReviewModal from '../components/compliance/ComplianceReviewModal';
import ComplianceRiskAlerts from '../components/compliance/ComplianceRiskAlerts';
import PolicyManagementSection from '../components/compliance/PolicyManagementSection';
import RequiredDocumentsPanel from '../components/compliance/RequiredDocumentsPanel';
import VendorEligibilitySection from '../components/compliance/VendorEligibilitySection';
import {
  DEMO_COMPLIANCE_ALERTS,
  DEMO_COMPLIANCE_HISTORY,
  DEMO_COMPLIANCE_REVIEWS,
  DEMO_POLICIES,
  DEMO_REQUIRED_DOCUMENTS,
  DEMO_VENDOR_COMPLIANCE,
} from '../data/complianceData';

const TABS = [
  { id: 'reviews', label: 'Review Center & Checklist', icon: ClipboardCheck },
  { id: 'policies', label: 'Policies & Vendor Eligibility', icon: Scale },
  { id: 'documents', label: 'Documents & Risk Alerts', icon: FileText },
  { id: 'history', label: 'Audit History', icon: History },
];

export default function Compliance() {
  const [activeTab, setActiveTab] = useState('reviews');
  const [reviews, setReviews] = useState(DEMO_COMPLIANCE_REVIEWS);
  const [documents, setDocuments] = useState(DEMO_REQUIRED_DOCUMENTS);
  const [history, setHistory] = useState(DEMO_COMPLIANCE_HISTORY);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const selectedReview = useMemo(
    () => reviews.find((r) => r.id === selectedReviewId) || null,
    [reviews, selectedReviewId]
  );

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? '' : curr));
    }, 4000);
  };

  const handleToggleChecklist = (reviewId, checklistKey) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        return {
          ...r,
          checklist: {
            ...r.checklist,
            [checklistKey]: !r.checklist?.[checklistKey],
          },
        };
      })
    );
  };

  const handleCompleteReview = (reviewId, outcome, note) => {
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return;

    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        const isCompliant = outcome === 'Compliant';
        return {
          ...r,
          overallResult: outcome,
          severity: isCompliant ? 'Low' : outcome === 'High Risk' ? 'Critical' : 'Medium',
          policyVerificationStatus: isCompliant ? 'Passed' : 'Requires Attention',
          checklist: isCompliant
            ? {
                vendorEligibilityChecked: true,
                quotationsAvailable: true,
                budgetValidationCompleted: true,
                requiredDocumentsAvailable: true,
                policySatisfied: true,
                approvalCompleted: true,
              }
            : r.checklist,
        };
      })
    );

    const newAuditEntry = {
      reviewId: `AUD-2026-${String(92 + history.length).padStart(3, '0')}`,
      requestId: target.requestId,
      reviewedBy: 'Simulated Reviewer (Local UI)',
      reviewDate: new Date().toISOString().slice(0, 10),
      complianceResult: outcome,
      issuesIdentified:
        outcome === 'Compliant'
          ? 'None'
          : target.findings?.[0] || 'Compliance condition requires follow-up',
      actionTaken: `Simulated compliance review marked as ${outcome}`,
      evidenceNotes: note || 'Simulated review recorded in frontend session state.',
    };

    setHistory((prev) => [newAuditEntry, ...prev]);
    setSelectedReviewId(null);
    showToast(`${target.requestId} marked as ${outcome} (demo state updated) and logged to Audit History.`);
  };

  const handleMarkDocumentReviewed = (docId) => {
    const doc = documents.find((d) => d.id === docId);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              verificationStatus: 'Verified',
              uploadDate: d.uploadDate === '—' ? new Date().toISOString().slice(0, 10) : d.uploadDate,
            }
          : d
      )
    );
    if (doc) {
      showToast(`Document "${doc.documentName}" marked as Verified (local demo state).`);
    }
  };

  const handleUploadDocument = ({ documentName, category, vendorName, expiryDate }) => {
    const newDoc = {
      id: `DOC-${309 + documents.length}`,
      documentName,
      category,
      vendorName,
      uploadDate: new Date().toISOString().slice(0, 10),
      expiryDate,
      verificationStatus: 'Pending Review',
    };
    setDocuments((prev) => [newDoc, ...prev]);
    showToast(`Staged "${documentName}" for ${vendorName} (local frontend demonstration only).`);
  };

  const handleInspectReviewById = (reviewId) => {
    if (!reviewId) return;
    setSelectedReviewId(reviewId);
  };

  return (
    <div className="space-y-6">
      {/* Demo Disclaimer Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] px-4 py-3 text-xs text-[#13294B]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
            <Info className="h-4 w-4" />
          </div>
          <p>
            <strong className="font-semibold">Demonstration Mode (Frontend Only):</strong> All compliance checks,
            policies, risk alerts, and document uploads use simulated local React state until backend &amp; AI agent
            integration is connected.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] border border-[#BDECE4]">
          <ShieldAlert className="h-3.5 w-3.5" />
          Local Demo State
        </span>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-2.5 text-xs font-semibold text-[#0F766E] shadow-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Overview KPIs */}
      <ComplianceOverviewStats reviews={reviews} />

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#DCE8F8] bg-white p-1.5 shadow-xs">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-[#13294B] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-[#F2F7FD] hover:text-[#13294B]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <ComplianceReviewCenter reviews={reviews} onSelectReview={(rev) => setSelectedReviewId(rev.id)} />
          <ComplianceChecklistBoard reviews={reviews} onSelectReview={(rev) => setSelectedReviewId(rev.id)} />
        </div>
      )}

      {activeTab === 'policies' && (
        <div className="space-y-6">
          <PolicyManagementSection policies={DEMO_POLICIES} />
          <VendorEligibilitySection vendors={DEMO_VENDOR_COMPLIANCE} />
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-6">
          <ComplianceRiskAlerts alerts={DEMO_COMPLIANCE_ALERTS} onInspectReview={handleInspectReviewById} />
          <RequiredDocumentsPanel
            documents={documents}
            onMarkReviewed={handleMarkDocumentReviewed}
            onUploadDocument={handleUploadDocument}
          />
        </div>
      )}

      {activeTab === 'history' && <ComplianceHistoryTable history={history} />}

      {/* Review Inspection Modal */}
      <ComplianceReviewModal
        review={selectedReview}
        isOpen={Boolean(selectedReview)}
        onClose={() => setSelectedReviewId(null)}
        onToggleChecklist={handleToggleChecklist}
        onCompleteReview={handleCompleteReview}
      />
    </div>
  );
}
