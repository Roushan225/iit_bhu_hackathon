import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileUp, Info, Layers, Send, Sparkles } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { Card, CardHeader } from '../components/common/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/common/FormControls';
import { ErrorBanner } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

const WORKFLOW_STEPS = [
  'Purchase request saved to Supabase Postgres',
  'Inventory availability check',
  'Vendor Research & Quotation comparison',
  'Finance & Compliance verification',
  'Purchase Order draft prepared',
  'Human manager approval before dispatch',
];

export default function NewPurchaseRequest() {
  const { user, submitPurchaseRequest, inventory } = useProcurement();

  const buildInitialForm = () => ({
    title: '',
    itemName: '',
    category: 'IT Infrastructure',
    description: '',
    justification: '',
    quantity: '5',
    estimatedUnitPrice: '1200',
    department: 'AI Research & ML',
    requestedBy: user?.name || 'Aarav Mehta',
    requiredDeliveryDate: '2026-12-20',
  });

  const [form, setForm] = useState(buildInitialForm);
  const [specFileName, setSpecFileName] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const matchingInventory =
    form.itemName.trim().length > 2
      ? inventory.find((item) => item.productName?.toLowerCase().includes(form.itemName.trim().toLowerCase()))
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
    if (!form.requestedBy.trim()) {
      nextErrors.requestedBy = 'Requester name is required.';
    }
    if (!form.requiredDeliveryDate) {
      nextErrors.requiredDeliveryDate = 'Required delivery date is required.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await submitPurchaseRequest(form);
      setSubmittedRequest(created);
      setForm(buildInitialForm());
      setSpecFileName('');
      setErrors({});
    } catch (err) {
      setApiError(err.message || 'Unable to submit purchase request. Please try again.');
      if (Array.isArray(err.fieldErrors) && err.fieldErrors.length > 0) {
        const mapped = {};
        err.fieldErrors.forEach((fe) => {
          if (fe.field) mapped[fe.field] = fe.message;
        });
        setErrors((prev) => ({ ...prev, ...mapped }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">New Purchase Request</h2>
        <p className="mt-1 text-sm text-slate-500">
          Submit a structured requisition to save it in Supabase and make it available for procurement review.
        </p>
      </div>

      {submittedRequest && (
        <div className="rounded-[20px] border border-[#BDECE4] bg-gradient-to-r from-[#E6F8F5] to-[#EBF4FF] p-5 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0D9488] shadow-2xs">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#13294B]">
                  Purchase Request Created ({submittedRequest.requestId})
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  <span className="font-semibold text-[#13294B]">{submittedRequest.title}</span> saved with status{' '}
                  <span className="font-semibold text-[#0F766E]">{submittedRequest.status}</span> and server-calculated
                  total{' '}
                  <span className="font-bold text-[#2563EB] tabular-nums">
                    {formatCurrency(submittedRequest.estimatedTotalCost)}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/requests"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-105"
              >
                View All Requests
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setSubmittedRequest(null)}
                className="rounded-xl border border-[#DCE7F5] bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F4F8FE]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {apiError && <ErrorBanner title="Submission failed" message={apiError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form Card */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Requisition Intake Form"
            subtitle="All fields are validated both client-side and by the backend API"
          />
          <form onSubmit={handleSubmit} className="space-y-7 p-6" noValidate>
            {/* Section 1: Item & Title */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4FF] text-[11px] font-bold text-[#2563EB]">
                  1
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#13294B]">
                  Request Title &amp; Product Details
                </h3>
              </div>

              <FormField label="Purchase Request Title" required error={errors.title}>
                <TextInput
                  placeholder="e.g., Q4 ML Cluster GPU Workstation Expansion"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <FormField label="Item Name" required error={errors.itemName}>
                  <TextInput
                    placeholder="e.g., AI Compute Workstation (Dual RTX)"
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
                <div className="flex items-start gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 px-4 py-3 text-xs text-[#13294B]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                  <div>
                    <span className="font-bold">Inventory Match Found ({matchingInventory.sku}):</span>{' '}
                    {Math.max(0, matchingInventory.availableQuantity - matchingInventory.reservedQuantity)} available units in{' '}
                    {matchingInventory.storageLocation}.
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Description & Justification */}
            <div className="space-y-4 border-t border-[#EDF3FA] pt-6">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E6F8F5] text-[11px] font-bold text-[#0F766E]">
                  2
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#13294B]">
                  Description &amp; Justification
                </h3>
              </div>

              <FormField label="Purchase Description" required error={errors.description}>
                <TextAreaInput
                  rows={3}
                  placeholder="Describe product specifications, model requirements, warranty expectations..."
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                />
              </FormField>

              <FormField
                label="Business Justification"
                required
                error={errors.justification}
                hint="Explain why this purchase is needed so reviewers can evaluate priority."
              >
                <TextAreaInput
                  rows={3}
                  placeholder="Explain operational impact, project deadline, or replacement need..."
                  value={form.justification}
                  onChange={(e) => updateField('justification', e.target.value)}
                />
              </FormField>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-dashed border-[#BBD4F4] bg-[#F6FAFF] px-5 py-4 transition hover:border-[#3B82F6] hover:bg-[#EDF5FF]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#3B82F6] shadow-2xs">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#13294B]">
                      {specFileName ? `Attached: ${specFileName}` : 'Attach Specification Sheet or BoQ (Optional)'}
                    </p>
                    <p className="text-[11px] text-slate-500">PDF, DOCX, or XLSX reference document</p>
                  </div>
                </div>
                <span className="rounded-lg border border-[#DCE7F5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2563EB]">
                  Browse
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xlsx"
                  onChange={(e) => setSpecFileName(e.target.files?.[0]?.name || '')}
                  className="hidden"
                />
              </label>
            </div>

            {/* Section 3: Costing, Department & Timeline */}
            <div className="space-y-4 border-t border-[#EDF3FA] pt-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4FF] text-[11px] font-bold text-[#2563EB]">
                    3
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#13294B]">
                    Quantity, Cost &amp; Delivery
                  </h3>
                </div>
                <div className="rounded-full border border-[#CFE2FA] bg-[#F2F7FD] px-3 py-1 text-xs font-semibold text-[#13294B] tabular-nums">
                  Est. Total: <span className="text-[#2563EB]">{formatCurrency(previewTotal)}</span>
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

                <FormField label="Estimated Unit Price (USD)" required error={errors.estimatedUnitPrice}>
                  <TextInput
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.estimatedUnitPrice}
                    onChange={(e) => updateField('estimatedUnitPrice', e.target.value)}
                  />
                </FormField>

                <FormField label="Requesting Department" required>
                  <SelectInput value={form.department} onChange={(e) => updateField('department', e.target.value)}>
                    <option>AI Research &amp; ML</option>
                    <option>Core Infrastructure</option>
                    <option>Product Engineering</option>
                    <option>Hardware Engineering</option>
                    <option>InfoSec</option>
                    <option>Workplace Operations</option>
                  </SelectInput>
                </FormField>

                <FormField label="Requested By" required error={errors.requestedBy}>
                  <TextInput
                    placeholder="Employee name or ID"
                    value={form.requestedBy}
                    onChange={(e) => updateField('requestedBy', e.target.value)}
                  />
                </FormField>

                <FormField label="Required Delivery Date" required error={errors.requiredDeliveryDate}>
                  <TextInput
                    type="date"
                    value={form.requiredDeliveryDate}
                    onChange={(e) => updateField('requiredDeliveryDate', e.target.value)}
                  />
                </FormField>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#EDF3FA] pt-5">
              <button
                type="button"
                onClick={() => {
                  setForm(buildInitialForm());
                  setErrors({});
                  setSpecFileName('');
                  setApiError('');
                }}
                className="rounded-xl border border-[#DCE7F5] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-[#F4F8FE]"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.28)] transition hover:brightness-105 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Submitting Request...' : 'Submit Purchase Request'}
              </button>
            </div>
          </form>
        </Card>

        {/* Workflow Sidebar */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#CFE2FA] bg-gradient-to-br from-[#EBF4FF] to-[#E6F8F5] text-[#2563EB]">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#13294B]">Procurement Lifecycle</h3>
                <p className="text-xs text-slate-500">Execution sequence on submit</p>
              </div>
            </div>

            <ol className="mt-5 space-y-2.5">
              {WORKFLOW_STEPS.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-center gap-3 rounded-xl border border-[#EDF3FA] bg-[#F8FBFF] px-3.5 py-2.5 text-xs text-slate-700"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#DCE7F5] bg-white text-[10px] font-bold text-[#2563EB]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Card>

          <div className="rounded-[18px] border border-[#BDECE4] bg-gradient-to-br from-[#E6F8F5] to-[#EFF7FF] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
              <Sparkles className="h-4 w-4" />
              Server-Side Cost Calculation
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Total estimated cost (<span className="font-bold text-[#13294B]">{formatCurrency(previewTotal)}</span>) is
              recomputed and validated by the backend before saving to Supabase Postgres.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
