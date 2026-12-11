import { useEffect, useState } from 'react';
import { FileCheck2, FileUp, Info, X } from 'lucide-react';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../common/FormControls';
import { ErrorBanner } from '../common/StateFeedback';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function buildInitialForm(vendors, requests, preferredRequest) {
  const request = requests.find((r) => r.id === preferredRequest) || requests[0];
  const today = new Date();
  const validity = new Date(today);
  validity.setDate(validity.getDate() + 30);
  return {
    vendorId: vendors[0]?.id || '',
    requestId: request?.id || '',
    referenceNumber: '',
    quotationDate: today.toISOString().slice(0, 10),
    validityDate: validity.toISOString().slice(0, 10),
    productDetails: request?.itemName || '',
    quantity: request?.quantity ?? '',
    unitPrice: '',
    tax: '',
    deliveryCharges: '',
    totalAmount: '',
    autoCalculateTotal: true,
    deliveryDays: '',
    paymentTerms: '',
  };
}

export default function QuotationUploadModal({ isOpen, onClose, vendors, requests, preferredRequest, onUpload }) {
  const [form, setForm] = useState(() => buildInitialForm(vendors, requests, preferredRequest));
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [errors, setErrors] = useState({});
  const [fileError, setFileError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(vendors, requests, preferredRequest));
      setSelectedFile(null);
      setErrors({});
      setFileError('');
      setSaving(false);
    }
  }, [isOpen, vendors, requests, preferredRequest]);

  const currency = requests.find((r) => r.id === form.requestId)?.currency || 'USD';
  const recomputeTotal = (nextForm) => {
    if (!nextForm.autoCalculateTotal) return nextForm;
    const qty = Number(nextForm.quantity || 0);
    const price = Number(nextForm.unitPrice || 0);
    const tax = Number(nextForm.tax || 0);
    const deliv = Number(nextForm.deliveryCharges || 0);
    const sum = qty * price + tax + deliv;
    return { ...nextForm, totalAmount: Number.isFinite(sum) && sum > 0 ? sum.toFixed(2) : '0' };
  };

  const updateField = (field, value) => {
    setForm((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'requestId') {
        const matchedReq = requests.find((r) => r.id === value);
        if (matchedReq) {
          updated.productDetails = matchedReq.itemName || updated.productDetails;
          if (matchedReq.quantity) updated.quantity = String(matchedReq.quantity);
        }
      }
      return recomputeTotal(updated);
    });
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateAndAttachFile = (file) => {
    setFileError('');
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setFileError('Only PDF quotation documents (.pdf) are supported.');
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('File exceeds the 10 MB maximum size limit.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    validateAndAttachFile(file);
  };

  const validate = () => {
    const nextErrors = {};
    if (!selectedFile) {
      setFileError('Please select or drop a PDF quotation file.');
    }
    if (!form.vendorId) nextErrors.vendorId = 'Select a vendor.';
    if (!form.requestId) nextErrors.requestId = 'Select an associated purchase request.';
    if (!form.referenceNumber.trim()) nextErrors.referenceNumber = 'Quotation reference number is required.';
    if (!form.quotationDate) nextErrors.quotationDate = 'Quotation date is required.';
    if (!form.validityDate) nextErrors.validityDate = 'Validity date is required.';
    if (!form.productDetails.trim()) nextErrors.productDetails = 'Product or service details are required.';
    if (!form.quantity || Number(form.quantity) < 1) nextErrors.quantity = 'Quantity must be at least 1.';
    if (!form.unitPrice || Number(form.unitPrice) <= 0) nextErrors.unitPrice = 'Unit price must be greater than 0.';
    if (!form.totalAmount || Number(form.totalAmount) <= 0) nextErrors.totalAmount = 'Total amount must be greater than 0.';
    if (!form.deliveryDays || Number(form.deliveryDays) < 0) nextErrors.deliveryDays = 'Delivery days must be zero or greater.';

    if (form.tax === '' || Number(form.tax) < 0) nextErrors.tax = 'Enter the tax, or 0 for no tax.';
    if (form.deliveryCharges === '' || Number(form.deliveryCharges) < 0) nextErrors.deliveryCharges = 'Enter shipping, or 0 for free delivery.';
    if (!form.paymentTerms.trim()) nextErrors.paymentTerms = 'Enter the payment terms from the quote.';
    setErrors(nextErrors);
    return Boolean(selectedFile) && Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const vendor = vendors.find((v) => v.id === form.vendorId);
    const req = requests.find((r) => r.id === form.requestId);

    setSaving(true);
    try {
      await onUpload({
        referenceNumber: form.referenceNumber.trim(),
        vendorId: vendor?.id || form.vendorId,
        vendorName: vendor?.companyName || 'Selected Vendor',
        currency,
        vendorReliabilityScore: vendor?.reliabilityScore ?? null,
        requestId: req?.id || form.requestId,
        requestTitle: req?.title || form.requestId,
        productDetails: form.productDetails.trim(),
        quantity: Number(form.quantity),
        unitPrice: Number(form.unitPrice),
        tax: form.tax === '' ? null : Number(form.tax),
        deliveryCharges: form.deliveryCharges === '' ? null : Number(form.deliveryCharges),
        totalAmount: Number(form.totalAmount),
        deliveryDays: Number(form.deliveryDays),
        deliveryTimeline: `${form.deliveryDays} business days`,
        paymentTerms: form.paymentTerms.trim(),
        submissionDate: form.quotationDate,
        validityDate: form.validityDate,
        fileName: selectedFile.name,
        fileSizeKb: Math.max(1, Math.round(selectedFile.size / 1024)),
      });
      onClose();
    } catch (error) {
      setFileError(error.message || 'Could not save this quotation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Supplier Quotation"
      subtitle="Enter the quotation details and save them to the connected procurement database."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* PDF extraction notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 px-4 py-3 text-xs text-[#13294B]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <span>
            The quote details below are saved to the database. The selected PDF is used for its filename and size only;
            its contents are not uploaded or parsed here, so enter the amounts and terms from the document.
          </span>
        </div>

        {/* Drag-and-drop PDF Area */}
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-6 text-center transition ${
              dragActive
                ? 'border-[#2563EB] bg-[#EBF4FF]'
                : 'border-[#BBD4F4] bg-gradient-to-b from-[#F5F9FF] to-[#FAFCFF] hover:border-[#3B82F6]'
            }`}
          >
            {selectedFile ? (
              <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-[#BDECE4] bg-white px-4 py-3 text-left shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F8F5] text-[#0D9488]">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#13294B]">{selectedFile.name}</p>
                    <p className="text-[11px] text-slate-500">
                      PDF Document • {(selectedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#3B82F6] shadow-xs">
                  <FileUp className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-xs font-bold text-[#13294B]">Drag and drop quotation PDF here</p>
                <p className="mt-0.5 text-[11px] text-slate-500">PDF only • Max size 10 MB</p>
                <label className="mt-3 cursor-pointer rounded-xl border border-[#DCE7F5] bg-white px-4 py-1.5 text-xs font-semibold text-[#2563EB] shadow-2xs transition hover:bg-[#F2F7FD]">
                  Browse Files
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => validateAndAttachFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              </>
            )}
          </div>
          {fileError && <p className="mt-1.5 text-[11px] font-medium text-rose-600">{fileError}</p>}
        </div>

        {/* Vendor & Purchase Request Selection */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Vendor" required error={errors.vendorId}>
            <SelectInput value={form.vendorId} onChange={(e) => updateField('vendorId', e.target.value)}>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.companyName}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Associated Purchase Request" required error={errors.requestId}>
            <SelectInput value={form.requestId} onChange={(e) => updateField('requestId', e.target.value)}>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.title}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        {/* Reference & Dates */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Quotation Reference #" required error={errors.referenceNumber}>
            <TextInput
              value={form.referenceNumber}
              onChange={(e) => updateField('referenceNumber', e.target.value)}
            />
          </FormField>
          <FormField label="Quotation Date" required error={errors.quotationDate}>
            <TextInput
              type="date"
              value={form.quotationDate}
              onChange={(e) => updateField('quotationDate', e.target.value)}
            />
          </FormField>
          <FormField label="Validity Date" required error={errors.validityDate}>
            <TextInput
              type="date"
              value={form.validityDate}
              onChange={(e) => updateField('validityDate', e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Product or Service Details" required error={errors.productDetails}>
          <TextAreaInput
            rows={2}
            placeholder="Item specification, warranty, and support notes..."
            value={form.productDetails}
            onChange={(e) => updateField('productDetails', e.target.value)}
          />
        </FormField>

        {/* Pricing & Terms */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <FormField label="Quantity" required error={errors.quantity}>
            <TextInput
              type="number"
              min="1"
              value={form.quantity}
              onChange={(e) => updateField('quantity', e.target.value)}
            />
          </FormField>
          <FormField label={'Unit Price (' + currency + ')'} required error={errors.unitPrice}>
            <TextInput
              type="number"
              min="1"
              value={form.unitPrice}
              onChange={(e) => updateField('unitPrice', e.target.value)}
            />
          </FormField>
          <FormField label={'Tax (' + currency + ')'} required error={errors.tax} hint="Enter 0 if the quote has no tax">
            <TextInput
              type="number"
              min="0"
              placeholder="Optional"
              value={form.tax}
              onChange={(e) => updateField('tax', e.target.value)}
            />
          </FormField>
          <FormField label={'Delivery (' + currency + ')'} required error={errors.deliveryCharges} hint="Enter 0 if delivery is free">
            <TextInput
              type="number"
              min="0"
              placeholder="Optional"
              value={form.deliveryCharges}
              onChange={(e) => updateField('deliveryCharges', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Delivery Lead Time (Days)" required error={errors.deliveryDays}>
            <TextInput
              type="number"
              min="1"
              value={form.deliveryDays}
              onChange={(e) => updateField('deliveryDays', e.target.value)}
            />
          </FormField>
          <FormField label="Payment Terms" required error={errors.paymentTerms}>
            <TextInput
              placeholder="e.g., Net 30"
              value={form.paymentTerms}
              onChange={(e) => updateField('paymentTerms', e.target.value)}
            />
          </FormField>
          <FormField
            label={'Stated Total (' + currency + ')'}
            required
            error={errors.totalAmount}
          >
            <TextInput
              type="number"
              min="1"
              disabled={form.autoCalculateTotal}
              value={form.totalAmount}
              onChange={(e) => updateField('totalAmount', e.target.value)}
            />
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500">
              <input
                type="checkbox"
                checked={form.autoCalculateTotal}
                onChange={(e) =>
                  setForm((prev) => recomputeTotal({ ...prev, autoCalculateTotal: e.target.checked }))
                }
              />
              Auto-calculate from line items
            </label>
          </FormField>
        </div>

        {Object.keys(errors).length > 0 && (
          <ErrorBanner title="Check required fields" message="Please fix the highlighted fields before uploading." />
        )}

        <div className="flex justify-end gap-2.5 border-t border-[#EDF3FA] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE7F5] px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-[#F4F8FE]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.25)] transition hover:brightness-105 disabled:opacity-60"
          >
            {saving ? 'Saving quotation...' : 'Save Quotation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
