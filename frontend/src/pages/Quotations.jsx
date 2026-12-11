import { Link, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { CheckCircle2, FileUp, GitCompare, LayoutDashboard, RefreshCw } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { analyzeQuotationAnomalies, enrichQuotationsWithAnalysis } from '../services/quotationService';
import { updateQuoteStatus as apiUpdateQuoteStatus } from '../services/quoteApi';
import QuotationStatsOverview from '../components/quotations/QuotationStatsOverview';
import QuotationDirectoryTable from '../components/quotations/QuotationDirectoryTable';
import QuotationUploadModal from '../components/quotations/QuotationUploadModal';
import QuotationDetailModal from '../components/quotations/QuotationDetailModal';
import QuotationComparisonView from '../components/quotations/QuotationComparisonView';
import { LoadingSkeleton } from '../components/common/StateFeedback';
import { ErrorBanner } from '../components/common/StateFeedback';

export default function Quotations() {
  const { vendors: liveVendors, purchaseRequests: liveRequests, quotations: rawQuotations, quotationsError, quotationsLoading, vendorsLoading, requestsLoading, vendorsError, requestsError, addQuotation, loadQuotations, loadVendors, loadPurchaseRequests } = useProcurement();

  const [params] = useSearchParams();
  const linkedRequest = params.get('request') || '';
  const [statusError, setStatusError] = useState('');
  const [recentActivity, setRecentActivity] = useState([]);
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'compare'
  const [refreshing, setRefreshing] = useState(false);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [requestFilter, setRequestFilter] = useState(linkedRequest || 'All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('submission_desc');

  // Modals & comparison state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedQuotationId, setSelectedQuotationId] = useState(null);
  const [compareRequestId, setCompareRequestId] = useState(linkedRequest);
  const [notification, setNotification] = useState('');

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4500);
  };

  const availableVendors = useMemo(() => {
    const liveMapped = liveVendors.map((v) => ({
      id: v.vendorId || v._id,
      companyName: v.companyName,
      email: v.email,
      phone: v.phone,
      reliabilityScore: v.reliabilityScore ?? null,
    }));
    return liveMapped;
  }, [liveVendors]);

  const availableRequests = useMemo(() => {
    const liveMapped = liveRequests.map((r) => ({
      id: r.requestId,
      title: r.title,
      itemName: r.itemName,
      quantity: r.quantity,
      currency: r.currency,
    }));
    return liveMapped;
  }, [liveRequests]);

  const enrichedQuotations = useMemo(() => enrichQuotationsWithAnalysis(rawQuotations), [rawQuotations]);

  const selectedQuotation = useMemo(
    () => enrichedQuotations.find((q) => q.id === selectedQuotationId) || null,
    [enrichedQuotations, selectedQuotationId]
  );

  const uniqueVendorNames = useMemo(
    () => [...new Set(enrichedQuotations.map((q) => q.vendorName))],
    [enrichedQuotations]
  );

  const uniqueRequestIds = useMemo(
    () => [...new Set(enrichedQuotations.map((q) => q.requestId))],
    [enrichedQuotations]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = enrichedQuotations.filter((item) => {
      const matchesSearch =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.referenceNumber.toLowerCase().includes(q) ||
        item.vendorName.toLowerCase().includes(q) ||
        item.requestId.toLowerCase().includes(q);
      const matchesVendor = vendorFilter === 'All' || item.vendorName === vendorFilter;
      const matchesReq = requestFilter === 'All' || item.requestId === requestFilter;
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      return matchesSearch && matchesVendor && matchesReq && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'amount_asc') return a.totalAmount - b.totalAmount;
      if (sortBy === 'amount_desc') return b.totalAmount - a.totalAmount;
      if (sortBy === 'validity_asc') return a.validityDate.localeCompare(b.validityDate);
      return b.submissionDate.localeCompare(a.submissionDate);
    });
  }, [enrichedQuotations, search, vendorFilter, requestFilter, statusFilter, sortBy]);

  const handleUploadQuotation = async (quoteInput) => {
    const provisional = { id: quoteInput.referenceNumber, ...quoteInput };
    const anomalies = analyzeQuotationAnomalies(provisional, rawQuotations);
    const initialStatus = 'Pending';
    const created = await addQuotation({
      ...quoteInput,
      status: initialStatus,
    });
    setRecentActivity((prev) => [
      {
        id: `QA-${Date.now()}`,
        quotationId: created.id,
        action: initialStatus === 'Flagged' ? 'Flagged on Upload' : 'Quotation saved',
        actor: created.vendorName,
        detail:
          anomalies.length > 0
            ? `Detected ${anomalies.length} discrepancy warning(s) for ${created.requestId}.`
        : `Saved ${created.fileName} for ${created.requestId} to the database.`,
        time: 'Just now',
        type: initialStatus,
      },
      ...prev,
    ]);

    showToast(
      anomalies.length > 0
        ? `Quotation ${created.id} saved with ${anomalies.length} discrepancy warning(s).`
        : `Quotation ${created.id} saved for ${created.requestId}.`
    );
    await loadQuotations();
  };

  const handleUpdateQuotationStatus = async (quotationId, nextStatus) => {
    try {
      await apiUpdateQuoteStatus(quotationId, nextStatus);
    } catch (error) {
      setStatusError(error.message);
      return;
    }
    setStatusError('');
    await loadQuotations();
    setRecentActivity((prev) => [
      {
        id: `QA-${Date.now()}`,
        quotationId,
        action: `Marked as ${nextStatus}`,
        actor: 'Procurement Reviewer',
        detail: `Status changed to ${nextStatus} in the database.`,
        time: 'Just now',
        type: nextStatus,
      },
      ...prev,
    ]);
    showToast(`Quotation ${quotationId} marked as ${nextStatus}.`);
  };

  const handleOpenCompare = (reqId) => {
    setCompareRequestId(reqId);
    setActiveTab('compare');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadQuotations(), loadVendors(), loadPurchaseRequests()]);

    } catch (error) {
      showToast(error.message || 'Could not refresh quotations.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">
              Quotation Management
            </h2>
            <span className="rounded-full border border-[#CFE2FA] bg-[#EBF4FF] px-3 py-0.5 text-[11px] font-semibold text-[#2563EB]">
              Supabase Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Upload supplier proposals, inspect price discrepancies, and compare bids side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#13294B] shadow-2xs transition hover:bg-[#F4F8FE]"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#3B82F6] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={!availableVendors.length || !availableRequests.length}
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105"
          >
            <FileUp className="h-4 w-4" />
            Upload Quotation
          </button>
        </div>
      </div>

      {linkedRequest && <p className="rounded-xl bg-teal-50 p-4 text-sm text-teal-900">
        Save quotes for {linkedRequest}, then <Link className="font-bold underline" to={'/ai-workspace?request=' + encodeURIComponent(linkedRequest)}>return to its evaluation</Link> and re-evaluate.
      </p>}
      {!vendorsLoading && !requestsLoading && !vendorsError && !requestsError && (!availableVendors.length || !availableRequests.length) && <p className="text-sm text-slate-600">A quotation needs a <Link className="underline" to="/vendors">registered vendor</Link> and a <Link className="underline" to="/requests/new">saved purchase request</Link>.</p>}
      {(vendorsError || requestsError) && <ErrorBanner title="Could not load quote inputs" message={vendorsError || requestsError} onRetry={handleRefresh} />}
      {statusError && <ErrorBanner title="Quote status update failed" message={statusError} />}
      {quotationsError && <ErrorBanner title="Quotations could not be loaded" message={quotationsError} onRetry={loadQuotations} />}

      {/* Success Toast */}
      {notification && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-3 text-xs font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488]" />
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="inline-flex rounded-2xl border border-[#DCE7F5] bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory'
              ? 'bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B] border border-[#CFE2FA]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5 text-[#2563EB]" />
          Dashboard &amp; Directory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('compare')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'compare'
              ? 'bg-gradient-to-r from-[#EBF4FF] to-[#E6F8F5] text-[#13294B] border border-[#CFE2FA]'
              : 'text-slate-500 hover:text-[#13294B]'
          }`}
        >
          <GitCompare className="h-3.5 w-3.5 text-[#0D9488]" />
          Vendor Comparison
        </button>
      </div>

      {/* Main Content */}
      {refreshing || quotationsLoading ? (
        <div className="rounded-[18px] border border-[#E2ECF7] bg-white">
          <LoadingSkeleton rows={6} />
        </div>
      ) : activeTab === 'directory' ? (
        <div className="space-y-6">
          <QuotationStatsOverview quotations={enrichedQuotations} recentActivity={recentActivity} />
          <QuotationDirectoryTable
            quotations={filteredAndSorted}
            totalCount={enrichedQuotations.length}
            vendors={uniqueVendorNames}
            requests={uniqueRequestIds}
            search={search}
            setSearch={setSearch}
            vendorFilter={vendorFilter}
            setVendorFilter={setVendorFilter}
            requestFilter={requestFilter}
            setRequestFilter={setRequestFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            onViewDetails={(row) => setSelectedQuotationId(row.id)}
            onCompareRequest={handleOpenCompare}
          />
        </div>
      ) : (
        <QuotationComparisonView
          quotations={enrichedQuotations}
          requests={availableRequests}
          selectedRequestId={compareRequestId}
          onSelectRequestId={setCompareRequestId}
          onViewDetails={(row) => setSelectedQuotationId(row.id)}
        />
      )}

      {/* Upload Modal */}
      <QuotationUploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        vendors={availableVendors}
        requests={availableRequests}
        preferredRequest={linkedRequest}
        onUpload={handleUploadQuotation}
      />

      {/* Detail & PDF Preview Modal */}
      <QuotationDetailModal
        quotation={selectedQuotation}
        isOpen={Boolean(selectedQuotation)}
        onClose={() => setSelectedQuotationId(null)}
        onUpdateStatus={handleUpdateQuotationStatus}
        onCompareRequest={handleOpenCompare}
      />
    </div>
  );
}
