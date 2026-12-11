import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ClipboardList, Info, Layers, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import IntakeChatPanel from '../components/requests/IntakeChatPanel';
import { Card, CardHeader } from '../components/common/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/common/FormControls';
import { ErrorBanner } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

const WORKFLOW_STEPS = [
  '1. Submit requirements — request is saved and inventory is checked.',
  '2. Agents auto-search verified supplier offers, budget & compliance.',
  '3. Provide missing info inline only if needed (auto-resumes).',
  '4. Approve or reject recommendation to create a mock order.',
];

export default function NewPurchaseRequest() {
  const navigate = useNavigate();
  const { submitPurchaseRequest, inventory } = useProcurement();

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
    requestedBy: '',
    requiredDeliveryDate: '',
    deliveryLocation: '',
    specifications: '',
  });

  const [mode, setMode] = useState('form');
  const [form, setForm] = useState(buildInitialForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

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
    if (!form.department) nextErrors.department = 'Choose a department.';
    if (form.requestedBy.trim().length < 2) {
      nextErrors.requestedBy = 'Enter at least two characters for the requester.';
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
      toast.success(`Request ${created.requestId} saved — launching agents…`);
      navigate(`/ai-workspace?request=${encodeURIComponent(created.requestId)}&auto=1`);
    } catch (err) {
      toast.error(err.message || 'Unable to submit purchase request.');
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

  const handleChatConfirmAndLaunch = async (confirmedDraft) => {
    const created = await submitPurchaseRequest({
      ...confirmedDraft,
      specifications: Array.isArray(confirmedDraft.specifications)
        ? confirmedDraft.specifications.join(', ')
        : confirmedDraft.specifications || '',
    });
    toast.success(`Request ${created.requestId} confirmed — launching agents…`);
    navigate(`/ai-workspace?request=${encodeURIComponent(created.requestId)}&auto=1`);
  };

  const handleLoadDraftIntoForm = (draft) => {
    setForm((prev) => ({
      ...prev,
      title: draft.title || prev.title,
      itemName: draft.itemName || prev.itemName,
      category: draft.category || prev.category,
      description: draft.description || prev.description,
      justification: draft.justification || prev.justification,
      quantity: draft.quantity != null ? String(draft.quantity) : prev.quantity,
      estimatedUnitPrice:
        draft.estimatedUnitPrice != null ? String(draft.estimatedUnitPrice) : prev.estimatedUnitPrice,
      currency: draft.currency || prev.currency,
      department: draft.department || prev.department,
      requestedBy: draft.requestedBy || prev.requestedBy,
      requiredDeliveryDate: draft.requiredDeliveryDate || prev.requiredDeliveryDate,
      deliveryLocation: draft.deliveryLocation || prev.deliveryLocation,
      specifications: Array.isArray(draft.specifications)
        ? draft.specifications.join(', ')
        : draft.specifications || prev.specifications,
    }));
    setErrors({});
    setMode('form');
    toast.info('Draft loaded into Direct Form.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">New Purchase Request</h2>
          <p className="mt-1 text-sm text-slate-500">
            Fill the direct form or chat with the DB-aware Intake Agent to confirm your final procurement prompt.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-[#DCE7F5] bg-[#F5F9FF] p-1 self-start" role="tablist" aria-label="Request entry mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'form'}
            onClick={() => setMode('form')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200 ${
              mode === 'form'
                ? 'bg-white text-[#13294B] shadow-2xs'
                : 'text-slate-500 hover:text-[#13294B]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#2563EB]" />
            Direct Form
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'chat'}
            onClick={() => setMode('chat')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200 ${
              mode === 'chat'
                ? 'bg-white text-[#13294B] shadow-2xs'
                : 'text-slate-500 hover:text-[#13294B]'
            }`}
          >
            <Bot className="h-3.5 w-3.5 text-[#0D9488]" />
            Chat with Agent
          </button>
        </div>
      </div>

      {mode === 'chat' ? (
        <IntakeChatPanel
          onConfirmAndLaunch={handleChatConfirmAndLaunch}
          onLoadIntoForm={handleLoadDraftIntoForm}
        />
      ) : (
        <>
      {apiError && <ErrorBanner title="Submission failed" message={apiError} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form Card */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Request details"
            subtitle="The estimated total is used as the budget for this evaluation."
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

            {/* Section 2: Description, Specs & Justification */}
            <div className="space-y-4 border-t border-[#EDF3FA] pt-6">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E6F8F5] text-[11px] font-bold text-[#0F766E]">
                  2
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#13294B]">
                  Specifications, Description &amp; Justification
                </h3>
              </div>

              <FormField
                label="Required Specifications (Optional)"
                hint="Comma-separated technical specs for multi-vendor filtering (leave blank to compare all variants)."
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
                  Est. Total: <span className="text-[#2563EB]">{formatCurrency(previewTotal, false, form.currency)}</span>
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

                <FormField label={'Estimated Unit Price (' + form.currency + ')'} required error={errors.estimatedUnitPrice}>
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
                  </SelectInput>
                </FormField>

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

            <div className="flex items-center justify-end gap-3 border-t border-[#EDF3FA] pt-5">
              <button
                type="button"
                onClick={() => {
                  setForm(buildInitialForm());
                  setErrors({});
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
                {submitting ? 'Saving request…' : 'Submit and evaluate'}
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
              Total estimated cost (<span className="font-bold text-[#13294B]">{formatCurrency(previewTotal, false, form.currency)}</span>) is
              recomputed and validated by the backend before saving to Supabase Postgres.
            </p>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
