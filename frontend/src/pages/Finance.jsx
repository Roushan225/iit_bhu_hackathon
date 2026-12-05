import { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, CheckCircle2, ClipboardCheck } from 'lucide-react';
import {
  DEMO_DEPARTMENT_BUDGETS,
  DEMO_FINANCE_ALERTS,
  DEMO_FINANCE_CATEGORY_SPEND,
  DEMO_FINANCE_MONTHLY_SPEND,
  DEMO_FINANCE_REVIEWS,
} from '../data/financeData';
import FinanceOverviewStats from '../components/finance/FinanceOverviewStats';
import FinanceBudgetCharts from '../components/finance/FinanceBudgetCharts';
import PurchaseCostBreakdown from '../components/finance/PurchaseCostBreakdown';
import FinancialValidationGrid from '../components/finance/FinancialValidationGrid';
import PendingReviewsTable from '../components/finance/PendingReviewsTable';
import FinancialReviewModal from '../components/finance/FinancialReviewModal';
import FinancialRiskAlerts from '../components/finance/FinancialRiskAlerts';

export default function Finance() {
  const [departmentBudgets, setDepartmentBudgets] = useState(DEMO_DEPARTMENT_BUDGETS);
  const [reviews, setReviews] = useState(DEMO_FINANCE_REVIEWS);
  const [alerts] = useState(DEMO_FINANCE_ALERTS);

  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics' | 'reviews' | 'alerts'
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  // Enrich each review with live department remaining budget from state
  const enrichedReviews = useMemo(() => {
    return reviews.map((rev) => {
      const dept = departmentBudgets.find((d) => d.department === rev.department);
      const availableBudget = dept
        ? Math.max(0, dept.allocatedBudget - dept.committedSpend)
        : 0;
      return {
        ...rev,
        availableBudget,
      };
    });
  }, [reviews, departmentBudgets]);

  const summaryStats = useMemo(() => {
    const totalAllocated = departmentBudgets.reduce((s, d) => s + d.allocatedBudget, 0);
    const totalCommitted = departmentBudgets.reduce((s, d) => s + d.committedSpend, 0);
    const availableBudget = Math.max(0, totalAllocated - totalCommitted);
    const pendingReviewsList = reviews.filter((r) => r.reviewStatus !== 'Completed');
    const pendingValue = pendingReviewsList.reduce((s, r) => s + r.requestedAmount, 0);
    const utilizationPct =
      totalAllocated > 0 ? Math.round((totalCommitted / totalAllocated) * 100) : 0;

    return {
      totalAllocated,
      totalCommitted,
      availableBudget,
      pendingValue,
      utilizationPct,
      pendingReviewCount: pendingReviewsList.length,
    };
  }, [departmentBudgets, reviews]);

  const departmentsList = useMemo(
    () => departmentBudgets.map((d) => d.department),
    [departmentBudgets]
  );

  const selectedReview = useMemo(
    () => enrichedReviews.find((r) => r.id === selectedReviewId) || null,
    [enrichedReviews, selectedReviewId]
  );

  const handleCompleteReview = (reviewId, reviewerNote) => {
    const target = reviews.find((r) => r.id === reviewId);
    if (!target || target.reviewStatus === 'Completed') return;

    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              reviewStatus: 'Completed',
              budgetStatus: r.budgetStatus === 'Pending Validation' ? 'Within Budget' : r.budgetStatus,
              reviewerNote: reviewerNote || 'Reviewed and verified (Demo)',
            }
          : r
      )
    );

    setDepartmentBudgets((prev) =>
      prev.map((d) =>
        d.department === target.department
          ? { ...d, committedSpend: d.committedSpend + target.requestedAmount }
          : d
      )
    );

    showToast(`Financial review completed for ${target.requestId}. Budget metrics updated.`);
  };

  const handleInspectRequestById = (requestId) => {
    const match = enrichedReviews.find((r) => r.requestId === requestId);
    if (match) {
      setSelectedReviewId(match.id);
    } else {
      setActiveTab('reviews');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Overview Stats */}
      <FinanceOverviewStats {...summaryStats} />

      {/* Success Toast */}
      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#DCE7F5] bg-white p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'analytics'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5 text-[#2563EB]" />
          Budget Analytics &amp; Cost Breakdown
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'reviews'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-[#0D9488]" />
          Validation &amp; Pending Reviews
          {summaryStats.pendingReviewCount > 0 && (
            <span className="rounded-full bg-[#EBF4FF] px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
              {summaryStats.pendingReviewCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'alerts'
              ? 'border border-[#CFE2FA] bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
          Financial Risk Alerts
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
            {alerts.length}
          </span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <FinanceBudgetCharts
            monthlySpend={DEMO_FINANCE_MONTHLY_SPEND}
            departmentBudgets={departmentBudgets}
            categorySpend={DEMO_FINANCE_CATEGORY_SPEND}
          />
          <PurchaseCostBreakdown reviews={enrichedReviews} />
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <FinancialValidationGrid
            reviews={enrichedReviews}
            onSelectReview={(rev) => setSelectedReviewId(rev.id)}
          />
          <PendingReviewsTable
            reviews={enrichedReviews}
            departments={departmentsList}
            onSelectReview={(rev) => setSelectedReviewId(rev.id)}
          />
        </div>
      )}

      {activeTab === 'alerts' && (
        <FinancialRiskAlerts alerts={alerts} onInspectRequest={handleInspectRequestById} />
      )}

      {/* Review Modal */}
      <FinancialReviewModal
        review={selectedReview}
        isOpen={Boolean(selectedReview)}
        onClose={() => setSelectedReviewId(null)}
        onCompleteReview={handleCompleteReview}
      />
    </div>
  );
}
