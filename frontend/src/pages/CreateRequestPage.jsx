import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, Info, RefreshCw, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import Badge from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/common/FormControls';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import RequestDetailModal from '../components/requests/RequestDetailModal';
import { evaluateSavedRequest } from '../services/procurementApi';
import { formatCurrency, getLocalTodayIso, getRequestKey, getStatusVariant } from '../utils/formatters';

export default function CreateRequestPage() {
  const navigate = useNavigate();
  const {
    submitPurchaseRequest,
    inventory,
    purchaseRequests,
    requestsLoading,
    requestsError,
    loadPurchaseRequests,
    loadWorkflows,
  } = useProcurement();

  const buildInitialForm = () => ({
    title: '',
    itemName: '',
    category: 'IT Infrastructure',
    description: '',
    justification: '',
    quantity: '',
    estimatedUnitPrice: '',
    currency: 'INR',
    department: '',
    customDepartment: '',
    requestedBy: '',
    requiredDeliveryDate: '',
    deliveryLocation: '',
    specifications: '',
  });

  const [form, setForm] = useState(buildInitialForm);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [detailRequestId, setDetailRequestId] = useState(null);
  const submitInFlightRef = useRef(false);
  const todayIso = getLocalTodayIso();

  const matchingInventory =
    form.itemName.trim().length >= 2
      ? inventory.find((item) => item.productName?.toLowerCase() === form.itemName.trim().toLowerCase())
      : null;

  const qtyNum = Number(form.quantity);
  const unitPriceNum = Number(form.estimatedUnitPrice);
  const previewTotal =
    Number.isFinite(qtyNum) && qtyNum > 0 && Number.isFinite(unitPriceNum) && unitPriceNum > 0
      ? qtyNum * unitPriceNum
      : 0;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (apiError) setApiError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      nextErrors.title = 'Purchase request title must be at least 3 characters.';
    }
    if (!form.itemName.trim() || form.itemName.trim().length < 2) {
      nextErrors.itemName = 'Item name must be at least 2 characters.';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      nextErrors.description = 'Description must be at least 5 characters.';
    }
    if (!form.justification.trim() || form.justification.trim().length < 5) {
      nextErrors.justification = 'Justification must be at least 5 characters.';
    }
    if (!form.quantity || !Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 1) {
      nextErrors.quantity = 'Quantity must be a positive whole number (>= 1).';
    }
    if (!form.estimatedUnitPrice || !Number.isFinite(Number(form.estimatedUnitPrice)) || Number(form.estimatedUnitPrice) <= 0) {
      nextErrors.estimatedUnitPrice = 'Estimated unit price must be greater than 0.';
    }
    if (!form.department) {
      nextErrors.department = 'Choose a department.';
    } else if (form.department === 'Other' && form.customDepartment.trim().length < 2) {
      nextErrors.customDepartment = 'Enter a department name (at least 2 characters).';
    }
    if (form.requestedBy.trim().length < 2) {
      nextErrors.requestedBy = 'Enter at least two characters for the requester.';
    }
    if (!form.requiredDeliveryDate) {
      nextErrors.requiredDeliveryDate = 'Required delivery date is required.';
    } else if (form.requiredDeliveryDate < todayIso) {
      nextErrors.requiredDeliveryDate = 'Required delivery date cannot be in the past.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current) return;
    setApiError('');
    if (!validate()) return;

    const effectiveDepartment =
      form.department === 'Other' ? form.customDepartment.trim() : form.department;

    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      const created = await submitPurchaseRequest({
        ...form,
        department: effectiveDepartment,
      });
      toast.success(`Saved request ${created.requestId}. Launching AI evaluation…`);
      const targetUrl = '/evaluate?request=' + encodeURIComponent(created.requestId);
      setEvaluating(true);
      try {
        await evaluateSavedRequest(created.requestId);
        await loadWorkflows();
        navigate(targetUrl);
      } catch (error) {
        toast.warning(`Request saved; evaluation needs retry (${error.message}).`);
        navigate(targetUrl, { state: { evaluationError: error.message } });
      }
    } catch (err) {
      const msg = err.message || 'Unable to submit purchase request. Please try again.';
      setApiError(msg);
      if (Array.isArray(err.fieldErrors) && err.fieldErrors.length > 0) {
        const mapped = {};
        err.fieldErrors.forEach((fe) => {
          if (fe.field) {
            const targetField =
              fe.field === 'department' && form.department === 'Other' ? 'customDepartment' : fe.field;
            mapped[targetField] = fe.message;
          }
        });
        setErrors((prev) => ({ ...prev, ...mapped }));
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="micro-label mb-1.5 flex items-center gap-2 text-[#2DD4BF]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
          STEP 1 · CREATE REQUEST
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">
          Create Purchase Request
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Submit a purchase request below to run automated stock verification, supplier discovery, finance audit, and policy checks.
        </p>
      </div>

      {apiError && <ErrorBanner title="Submission failed" message={apiError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Structured Purchase Request Form */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Purchase Request Details"
            subtitle="Estimated total sets the budget benchmark for AI evaluation."
          />
          <form onSubmit={handleSubmit} className="space-y-6 p-6" noValidate>
            {/* Section 1: Item & Title */}
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[11px] font-bold text-[#2DD4BF]">
                  1
                </span>
                <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                  Request Title &amp; Item
                </h2>
              </div>

              <FormField label="Purchase Request Title" required error={errors.title}>
                <TextInput
                  placeholder="e.g., Q4 Bengaluru Engineering Laptop Refresh"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormField label="Item Name" required error={errors.itemName}>
                  <TextInput
                    placeholder="e.g., Business Laptop or Office Monitor 27-inch"
                    value={form.itemName}
                    onChange={(e) => updateField('itemName', e.target.value)}
                  />
                </FormField>

                <FormField label="Category" required>
                  <SelectInput value={form.category} onChange={(e) => updateField('category', e.target.value)}>
                    <option>IT Infrastructure</option>
                    <option>Cloud &amp; Networking</option>
                    <option>R&amp;D Equipment</option>
                    <option>Workplace &amp; Facilities</option>
                    <option>Cybersecurity &amp; Access</option>
                    <option>Software &amp; SaaS</option>
                    <option>Other</option>
                  </SelectInput>
                </FormField>
              </div>

              {matchingInventory && (
                <div className="flex items-start gap-3 rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-4 py-3 text-xs text-slate-200">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
                  <div>
                    <span className="font-bold text-[#2DD4BF]">
                      Warehouse Stock Match ({matchingInventory.sku}):
                    </span>{' '}
                    {Math.max(0, matchingInventory.availableQuantity - matchingInventory.reservedQuantity)} unreserved units available in{' '}
                    {matchingInventory.storageLocation}.
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Specifications & Justification */}
            <div className="space-y-4 border-t border-white/[0.08] pt-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#A78BFA]/30 bg-[#A78BFA]/10 text-[11px] font-bold text-[#A78BFA]">
                  2
                </span>
                <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                  Specifications &amp; Justification
                </h2>
              </div>

              <FormField
                label="Required Specifications (Optional)"
                hint="Comma-separated technical requirements for supplier matching."
              >
                <TextInput
                  placeholder="e.g., 16GB RAM, 512GB SSD"
                  value={form.specifications}
                  onChange={(e) => updateField('specifications', e.target.value)}
                />
              </FormField>

              <FormField label="Purchase Description" required error={errors.description}>
                <TextAreaInput
                  rows={3}
                  placeholder="Describe product specifications, model expectations, or warranty needs..."
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                />
              </FormField>

              <FormField label="Business Justification" required error={errors.justification}>
                <TextAreaInput
                  rows={3}
                  placeholder="Explain operational impact, deadline, or replacement need..."
                  value={form.justification}
                  onChange={(e) => updateField('justification', e.target.value)}
                />
              </FormField>
            </div>

            {/* Section 3: Quantity, Budget & Delivery */}
            <div className="space-y-4 border-t border-white/[0.08] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[11px] font-bold text-[#2DD4BF]">
                    3
                  </span>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                    Quantity, Budget &amp; Delivery
                  </h2>
                </div>
                <div className="rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-3 py-1 text-xs font-semibold text-slate-200 tabular-nums">
                  Est. Total:{' '}
                  <span className="text-[#2DD4BF]">{formatCurrency(previewTotal, false, form.currency)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormField label="Quantity" required error={errors.quantity}>
                  <TextInput
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(e) => updateField('quantity', e.target.value)}
                  />
                </FormField>

                <FormField label="Currency" required>
                  <SelectInput value={form.currency} onChange={(e) => updateField('currency', e.target.value)}>
                    <option value="INR">INR · Indian rupee (₹)</option>
                    <option value="USD">USD · US dollar ($)</option>
                  </SelectInput>
                </FormField>

                <FormField label={`Estimated Unit Price (${form.currency})`} required error={errors.estimatedUnitPrice}>
                  <TextInput
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.estimatedUnitPrice}
                    onChange={(e) => updateField('estimatedUnitPrice', e.target.value)}
                  />
                </FormField>

                <FormField label="Requesting Department" required error={errors.department}>
                  <SelectInput value={form.department} onChange={(e) => updateField('department', e.target.value)}>
                    <option value="">Choose a department</option>
                    <option>AI Research &amp; ML</option>
                    <option>Core Infrastructure</option>
                    <option>Product Engineering</option>
                    <option>Hardware Engineering</option>
                    <option>InfoSec</option>
                    <option>Workplace Operations</option>
                    <option value="Other">Other</option>
                  </SelectInput>
                </FormField>

                {form.department === 'Other' && (
                  <FormField label="Specify Department" required error={errors.customDepartment}>
                    <TextInput
                      placeholder="e.g., Finance & Legal Operations"
                      value={form.customDepartment}
                      onChange={(e) => updateField('customDepartment', e.target.value)}
                    />
                  </FormField>
                )}

                <FormField label="Requested By" required error={errors.requestedBy}>
                  <TextInput
                    placeholder="e.g., Aarav Sharma"
                    value={form.requestedBy}
                    onChange={(e) => updateField('requestedBy', e.target.value)}
                  />
                </FormField>

                <FormField label="Required Delivery Date" required error={errors.requiredDeliveryDate}>
                  <TextInput
                    type="date"
                    min={todayIso}
                    value={form.requiredDeliveryDate}
                    onChange={(e) => updateField('requiredDeliveryDate', e.target.value)}
                  />
                </FormField>

                <FormField
                  label="Delivery City (Optional)"
                  hint="Leave blank to include Pan-India suppliers."
                >
                  <TextInput
                    placeholder="e.g., Bengaluru, Mumbai, Delhi NCR"
                    value={form.deliveryLocation}
                    onChange={(e) => updateField('deliveryLocation', e.target.value)}
                  />
                </FormField>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/[0.08] pt-5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setForm(buildInitialForm());
                  setErrors({});
                  setApiError('');
                }}
                className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:text-white disabled:opacity-50"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2DD4BF] px-5 py-2.5 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {evaluating
                  ? 'Evaluating with AI…'
                  : submitting
                  ? 'Saving request…'
                  : 'Submit and evaluate'}
              </button>
            </div>
          </form>
        </Card>

        {/* Right Column: Saved Purchase Requests & Budget Summary */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#A78BFA]/25 bg-[#A78BFA]/[0.06] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#A78BFA]">
              <Sparkles className="h-4 w-4" />
              Automated AI Evaluation on Submit
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Submitting saves your request (estimated{' '}
              <span className="font-bold text-white">
                {formatCurrency(previewTotal, false, form.currency)}
              </span>
              ) and immediately starts the multi-agent workflow in{' '}
              <strong className="text-white">AI Evaluates</strong>.
            </p>
          </div>

          <Card>
            <CardHeader
              title="Saved Requests"
              subtitle="Resume evaluation for an existing request"
              action={
                <button
                  type="button"
                  onClick={() => loadPurchaseRequests()}
                  aria-label="Refresh saved requests"
                  className="rounded-lg border border-white/[0.09] bg-[#06070A] p-1.5 text-slate-400 transition hover:border-[#2DD4BF]/40 hover:text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${requestsLoading ? 'animate-spin text-[#2DD4BF]' : ''}`} />
                </button>
              }
            />
            <div className="p-4">
              {requestsError ? (
                <ErrorBanner
                  title="Could not load requests"
                  message={requestsError}
                  onRetry={() => loadPurchaseRequests()}
                />
              ) : requestsLoading ? (
                <LoadingSkeleton rows={3} />
              ) : purchaseRequests.length === 0 ? (
                <EmptyState
                  title="No saved requests yet"
                  description="Submit the form to create your first purchase request."
                />
              ) : (
                <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                  {purchaseRequests.map((req) => (
                    <div
                      key={getRequestKey(req)}
                      className="rounded-xl border border-white/[0.07] bg-[#06070A] p-3.5 transition hover:border-white/[0.15]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] font-bold text-[#2DD4BF]">
                            {req.requestId}
                          </span>
                          <p className="mt-0.5 truncate text-xs font-semibold text-white">{req.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">
                            {req.quantity} × {req.itemName} ·{' '}
                            <span className="font-mono text-slate-300">
                              {formatCurrency(req.estimatedTotalCost, false, req.currency)}
                            </span>
                          </p>
                        </div>
                        <Badge variant={getStatusVariant(req.status)} dot>
                          {req.status}
                        </Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailRequestId(getRequestKey(req))}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 transition hover:text-white"
                        >
                          <Eye className="h-3 w-3" />
                          Details
                        </button>
                        <Link
                          to={`/evaluate?request=${encodeURIComponent(req.requestId)}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2DD4BF] transition hover:text-[#5EEAD4]"
                        >
                          Evaluate in AI
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <RequestDetailModal
        requestId={detailRequestId}
        isOpen={Boolean(detailRequestId)}
        onClose={() => setDetailRequestId(null)}
      />
    </div>
  );
}
