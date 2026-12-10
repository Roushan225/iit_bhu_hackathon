import { Link, useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { FileUp, GitCompare, LayoutDashboard, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import { analyzeQuotationAnomalies, enrichQuotationsWithAnalysis } from '../services/quotationService';
import { updateQuoteStatus as apiUpdateQuoteStatus } from '../services/quoteApi';
import QuotationStatsOverview from '../components/quotations/QuotationStatsOverview';
import QuotationDirectoryTable from '../components/quotations/QuotationDirectoryTable';
import QuotationUploadModal from '../components/quotations/QuotationUploadModal';
import QuotationDetailModal from '../components/quotations/QuotationDetailModal';
import QuotationComparisonView from '../components/quotations/QuotationComparisonView';
import { ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';

export default function Quotations() {
  const {
    vendors: liveVendors,
    purchaseRequests: liveRequests,
    quotations: rawQuotations,
    quotationsError,
    quotationsLoading,
    vendorsLoading,
    requestsLoading,
    vendorsError,
    requestsError,
    addQuotation,
    loadQuotations,
    loadVendors,
    loadPurchaseRequests,
  } = useProcurement();

  const [params, setParams] = useSearchParams();
  const linkedRequest = params.get('request') || '';
  const selectedParam = params.get('selected') || null;
  const [statusError, setStatusError] = useState('');
  const [recentActivity, setRecentActivity] = useState([]);
  const [activeTab, setActiveTab] = useState('directory');
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [requestFilter, setRequestFilter] = useState(linkedRequest || 'All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('submission_desc');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedQuotationId, setSelectedQuotationId] = useState(selectedParam);
  const [compareRequestId, setCompareRequestId] = useState(linkedRequest);
  const [sessionPdfFiles, setSessionPdfFiles] = useState({});

  useEffect(() => {
    const nextSelected = params.get('selected');
    if (nextSelected) {
      setActiveTab('directory');
      setSelectedQuotationId(nextSelected);
    }
  }, [params]);

  const closeDetailModal = () => {
    setSelectedQuotationId(null);
    if (params.has('selected')) {
      const next = new URLSearchParams(params);
      next.delete('selected');
      setParams(next, { replace: true });
    }
  };

  const showToast = (msg, isError = false) => {
    if (isError) toast.error(msg);
    else toast.success(msg);
  };

  const availableVendors = useMemo(
    () =>
      liveVendors.map((v) => ({
        id: v.vendorId || v._id,
        companyName: v.companyName,
        email: v.email,
        phone: v.phone,
        reliabilityScore: v.reliabilityScore ?? null,
      })),
    [liveVendors]
  );

  const availableRequests = useMemo(
    () =>
      liveRequests.map((r) => ({
        id: r.requestId,
        title: r.title,
        itemName: r.itemName,
        quantity: r.quantity,
        currency: r.currency,
      })),
    [liveRequests]
  );

  const enrichedQuotations = useMemo(
    () => enrichQuotationsWithAnalysis(rawQuotations, liveVendors),
    [rawQuotations, liveVendors]
  );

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
      if (sortBy === 'amount_asc') return Number(a.totalAmount || 0) - Number(b.totalAmount || 0);
      if (sortBy === 'amount_desc') return Number(b.totalAmount || 0) - Number(a.totalAmount || 0);
      if (sortBy === 'validity_asc') return String(a.validityDate || '').localeCompare(String(b.validityDate || ''));
      return String(b.submissionDate || '').localeCompare(String(a.submissionDate || ''));
    });
  }, [enrichedQuotations, search, vendorFilter, requestFilter, statusFilter, sortBy]);

  const handleUploadQuotation = async (quoteInput) => {
    const { _localPdfFile, ...apiPayload } = quoteInput;
    const provisional = { id: apiPayload.referenceNumber, ...apiPayload };
    const anomalies = analyzeQuotationAnomalies(provisional, rawQuotations);
    const initialStatus = 'Pending';
    const created = await addQuotation({
      ...apiPayload,
      status: initialStatus,
    });
    if (_localPdfFile && created?.id) {
      setSessionPdfFiles((prev) => ({ ...prev, [created.id]: _localPdfFile }));
    }
    setRecentActivity((prev) => [
      {
        id: `QA-${Date.now()}`,
        quotationId: created.id,
        action: 'Quotation saved',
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
      throw error;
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

  const effectiveCompareRequestId = compareRequestId || availableRequests[0]?.id || '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            QUOTATION MATRIX
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">Quotation Management</h1>
            <span className="rounded-full border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-3 py-0.5 text-[11px] font-semibold text-[#2DD4BF]">
              Supabase Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Upload supplier proposals, inspect price discrepancies, and compare bids side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={!availableVendors.length || !availableRequests.length}
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            Upload Quotation
          </button>
        </div>
      </div>

      {linkedRequest && (
        <p className="rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 p-4 text-sm text-slate-200">
          Save quotes for <strong className="text-white">{linkedRequest}</strong>, then{' '}
          <Link className="font-bold text-[#2DD4BF] underline" to={'/ai-workspace?request=' + encodeURIComponent(linkedRequest)}>
            return to its evaluation
          </Link>{' '}
          and re-evaluate.
        </p>
      )}
      {!vendorsLoading && !requestsLoading && !vendorsError && !requestsError && (!availableVendors.length || !availableRequests.length) && (
        <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3.5 text-sm text-amber-200">
          A quotation needs a{' '}
          <Link className="font-semibold text-[#2DD4BF] underline" to="/vendors">
            registered vendor
          </Link>{' '}
          and a{' '}
          <Link className="font-semibold text-[#2DD4BF] underline" to="/requests/new">
            saved purchase request
          </Link>
          .
        </p>
      )}
      {(vendorsError || requestsError) && (
        <ErrorBanner title="Could not load quote inputs" message={vendorsError || requestsError} onRetry={handleRefresh} />
      )}
      {statusError && <ErrorBanner title="Quote status update failed" message={statusError} />}
      {quotationsError && <ErrorBanner title="Quotations could not be loaded" message={quotationsError} onRetry={loadQuotations} />}

      {/* Workspace Tabs */}
      <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0D0F14] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          Dashboard &amp; Directory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('compare')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'compare' ? 'bg-[#2DD4BF]/15 text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <GitCompare className="h-3.5 w-3.5" />
          Vendor Comparison
        </button>
      </div>

      {/* Main Content */}
      {refreshing || quotationsLoading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14]">
          <LoadingSkeleton rows={6} />
        </div>
      ) : quotationsError ? null : activeTab === 'directory' ? (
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
          selectedRequestId={effectiveCompareRequestId}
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

      {/* Detail Modal */}
      <QuotationDetailModal
        quotation={selectedQuotation}
        localPdfFile={selectedQuotation ? sessionPdfFiles[selectedQuotation.id] || null : null}
        isOpen={Boolean(selectedQuotation)}
        onClose={closeDetailModal}
        onUpdateStatus={handleUpdateQuotationStatus}
        onCompareRequest={handleOpenCompare}
      />
    </div>
  );
}
