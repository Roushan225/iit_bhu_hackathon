import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Cpu,
  FileText,
  FileUp,
  GitCompare,
  LifeBuoy,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import AgentDetailsPanel from '../components/ai-workspace/AgentDetailsPanel';
import RagChatPanel from '../components/ai-workspace/RagChatPanel';
import RecommendationPanel from '../components/ai-workspace/RecommendationPanel';
import WorkflowTimeline from '../components/ai-workspace/WorkflowTimeline';
import InventoryCheckPanel from '../components/inventory/InventoryCheckPanel';
import InventoryDetailModal from '../components/inventory/InventoryDetailModal';
import InventoryForm from '../components/inventory/InventoryForm';
import InventoryTable from '../components/inventory/InventoryTable';
import QuotationComparisonView from '../components/quotations/QuotationComparisonView';
import QuotationDetailModal from '../components/quotations/QuotationDetailModal';
import QuotationDirectoryTable from '../components/quotations/QuotationDirectoryTable';
import QuotationUploadModal from '../components/quotations/QuotationUploadModal';
import OfferForm from '../components/vendors/OfferForm';
import SupplierCatalogue from '../components/vendors/SupplierCatalogue';
import VendorDetailModal from '../components/vendors/VendorDetailModal';
import VendorFormModal from '../components/vendors/VendorFormModal';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import { EmptyState, ErrorBanner } from '../components/common/StateFeedback';
import { INVENTORY_CATEGORIES } from '../data/inventoryData';
import { enrichInventoryItem } from '../services/inventoryService';
import { evaluateSavedRequest, fetchWorkflowHistory, resumeWorkflow } from '../services/procurementApi';
import { analyzeQuotationAnomalies, enrichQuotationsWithAnalysis } from '../services/quotationService';
import { updateQuoteStatus as apiUpdateQuoteStatus } from '../services/quoteApi';
import { formatCurrency, getStatusVariant, getVendorKey } from '../utils/formatters';
import './workspace.css';

const WorkflowGraph = lazy(() => import('../components/ai-workspace/WorkflowGraph'));

const WORKFLOW_LABELS = {
  clarification_required: 'Request needs clarification',
  internal_inventory_available: 'Stock covers this request',
  awaiting_supplier_quotes: 'Missing verified supplier offers',
  specialist_failure: 'An agent needs attention',
  specialists_complete: 'More verified data needed',
  awaiting_human_approval: 'Ready for human review',
  approval_rejected: 'Recommendation rejected',
  mock_purchase_order_created: 'Mock purchase order created',
};

const REQUIRED_OFFER_FIELDS = [
  'unitPrice',
  'currency',
  'quantity',
  'stock',
  'tax',
  'shipping',
  'deliveryDays',
  'paymentTerms',
  'validUntil',
  'source',
];

const WORKBENCH_TABS = [
  { id: 'pipeline', label: 'Execution & Findings', icon: Cpu },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'suppliers', label: 'Suppliers & Catalogue', icon: Store },
  { id: 'quotations', label: 'Quotations', icon: GitCompare },
  { id: 'policy', label: 'Policy RAG', icon: ShieldCheck },
];

function GraphFallback() {
  return (
    <div className="flex h-[430px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#07090D] text-xs text-slate-400">
      Loading orchestration topology…
    </div>
  );
}

function RecoveryVisualization({ result }) {
  const missingReqs = result?.missing_requirements || [];
  const pendingCandidates = result?.pending_candidates || [];
  const hasRecovery =
    missingReqs.length > 0 ||
    pendingCandidates.length > 0 ||
    result?.workflow_status === 'awaiting_supplier_quotes' ||
    result?.workflow_status === 'clarification_required';

  if (!result || !hasRecovery) return null;

  return (
    <div className="rounded-2xl border border-[#A78BFA]/35 bg-[#A78BFA]/[0.06] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-4 w-4 text-[#A78BFA]" />
          <span className="micro-label text-[#A78BFA]">RECOVERY PIPELINE PAUSED</span>
        </div>
        <Badge variant="amber" dot>
          Auto-Resume Armed
        </Badge>
      </div>
      <p className="text-xs text-slate-300">
        Orchestration paused before financial &amp; compliance sign-off because verified inputs are missing. Completing
        the inline confirmation below automatically resumes the evaluation.
      </p>
      <div className="flex flex-wrap gap-2 pt-0.5">
        {missingReqs.map((req) => (
          <span
            key={req}
            className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300"
          >
            Blocker: {req.replaceAll('_', ' ')}
          </span>
        ))}
        {pendingCandidates.length > 0 && (
          <span className="rounded-full border border-[#A78BFA]/35 bg-[#A78BFA]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#A78BFA]">
            {pendingCandidates.length} candidate offer(s) awaiting confirmation
          </span>
        )}
      </div>
    </div>
  );
}

function InlineIntervention({
  requestId,
  result,
  vendors,
  busy,
  onResumed,
  onError,
  onOpenSuppliers,
}) {
  const stockFieldId = useId();
  const vendorSelectId = useId();
  const [stockQty, setStockQty] = useState('0');
  const [savingStock, setSavingStock] = useState(false);
  const [activeCandidateKey, setActiveCandidateKey] = useState('');
  const [showQuickOffer, setShowQuickOffer] = useState(false);
  const [quickVendorId, setQuickVendorId] = useState(vendors[0]?.vendorId || '');

  useEffect(() => {
    if (!quickVendorId && vendors[0]?.vendorId) {
      setQuickVendorId(vendors[0].vendorId);
    }
  }, [vendors, quickVendorId]);

  const resolvedStatuses = new Set([
    'awaiting_human_approval',
    'mock_purchase_order_created',
    'approval_rejected',
    'internal_inventory_available',
  ]);
  if (resolvedStatuses.has(result.workflow_status)) return null;

  const missingReqs = result.missing_requirements || [];
  const needsInventory =
    missingReqs.includes('inventory_confirmation') ||
    result.inventory?.status === 'unavailable' ||
    result.inventory?.status === 'item_mismatch';
  const pendingCandidates = result.pending_candidates || [];
  const needsQuotes =
    missingReqs.includes('supplier_quotes') ||
    result.workflow_status === 'awaiting_supplier_quotes' ||
    result.workflow_status === 'specialists_complete' ||
    pendingCandidates.length > 0;

  if (!needsInventory && !needsQuotes) return null;

  async function handleConfirmStock(event) {
    event.preventDefault();
    setSavingStock(true);
    onError('');
    try {
      const updated = await resumeWorkflow(requestId, {
        workflow_id: result.workflow_run_id,
        available_stock: Number(stockQty),
      });
      toast.success('Warehouse stock confirmed — workflow resumed.');
      onResumed(updated);
    } catch (err) {
      onError(err.message || 'Could not confirm stock.');
    } finally {
      setSavingStock(false);
    }
  }

  async function handleCandidateSubmit(candidateKey, terms, reusable) {
    onError('');
    const updated = await resumeWorkflow(requestId, {
      workflow_id: result.workflow_run_id,
      candidate_key: candidateKey,
      terms,
      confirmed: true,
      reusable,
    });
    setActiveCandidateKey('');
    toast.success('Supplier offer confirmed — evaluation resumed.');
    onResumed(updated);
  }

  async function handleQuickOfferSubmit(terms, reusable) {
    if (!quickVendorId) {
      throw new Error('Select a registered vendor first.');
    }
    onError('');
    const updated = await resumeWorkflow(requestId, {
      workflow_id: result.workflow_run_id,
      vendor_id: quickVendorId,
      terms,
      confirmed: true,
      reusable,
    });
    setShowQuickOffer(false);
    toast.success('Supplier offer saved — evaluation resumed.');
    onResumed(updated);
  }

  const defaultOfferInitial = {
    quantity: result.request_details?.quantity ?? '',
    stock: result.request_details?.quantity ?? '',
    currency: result.request_details?.currency || 'INR',
    specifications: result.request_details?.item_description || '',
    tax: 0,
    shipping: 0,
  };

  return (
    <section className="inline-intervention" aria-labelledby="inline-intervention-heading">
      <div>
        <p className="micro-label mb-1 text-[#A78BFA]">INLINE RECOVERY HANDLER</p>
        <h3 id="inline-intervention-heading">Provide missing information inline</h3>
        <p className="mt-1 text-xs text-slate-400">
          Confirm missing stock or supplier offer details right here — evaluation resumes automatically when you save.
        </p>
      </div>

      {needsInventory && (
        <form className="inline-card" onSubmit={handleConfirmStock}>
          <div>
            <strong className="text-sm text-white">
              1. Confirm warehouse stock for {result.request_details?.item_description || 'this item'}
            </strong>
            <p className="mt-1 text-xs text-slate-400">
              No verified warehouse stock record was found. Confirm the on-hand units (leave 0 to proceed with external supplier sourcing).
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="run-picker" htmlFor={stockFieldId}>
              On-hand available units
              <input
                id={stockFieldId}
                type="number"
                min="0"
                step="1"
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
              />
            </label>
            <button type="submit" aria-busy={savingStock} className="review-primary" disabled={busy || savingStock}>
              {savingStock ? 'Confirming & resuming…' : 'Confirm stock & auto-resume'}
            </button>
          </div>
        </form>
      )}

      {pendingCandidates.length > 0 && (
        <div className="inline-card">
          <div>
            <strong className="text-sm text-white">
              Discovered supplier offers needing confirmation ({pendingCandidates.length})
            </strong>
            <p className="mt-1 text-xs text-slate-400">
              Agents found these matching vendors/catalogue offers. Complete any missing fields to include them automatically.
            </p>
          </div>
          <div className="candidate-list">
            {pendingCandidates.map((candidate) => {
              const isOpen = activeCandidateKey === candidate.key;
              return (
                <div key={candidate.key} className="candidate-row">
                  <div className="min-w-[200px] flex-1">
                    <div className="font-semibold text-white">{candidate.vendor_name}</div>
                    <p className="text-xs text-slate-400">{candidate.reason}</p>
                    {candidate.missing?.length > 0 && (
                      <div className="missing-badges" aria-label="Missing fields">
                        {candidate.missing.map((field) => (
                          <span key={field} className="missing-badge">
                            Missing: {field}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className={isOpen ? 'review-secondary' : 'review-primary'}
                    disabled={busy}
                    aria-expanded={isOpen}
                    onClick={() => setActiveCandidateKey(isOpen ? '' : candidate.key)}
                  >
                    {isOpen ? 'Close form' : 'Complete & confirm offer'}
                  </button>
                  {isOpen && (
                    <div className="w-full basis-full">
                      <OfferForm
                        initial={{ ...defaultOfferInitial, ...candidate.terms }}
                        missing={candidate.missing?.length ? candidate.missing : REQUIRED_OFFER_FIELDS}
                        allowReuse
                        onSave={(terms, reusable) => handleCandidateSubmit(candidate.key, terms, reusable)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {needsQuotes && (
        <div className="inline-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-sm text-white">Add a supplier offer directly</strong>
              <p className="mt-1 text-xs text-slate-400">
                Compliance requires at least 2 valid quotes. Add one from a registered supplier here, or{' '}
                <button
                  type="button"
                  onClick={onOpenSuppliers}
                  className="font-semibold text-[#2DD4BF] underline hover:text-[#5EEAD4]"
                >
                  import suppliers via CSV
                </button>
                .
              </p>
            </div>
            <button
              type="button"
              className="review-secondary"
              aria-expanded={showQuickOffer}
              disabled={busy}
              onClick={() => setShowQuickOffer((open) => !open)}
            >
              {showQuickOffer ? 'Hide offer form' : 'Add supplier offer inline'}
            </button>
          </div>
          {showQuickOffer && (
            <div className="space-y-3">
              {vendors.length === 0 ? (
                <p className="text-sm text-amber-300">
                  No suppliers registered yet.{' '}
                  <button
                    type="button"
                    onClick={onOpenSuppliers}
                    className="font-semibold text-[#2DD4BF] underline hover:text-[#5EEAD4]"
                  >
                    Register or CSV-import suppliers →
                  </button>
                </p>
              ) : (
                <>
                  <label className="run-picker" htmlFor={vendorSelectId}>
                    Select supplier
                    <select
                      id={vendorSelectId}
                      value={quickVendorId}
                      onChange={(e) => setQuickVendorId(e.target.value)}
                    >
                      {vendors.map((v) => (
                        <option key={v.vendorId} value={v.vendorId}>
                          {v.companyName} ({v.status})
                        </option>
                      ))}
                    </select>
                  </label>
                  <OfferForm
                    initial={defaultOfferInitial}
                    missing={REQUIRED_OFFER_FIELDS}
                    allowReuse
                    onSave={handleQuickOfferSubmit}
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function IntegratedInventoryPanel({ selectedRequestId }) {
  const {
    vendors: liveVendors,
    purchaseRequests: liveRequests,
    inventory,
    inventoryLoading,
    inventoryError,
    loadInventory,
    saveInventoryItem,
    removeInventoryItem,
  } = useProcurement();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updated_desc');
  const [formModalState, setFormModalState] = useState({ open: false, item: null });
  const [detailItemId, setDetailItemId] = useState(null);

  const enrichedItems = useMemo(() => inventory.map(enrichInventoryItem), [inventory]);
  const selectedDetailItem = useMemo(
    () => enrichedItems.find((i) => i.id === detailItemId || i.sku === detailItemId) || null,
    [enrichedItems, detailItemId]
  );

  const availableSuppliers = useMemo(
    () => [...new Set(liveVendors.map((v) => v.companyName).filter(Boolean))],
    [liveVendors]
  );

  const availableRequests = useMemo(
    () =>
      liveRequests.map((r) => ({
        id: r.requestId,
        title: r.title,
        itemName: r.itemName,
        department: r.department,
        quantity: r.quantity,
      })),
    [liveRequests]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = enrichedItems.filter((item) => {
      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesStatus = statusFilter === 'All' || item.stockStatus === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name_asc') return a.productName.localeCompare(b.productName);
      if (sortBy === 'stock_asc') return a.availableQuantity - b.availableQuantity;
      if (sortBy === 'value_desc') return b.totalValue - a.totalValue;
      return (b.lastUpdated || '').localeCompare(a.lastUpdated || '');
    });
  }, [enrichedItems, search, categoryFilter, statusFilter, sortBy]);

  const handleSaveItem = async (formData) => {
    const saved = await saveInventoryItem(formData);
    toast.success(`Saved "${saved.productName}" (${saved.sku}) to inventory.`);
  };

  const handleDeleteItem = async (item) => {
    await removeInventoryItem(item);
    toast.success(`Deleted "${item.productName}" (${item.sku}).`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">Warehouse Stock &amp; Coverage</h3>
          <p className="text-xs text-slate-400">
            Verify warehouse coverage for the active request or update SKU quantities before re-evaluating.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadInventory()}
            className="review-secondary inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${inventoryLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, item: null })}
            className="review-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stock SKU
          </button>
        </div>
      </div>

      {inventoryError && (
        <ErrorBanner title="Inventory unavailable" message={inventoryError} onRetry={() => loadInventory()} />
      )}

      <InventoryCheckPanel
        key={selectedRequestId}
        requests={availableRequests}
        items={enrichedItems}
        initialRequestId={selectedRequestId}
      />

      <InventoryTable
        items={filteredAndSorted}
        totalCount={enrichedItems.length}
        categories={INVENTORY_CATEGORIES}
        search={search}
        setSearch={setSearch}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        sortBy={sortBy}
        setSortBy={setSortBy}
        loading={inventoryLoading}
        onViewItem={(item) => setDetailItemId(item.id || item.sku)}
        onEditItem={(item) => setFormModalState({ open: true, item })}
      />

      <InventoryForm
        isOpen={formModalState.open}
        initialItem={formModalState.item}
        existingItems={inventory}
        suppliers={availableSuppliers}
        onClose={() => setFormModalState({ open: false, item: null })}
        onSubmit={handleSaveItem}
      />

      <InventoryDetailModal
        item={selectedDetailItem}
        isOpen={Boolean(selectedDetailItem)}
        onClose={() => setDetailItemId(null)}
        onEdit={(item) => {
          setDetailItemId(null);
          setFormModalState({ open: true, item });
        }}
        onDelete={handleDeleteItem}
      />
    </div>
  );
}

function IntegratedSuppliersPanel() {
  const { vendors, vendorsLoading, vendorsError, loadVendors, addVendor, editVendor } = useProcurement();
  const [formModalState, setFormModalState] = useState({ open: false, vendor: null });
  const [detailVendorId, setDetailVendorId] = useState(null);

  const handleSaveVendor = async (payload) => {
    if (formModalState.vendor) {
      const updated = await editVendor(getVendorKey(formModalState.vendor), payload);
      toast.success(`Vendor "${updated.companyName}" updated.`);
    } else {
      const created = await addVendor(payload);
      toast.success(`Vendor "${created.companyName}" registered.`);
    }
  };

  const columns = [
    {
      key: 'companyName',
      label: 'Supplier',
      render: (row) => (
        <div>
          <span className="font-mono text-[11px] font-bold text-[#2DD4BF]">{row.vendorId}</span>
          <p className="font-semibold text-white">{row.companyName}</p>
          <p className="text-[11px] text-slate-400">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'contactPerson',
      label: 'Contact',
      render: (row) => (
        <div className="text-xs">
          <p className="text-slate-200">{row.contactPerson}</p>
          <p className="text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'deliveryTime',
      label: 'Terms & SLA',
      render: (row) => (
        <div className="text-xs">
          <p className="text-slate-200">{row.deliveryTime}</p>
          <p className="text-slate-500">{row.paymentTerms}</p>
        </div>
      ),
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
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">Suppliers &amp; Catalogue Offers</h3>
          <p className="text-xs text-slate-400">
            Import vendor offers via CSV, confirm pending catalogue terms, or register new suppliers for Vendor Scout.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadVendors()}
            className="review-secondary inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${vendorsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, vendor: null })}
            className="review-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Register Supplier
          </button>
        </div>
      </div>

      <SupplierCatalogue onImport={loadVendors} />

      {vendorsError && (
        <ErrorBanner title="Suppliers unavailable" message={vendorsError} onRetry={() => loadVendors()} />
      )}

      <Card>
        <CardHeader
          title="Registered Suppliers"
          subtitle={`${vendors.length} supplier(s) available for automated discovery`}
        />
        <DataTable
          columns={columns}
          data={vendors}
          keyField="vendorId"
          loading={vendorsLoading}
          error={vendorsError}
          onRetry={() => loadVendors()}
          searchable
          searchPlaceholder="Filter suppliers by name, ID, or category..."
          emptyTitle="No suppliers registered"
          emptyDescription="Register a supplier or import a CSV catalogue above."
          onRowClick={(row) => setDetailVendorId(getVendorKey(row))}
        />
      </Card>

      <VendorFormModal
        isOpen={formModalState.open}
        onClose={() => setFormModalState({ open: false, vendor: null })}
        initialVendor={formModalState.vendor}
        onSubmit={handleSaveVendor}
      />

      <VendorDetailModal
        vendorId={detailVendorId}
        isOpen={Boolean(detailVendorId)}
        onClose={() => setDetailVendorId(null)}
        onEdit={(v) => {
          setDetailVendorId(null);
          setFormModalState({ open: true, vendor: v });
        }}
        onDeleted={loadVendors}
        onStatusChanged={loadVendors}
      />
    </div>
  );
}

function IntegratedQuotationsPanel({ selectedRequestId }) {
  const {
    vendors: liveVendors,
    purchaseRequests: liveRequests,
    quotations: rawQuotations,
    quotationsError,
    quotationsLoading,
    addQuotation,
    loadQuotations,
  } = useProcurement();

  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [requestFilter, setRequestFilter] = useState(selectedRequestId || 'All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('submission_desc');
  const [compareRequestId, setCompareRequestId] = useState(selectedRequestId || '');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedQuotationId, setSelectedQuotationId] = useState(null);
  const [sessionPdfFiles, setSessionPdfFiles] = useState({});
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    if (selectedRequestId) {
      setCompareRequestId(selectedRequestId);
    }
  }, [selectedRequestId]);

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
    const anomalies = analyzeQuotationAnomalies({ id: apiPayload.referenceNumber, ...apiPayload }, rawQuotations);
    const created = await addQuotation({ ...apiPayload, status: 'Pending' });
    if (_localPdfFile && created?.id) {
      setSessionPdfFiles((prev) => ({ ...prev, [created.id]: _localPdfFile }));
    }
    toast.success(
      anomalies.length > 0
        ? `Quotation ${created.id} saved with ${anomalies.length} discrepancy warning(s).`
        : `Quotation ${created.id} saved for ${created.requestId}.`
    );
    await loadQuotations();
  };

  const handleUpdateQuotationStatus = async (quotationId, nextStatus) => {
    setStatusError('');
    try {
      await apiUpdateQuoteStatus(quotationId, nextStatus);
      await loadQuotations();
      toast.success(`Quotation ${quotationId} marked as ${nextStatus}.`);
    } catch (error) {
      setStatusError(error.message);
      toast.error(error.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">Supplier Quotations &amp; Comparison</h3>
          <p className="text-xs text-slate-400">
            Compare vendor quotes side by side, upload PDF quotations, and verify pricing terms for evaluation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadQuotations()}
            className="review-secondary inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#2DD4BF] ${quotationsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="review-primary inline-flex items-center gap-1.5"
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload Quotation
          </button>
        </div>
      </div>

      {(quotationsError || statusError) && (
        <ErrorBanner
          title="Quotation error"
          message={statusError || quotationsError}
          onRetry={() => loadQuotations()}
        />
      )}

      <QuotationComparisonView
        quotations={enrichedQuotations}
        requests={availableRequests}
        selectedRequestId={compareRequestId}
        onSelectRequestId={setCompareRequestId}
        onViewDetails={(q) => setSelectedQuotationId(q.id)}
        showEvaluationLink={false}
      />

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
        onViewDetails={(q) => setSelectedQuotationId(q.id)}
        onCompareRequest={(reqId) => setCompareRequestId(reqId)}
      />

      <QuotationUploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        vendors={availableVendors}
        requests={availableRequests}
        preferredRequest={compareRequestId || selectedRequestId}
        onUpload={handleUploadQuotation}
      />

      <QuotationDetailModal
        quotation={selectedQuotation}
        localFile={selectedQuotation ? sessionPdfFiles[selectedQuotation.id] : null}
        isOpen={Boolean(selectedQuotation)}
        onClose={() => setSelectedQuotationId(null)}
        onUpdateStatus={handleUpdateQuotationStatus}
        onCompareRequest={(reqId) => {
          setSelectedQuotationId(null);
          setCompareRequestId(reqId);
        }}
      />
    </div>
  );
}

function EvaluationRunSection({
  requestId,
  initialError,
  vendors,
  onWorkflowMutated,
  selectedAgentId,
  onSelectAgent,
  workbenchTab,
  setWorkbenchTab,
}) {
  const { appendLog } = useProcurement();
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(
    initialError ? `Saved request; evaluation requires retry: ${initialError}` : ''
  );
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWorkflowHistory(requestId)
      .then((history) => {
        if (active) setRuns(Array.isArray(history) ? history : []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId, revision]);

  async function evaluate({ force = false, workflowId = null } = {}) {
    setWorking(true);
    setError('');
    try {
      const result = await evaluateSavedRequest(requestId, null, { force, workflowId });
      setRuns((previous) => {
        if (previous.some((row) => row.workflowId === result.workflow_run_id)) {
          return previous;
        }
        return [
          {
            workflowId: result.workflow_run_id,
            response: result,
          },
          ...previous,
        ];
      });
      setSelectedRunId('');
      toast.success(`Multi-agent evaluation completed for ${requestId}.`);
      appendLog({
        actor: 'Procurement Coordinator',
        actorType: 'agent',
        action: `Evaluated ${requestId}`,
        target: result.workflow_run_id,
        details: `Workflow status: ${result.workflow_status}.`,
        severity: 'info',
      });
      if (onWorkflowMutated) await onWorkflowMutated();
    } catch (err) {
      setError(err.message || 'Evaluation failed.');
      setRevision((value) => value + 1);
    } finally {
      setWorking(false);
    }
  }

  async function handleAutoResumed(updatedResult) {
    setRuns((previous) => [
      {
        workflowId: updatedResult.workflow_run_id,
        response: updatedResult,
      },
      ...previous,
    ]);
    setSelectedRunId('');
    if (onWorkflowMutated) await onWorkflowMutated();
  }

  const latest = runs[0];
  const run = runs.find((row) => row.workflowId === selectedRunId) || latest;
  const result = run?.response || null;
  const isLatest = run === latest;
  const readyForApproval =
    result?.workflow_status === 'awaiting_human_approval' ||
    result?.workflow_status === 'mock_purchase_order_created';
  const busy = loading || working;

  return (
    <div className="space-y-5">
      {/* Interactive React Flow Topology + Selected Agent Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <Suspense fallback={<GraphFallback />}>
          <WorkflowGraph
            result={result}
            working={working}
            selectedAgentId={selectedAgentId}
            onSelectAgent={onSelectAgent}
          />
        </Suspense>
        <AgentDetailsPanel agentId={selectedAgentId} result={result} working={working} />
      </div>

      {/* Action Bar for Active Target */}
      <section className="evaluation" aria-busy={busy}>
        <div className="run-controls">
          <div>
            <p className="micro-label mb-1 text-[#2DD4BF]">ACTIVE EVALUATION TARGET</p>
            <h2>{result?.request_details?.item_description || requestId}</h2>
            <p className="font-mono">{requestId}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="review-secondary inline-flex items-center gap-1.5"
              disabled={busy}
              onClick={() => {
                setError('');
                setRevision((value) => value + 1);
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              aria-busy={working}
              className="review-primary inline-flex items-center gap-1.5"
              disabled={busy}
              onClick={() => evaluate({ force: Boolean(latest) })}
            >
              <Zap className="h-3.5 w-3.5" />
              {working ? 'Running Agents…' : latest ? 'Re-evaluate Request' : 'Run Evaluation'}
            </button>
            {readyForApproval && (
              <Link
                to={`/review?request=${encodeURIComponent(requestId)}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[0.65rem] border border-[#A78BFA]/45 bg-[#A78BFA]/15 px-3.5 py-2 text-xs font-bold text-[#A78BFA] transition hover:bg-[#A78BFA]/25 hover:text-white"
              >
                Review &amp; Approve
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {error && (
          <ErrorBanner
            title="Evaluation notice"
            message={error}
            onRetry={() => {
              setError('');
              setRevision((value) => value + 1);
            }}
          />
        )}

        {loading && (
          <p className="text-xs text-slate-400" role="status">
            Loading saved evaluations…
          </p>
        )}

        {!busy && !result && !error && (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#06070A] p-7 text-center">
            <Cpu className="mx-auto mb-2.5 h-6 w-6 text-[#2DD4BF]" />
            <p className="text-sm font-semibold text-white">Ready to launch multi-agent evaluation</p>
            <p className="mt-1 text-xs text-slate-400">
              Click &ldquo;Run Evaluation&rdquo; to check warehouse stock, discover supplier offers, and audit compliance.
            </p>
          </div>
        )}

        {result && (
          <>
            <RecoveryVisualization result={result} />
            {isLatest && (
              <InlineIntervention
                requestId={requestId}
                result={result}
                vendors={vendors}
                busy={busy}
                onResumed={handleAutoResumed}
                onError={setError}
                onOpenSuppliers={() => setWorkbenchTab('suppliers')}
              />
            )}
          </>
        )}
      </section>

      {/* Integrated Workflow Workbench Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Evaluation domain tools"
          className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-1.5"
        >
          {WORKBENCH_TABS.map((item) => {
            const Icon = item.icon;
            const active = workbenchTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setWorkbenchTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/35'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {workbenchTab === 'pipeline' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              <WorkflowTimeline result={result} runId={run?.workflowId} />
              {result && (
                <RecommendationPanel
                  result={result}
                  canReview={false}
                  showPoLink={false}
                  onInspectInventory={() => setWorkbenchTab('inventory')}
                />
              )}
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 space-y-4">
                <div>
                  <p className="micro-label text-[#A78BFA]">RUN TELEMETRY</p>
                  <h3 className="mt-1 text-sm font-bold text-white">Workflow Execution</h3>
                </div>

                {runs.length > 0 ? (
                  <>
                    <label className="run-picker">
                      Evaluation History ({runs.length})
                      <select
                        value={run?.workflowId || ''}
                        disabled={busy}
                        onChange={(e) => setSelectedRunId(e.target.value)}
                      >
                        {runs.map((row, index) => (
                          <option key={row.workflowId} value={row.workflowId}>
                            {index === 0 ? 'Latest · ' : ''}
                            {row.workflowId} · {WORKFLOW_LABELS[row.response.workflow_status] || row.response.workflow_status}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#06070A] p-3.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Run ID</span>
                        <span className="font-mono text-[#2DD4BF]">{run?.workflowId}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Qty Requested</span>
                        <span className="font-mono text-white">{result?.request_details?.quantity ?? '—'}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Budget Cap</span>
                        <span className="font-mono text-white">
                          {result?.request_details?.budget_amount
                            ? formatCurrency(result.request_details.budget_amount, false, result.request_details.currency)
                            : '—'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Deadline</span>
                        <span className="font-mono text-slate-300">{result?.request_details?.deadline || '—'}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">No saved runs yet for {requestId}.</p>
                )}
              </div>

              {readyForApproval && (
                <div className="rounded-2xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/[0.06] p-5 space-y-3">
                  <p className="micro-label text-[#2DD4BF]">NEXT STEP</p>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Evaluation has produced a provisional recommendation. Proceed to human review to approve or reject the simulated purchase order.
                  </p>
                  <Link
                    to={`/review?request=${encodeURIComponent(requestId)}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2DD4BF] px-4 py-2.5 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4]"
                  >
                    Continue to Review &amp; Approve
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </aside>
          </div>
        )}

        {workbenchTab === 'inventory' && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
            <IntegratedInventoryPanel selectedRequestId={requestId} />
          </div>
        )}

        {workbenchTab === 'suppliers' && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
            <IntegratedSuppliersPanel />
          </div>
        )}

        {workbenchTab === 'quotations' && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
            <IntegratedQuotationsPanel selectedRequestId={requestId} />
          </div>
        )}

        {workbenchTab === 'policy' && <RagChatPanel />}
      </div>
    </div>
  );
}

export default function AIEvaluatesPage() {
  const { purchaseRequests, requestsLoading, requestsError, loadPurchaseRequests, vendors, loadWorkflows } =
    useProcurement();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const selected = params.get('request') || purchaseRequests[0]?.requestId || '';
  const initialView = params.get('view');
  const [selectedAgentId, setSelectedAgentId] = useState('orchestrator');
  const [workbenchTab, setWorkbenchTab] = useState(
    WORKBENCH_TABS.some((t) => t.id === initialView) ? initialView : 'pipeline'
  );

  return (
    <div className="review-workspace">
      <header className="review-heading">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="micro-label mb-1.5 flex items-center gap-2 text-[#A78BFA]">
              <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
              STEP 2 · AI EVALUATES
            </p>
            <h1>AI Evaluation &amp; Orchestration</h1>
            <p>
              Inspect live multi-agent orchestration, resolve missing stock or supplier data inline, and manage inventory, quotations, and policy evidence.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-white/[0.1] bg-[#0D0F14] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#2DD4BF]/40 hover:text-white lg:self-auto"
          >
            + New Request
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-white/[0.08] pt-4">
          <label className="run-picker max-w-xl flex-1">
            Target Purchase Request
            <select
              value={selected}
              onChange={(e) => setParams({ request: e.target.value })}
              disabled={Boolean(requestsError) && purchaseRequests.length === 0}
            >
              {!purchaseRequests.some((r) => r.requestId === selected) && (
                <option value={selected}>
                  {selected ||
                    (requestsError
                      ? 'Requests unavailable (check backend)'
                      : requestsLoading
                      ? 'Loading requests…'
                      : 'Choose a saved request')}
                </option>
              )}
              {purchaseRequests.map((r) => (
                <option key={r.requestId} value={r.requestId}>
                  {r.title} · {r.requestId}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {requestsError && (
        <ErrorBanner
          title="Purchase Requests Endpoint Unavailable"
          message={requestsError}
          onRetry={() => loadPurchaseRequests()}
        />
      )}

      {selected ? (
        <EvaluationRunSection
          key={selected}
          requestId={selected}
          initialError={state?.evaluationError}
          vendors={vendors}
          onWorkflowMutated={loadWorkflows}
          selectedAgentId={selectedAgentId}
          onSelectAgent={setSelectedAgentId}
          workbenchTab={workbenchTab}
          setWorkbenchTab={setWorkbenchTab}
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
            <Suspense fallback={<GraphFallback />}>
              <WorkflowGraph result={null} selectedAgentId={selectedAgentId} onSelectAgent={setSelectedAgentId} />
            </Suspense>
            <AgentDetailsPanel agentId={selectedAgentId} result={null} />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
            <WorkflowTimeline result={null} />
            <div className="h-fit space-y-3 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span>{requestsError ? 'Waiting for Purchase Request API' : 'No Purchase Request Selected'}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                {requestsError
                  ? 'The orchestration topology remains inspectable in idle mode. Retry once the backend API is reachable.'
                  : 'Create a purchase request in Step 1 to run Inventory Sage, Vendor Scout, Finance Guard, and Compliance Sentinel.'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {requestsError ? (
                  <button
                    type="button"
                    onClick={() => loadPurchaseRequests()}
                    className="review-primary"
                  >
                    Retry Request List
                  </button>
                ) : (
                  <Link to="/" className="review-primary inline-flex items-center gap-1.5">
                    Create First Request →
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Allow accessing domain tools (Inventory, Suppliers, Quotations, Policy RAG) even before a request is selected */}
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Domain tools"
              className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-1.5"
            >
              {WORKBENCH_TABS.filter((t) => t.id !== 'pipeline').map((item) => {
                const Icon = item.icon;
                const active = workbenchTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setWorkbenchTab(item.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border border-[#2DD4BF]/35 bg-[#2DD4BF]/15 text-[#2DD4BF]'
                        : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {workbenchTab === 'inventory' && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
                <IntegratedInventoryPanel selectedRequestId="" />
              </div>
            )}
            {workbenchTab === 'suppliers' && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
                <IntegratedSuppliersPanel />
              </div>
            )}
            {workbenchTab === 'quotations' && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5">
                <IntegratedQuotationsPanel selectedRequestId="" />
              </div>
            )}
            {workbenchTab === 'policy' && <RagChatPanel />}
            {workbenchTab === 'pipeline' && (
              <Card className="p-5">
                <EmptyState
                  icon={FileText}
                  title="Select or create a purchase request"
                  description="Choose one of the domain tabs above to inspect stock, suppliers, quotations, or policy docs anytime."
                />
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
