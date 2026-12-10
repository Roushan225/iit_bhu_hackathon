import { useEffect, useRef, useState } from 'react';
import { lazy, Suspense, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Eye, FileCheck2, FileUp, Info, X } from 'lucide-react';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../common/FormControls';
import { ErrorBanner } from '../common/StateFeedback';

const PdfDocumentPreview = lazy(() => import('../common/PdfDocumentPreview'));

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
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [errors, setErrors] = useState({});
  const [fileError, setFileError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitInFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(vendors, requests, preferredRequest));
      setSelectedFile(null);
      setShowPdfPreview(false);
      setErrors({});
      setFileError('');
      setSaving(false);
      submitInFlightRef.current = false;
    }
  }, [isOpen, vendors, requests, preferredRequest]);

  const currency = requests.find((r) => r.id === form.requestId)?.currency || 'INR';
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

  const onDrop = useCallback((acceptedFiles, fileRejections) => {
    setFileError('');
    if (fileRejections?.length > 0) {
      const msg = fileRejections[0]?.errors?.[0]?.message || 'Only PDF quotation documents (.pdf) under 10 MB are supported.';
      setFileError(msg);
      setSelectedFile(null);
      return;
    }
    const file = acceptedFiles?.[0];
    if (file) {
      setSelectedFile(file);
      setShowPdfPreview(true);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    maxSize: MAX_FILE_SIZE_BYTES,
  });

  const validate = () => {
    const nextErrors = {};
    if (!selectedFile) {
      setFileError('Please select or drop a PDF quotation file.');
    }
    if (!form.vendorId) nextErrors.vendorId = 'Select a vendor.';
    if (!form.requestId) nextErrors.requestId = 'Select an associated purchase request.';
    if (!form.referenceNumber.trim() || form.referenceNumber.trim().length < 2) {
      nextErrors.referenceNumber = 'Quotation reference number must be at least 2 characters.';
    }
    if (!form.quotationDate) nextErrors.quotationDate = 'Quotation date is required.';
    if (!form.validityDate) {
      nextErrors.validityDate = 'Validity date is required.';
    } else if (form.quotationDate && form.validityDate < form.quotationDate) {
      nextErrors.validityDate = 'Validity date must be on or after the quotation date.';
    }
    if (!form.productDetails.trim() || form.productDetails.trim().length < 2) {
      nextErrors.productDetails = 'Product or service details must be at least 2 characters.';
    }
    const qty = Number(form.quantity);
    const unitPrice = Number(form.unitPrice);
    const total = Number(form.totalAmount);
    const deliveryDays = Number(form.deliveryDays);
    const tax = Number(form.tax);
    const deliveryCharges = Number(form.deliveryCharges);

    if (form.quantity === '' || !Number.isFinite(qty) || qty <= 0) {
      nextErrors.quantity = 'Quantity must be greater than 0.';
    }
    if (form.unitPrice === '' || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      nextErrors.unitPrice = 'Unit price must be greater than 0.';
    }
    if (form.totalAmount === '' || !Number.isFinite(total) || total <= 0) {
      nextErrors.totalAmount = 'Total amount must be greater than 0.';
    }
    if (form.deliveryDays === '' || !Number.isInteger(deliveryDays) || deliveryDays < 0 || deliveryDays > 3650) {
      nextErrors.deliveryDays = 'Delivery days must be a whole number (0–3650).';
    }
    if (form.tax === '' || !Number.isFinite(tax) || tax < 0) {
      nextErrors.tax = 'Enter the tax amount, or 0 for no tax.';
    }
    if (form.deliveryCharges === '' || !Number.isFinite(deliveryCharges) || deliveryCharges < 0) {
      nextErrors.deliveryCharges = 'Enter delivery charges, or 0 for free delivery.';
    }
    if (!form.paymentTerms.trim()) nextErrors.paymentTerms = 'Enter the payment terms from the quote.';
    setErrors(nextErrors);
    return Boolean(selectedFile) && Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current) return;
    if (!validate()) return;

    const vendor = vendors.find((v) => v.id === form.vendorId);
    const req = requests.find((r) => r.id === form.requestId);

    submitInFlightRef.current = true;
    setSaving(true);
    setFileError('');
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
        tax: Number(form.tax),
        deliveryCharges: Number(form.deliveryCharges),
        totalAmount: Number(form.totalAmount),
        deliveryDays: Number(form.deliveryDays),
        deliveryTimeline: `${form.deliveryDays} business days`,
        paymentTerms: form.paymentTerms.trim(),
        submissionDate: form.quotationDate,
        validityDate: form.validityDate,
        fileName: selectedFile.name,
        fileSizeKb: Math.max(1, Math.round(selectedFile.size / 1024)),
        _localPdfFile: selectedFile,
      });
      onClose();
    } catch (error) {
      setFileError(error.message || 'Could not save this quotation.');
    } finally {
      submitInFlightRef.current = false;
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
        <div className="flex items-start gap-2.5 rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-4 py-3 text-xs text-slate-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
          <span>
            The quote details below are saved to the database. The selected PDF is used for its filename and size only;
            its contents are not uploaded or parsed here, so enter the amounts and terms from the document.
          </span>
        </div>

        {/* Drag-and-drop PDF Area (react-dropzone + react-pdf preview) */}
        <div className="space-y-3">
          {selectedFile ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2DD4BF]/30 bg-[#06070A] px-4 py-3 text-left">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2DD4BF]/15 text-[#2DD4BF]">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{selectedFile.name}</p>
                  <p className="text-[11px] text-slate-400">
                    PDF Document • {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPdfPreview((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#0D0F14] px-2.5 py-1.5 text-[11px] font-semibold text-[#2DD4BF] hover:border-[#2DD4BF]/40"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {showPdfPreview ? 'Hide PDF' : 'Preview PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setShowPdfPreview(false);
                  }}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div
              {...getRootProps()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-6 text-center transition ${
                isDragActive
                  ? 'border-[#2DD4BF] bg-[#2DD4BF]/10'
                  : 'border-white/[0.09] bg-[#06070A] hover:border-[#2DD4BF]/50'
              }`}
            >
              <input {...getInputProps()} aria-label="Upload quotation PDF" />
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0D0F14] text-[#2DD4BF]">
                <FileUp className="h-5 w-5" />
              </div>
              <p className="mt-2.5 text-xs font-bold text-white">
                {isDragActive ? 'Drop PDF quotation here…' : 'Drag and drop quotation PDF here, or click to browse'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">PDF only • Max size 10 MB • Inline preview supported</p>
            </div>
          )}

          {selectedFile && showPdfPreview && (
            <Suspense fallback={<p className="text-xs text-slate-400">Loading PDF viewer…</p>}>
              <PdfDocumentPreview file={selectedFile} width={520} />
            </Suspense>
          )}
          {fileError && <p className="mt-1.5 text-[11px] font-medium text-rose-400">{fileError}</p>}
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
              min="0.01"
              step="0.01"
              value={form.unitPrice}
              onChange={(e) => updateField('unitPrice', e.target.value)}
            />
          </FormField>
          <FormField label={'Tax (' + currency + ')'} required error={errors.tax} hint="Enter 0 if the quote has no tax">
            <TextInput
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.tax}
              onChange={(e) => updateField('tax', e.target.value)}
            />
          </FormField>
          <FormField label={'Delivery (' + currency + ')'} required error={errors.deliveryCharges} hint="Enter 0 if delivery is free">
            <TextInput
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.deliveryCharges}
              onChange={(e) => updateField('deliveryCharges', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Delivery Lead Time (Days)" required error={errors.deliveryDays}>
            <TextInput
              type="number"
              min="0"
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
          <div>
            <FormField
              label={'Stated Total (' + currency + ')'}
              required
              error={errors.totalAmount}
            >
              <TextInput
                type="number"
                min="0.01"
                step="0.01"
                disabled={form.autoCalculateTotal}
                value={form.totalAmount}
                onChange={(e) => updateField('totalAmount', e.target.value)}
              />
            </FormField>
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
              <input
                type="checkbox"
                checked={form.autoCalculateTotal}
                onChange={(e) =>
                  setForm((prev) => recomputeTotal({ ...prev, autoCalculateTotal: e.target.checked }))
                }
              />
              Auto-calculate from line items
            </label>
          </div>
        </div>

        {Object.keys(errors).length > 0 && (
          <ErrorBanner title="Check required fields" message="Please fix the highlighted fields before uploading." />
        )}

        <div className="flex justify-end gap-2.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2DD4BF] px-5 py-2.5 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-60"
          >
            {saving ? 'Saving quotation...' : 'Save Quotation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
