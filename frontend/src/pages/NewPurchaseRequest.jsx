import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bot, ClipboardList, Send } from 'lucide-react';
import { toast } from 'sonner';
import { useProcurement } from '../context/ProcurementContext';
import IntakeChatPanel from '../components/requests/IntakeChatPanel';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/common/FormControls';
import { ErrorBanner } from '../components/common/StateFeedback';
import { formatCurrency } from '../utils/formatters';

export default function NewPurchaseRequest() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPrompt = searchParams.get('prompt') || '';
  const initialMode = searchParams.get('mode') === 'form' ? 'form' : 'chat';
  const { submitPurchaseRequest } = useProcurement();

  const buildInitialForm = () => ({
    title: '',
    itemName: '',
    category: 'IT Infrastructure',
    description: '',
    justification: '',
    quantity: '',
    estimatedUnitPrice: '',
    currency: 'INR',
    requestedBy: '',
    requiredDeliveryDate: '',
    specifications: '',
  });

  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState(buildInitialForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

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
      requestedBy: draft.requestedBy || prev.requestedBy,
      requiredDeliveryDate: draft.requiredDeliveryDate || prev.requiredDeliveryDate,
      specifications: Array.isArray(draft.specifications)
        ? draft.specifications.join(', ')
        : draft.specifications || prev.specifications,
    }));
    setErrors({});
    setMode('form');
    toast.info('Draft loaded into Direct Form.');
  };

  const modeSwitcher = (
    <div
      className="intake-mode-switch"
      role="tablist"
      aria-label="Request entry mode"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'form'}
        onClick={() => setMode('form')}
        className={`intake-mode-option ${mode === 'form' ? 'is-active' : ''}`}
      >
        <ClipboardList className="h-3.5 w-3.5" />
        Direct Form
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'chat'}
        onClick={() => setMode('chat')}
        className={`intake-mode-option ${mode === 'chat' ? 'is-active' : ''}`}
      >
        <Bot className="h-3.5 w-3.5" />
        Chat with Agent
      </button>
    </div>
  );

  const directForm = (
    <div className="intake-form-view" role="tabpanel" aria-label="Direct purchase request form">
      <div className="intake-form-inner">
        <div className="intake-form-intro">
          <span>DIRECT REQUEST</span>
          <h2>Build your purchase request</h2>
          <p>Fill in the details below. Your request will be saved and evaluated by the procurement agents.</p>
        </div>
        {apiError && <ErrorBanner title="Submission failed" message={apiError} />}
        <form onSubmit={handleSubmit} className="intake-direct-form space-y-7" noValidate>
            {/* Section 1: Item & Title */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F0FF] text-[11px] font-bold text-[#5B21B6]">
                  1
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E1B4B]">
                  Request Title &amp; Product Details
                </h3>
              </div>

              <FormField label="Purchase Request Title" required error={errors.title}>
                <TextInput
                  placeholder="e.g., Business laptop refresh"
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

            </div>

            {/* Section 2: Description, Specs & Justification */}
            <div className="space-y-4 border-t border-[#EDF3FA] pt-6">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E6F8F5] text-[11px] font-bold text-[#0F766E]">
                  2
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E1B4B]">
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

            {/* Section 3: Costing and timeline */}
            <div className="space-y-4 border-t border-[#EDF3FA] pt-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F0FF] text-[11px] font-bold text-[#5B21B6]">
                    3
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E1B4B]">
                    Quantity, Cost &amp; Delivery
                  </h3>
                </div>
                <div className="rounded-full border border-[#DDD6FE] bg-[#F8F7FC] px-3 py-1 text-xs font-semibold text-[#1E1B4B] tabular-nums">
                  Est. Total: <span className="text-[#5B21B6]">{formatCurrency(previewTotal, false, form.currency)}</span>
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
                className="intake-glass-button"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="intake-glass-primary"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Saving request…' : 'Submit and evaluate'}
              </button>
            </div>
        </form>
      </div>
    </div>
  );

  return (
    <IntakeChatPanel
      mode={mode}
      directForm={directForm}
      modeSwitcher={modeSwitcher}
      onSwitchToForm={() => setMode('form')}
      initialPrompt={initialPrompt}
      onConfirmAndLaunch={handleChatConfirmAndLaunch}
      onLoadIntoForm={handleLoadDraftIntoForm}
    />
  );
}
