import { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../common/FormControls';
import { ErrorBanner } from '../common/StateFeedback';

const CATEGORIES = [
  'IT Infrastructure',
  'Cloud & Networking',
  'R&D Equipment',
  'Workplace & Facilities',
  'Cybersecurity & Access',
  'Software & SaaS',
  'Other',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-().]{7,20}$/;
const WEBSITE_REGEX = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/;
const GST_REGEX = /^[A-Z0-9]{8,20}$/;

function buildFormState(vendor) {
  if (!vendor) {
    return {
      companyName: '',
      contactPerson: '',
      email: '',
      phone: '',
      address: '',
      category: 'IT Infrastructure',
      website: '',
      gstNumber: '',
      paymentTerms: 'Net 30',
      deliveryTime: '5-7 business days',
      status: 'Active',
      notes: '',
    };
  }
  return {
    companyName: vendor.companyName || '',
    contactPerson: vendor.contactPerson || '',
    email: vendor.email || '',
    phone: vendor.phone || '',
    address: vendor.address || '',
    category: vendor.category || 'IT Infrastructure',
    website: vendor.website || '',
    gstNumber: vendor.gstNumber || '',
    paymentTerms: vendor.paymentTerms || 'Net 30',
    deliveryTime: vendor.deliveryTime || '',
    status: vendor.status || 'Active',
    notes: vendor.notes || '',
  };
}

export default function VendorFormModal({ isOpen, onClose, initialVendor = null, onSubmit }) {
  const isEditing = Boolean(initialVendor);
  const [form, setForm] = useState(() => buildFormState(initialVendor));
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildFormState(initialVendor));
      setErrors({});
      setApiError('');
      setSubmitting(false);
      submitInFlightRef.current = false;
    }
  }, [isOpen, initialVendor]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (apiError) setApiError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.companyName.trim() || form.companyName.trim().length < 2) {
      nextErrors.companyName = 'Company name must be at least 2 characters.';
    }
    if (!form.contactPerson.trim() || form.contactPerson.trim().length < 2) {
      nextErrors.contactPerson = 'Primary contact person is required.';
    }
    if (!form.email.trim() || !EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid business email address.';
    }
    if (
      !form.phone.trim() ||
      !PHONE_REGEX.test(form.phone.trim()) ||
      form.phone.replace(/\D/g, '').length < 7
    ) {
      nextErrors.phone = 'Enter a valid phone number (at least 7 digits).';
    }
    if (!form.address.trim() || form.address.trim().length < 5) {
      nextErrors.address = 'Company address must be at least 5 characters.';
    }
    if (!form.paymentTerms.trim()) {
      nextErrors.paymentTerms = 'Payment terms are required.';
    }
    if (!form.deliveryTime.trim()) {
      nextErrors.deliveryTime = 'Typical delivery time is required.';
    }
    if (form.website.trim() && !WEBSITE_REGEX.test(form.website.trim())) {
      nextErrors.website = 'Enter a valid website URL (e.g., https://vendor.com).';
    }
    if (form.gstNumber.trim() && !GST_REGEX.test(form.gstNumber.trim().toUpperCase())) {
      nextErrors.gstNumber = 'GST number must be 8-20 alphanumeric characters.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current) return;
    setApiError('');
    if (!validate()) return;

    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit({
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        category: form.category,
        website: form.website.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        paymentTerms: form.paymentTerms.trim(),
        deliveryTime: form.deliveryTime.trim(),
        status: form.status,
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setApiError(err.message || 'Unable to save vendor.');
      if (Array.isArray(err.fieldErrors) && err.fieldErrors.length > 0) {
        const mapped = {};
        err.fieldErrors.forEach((fe) => {
          if (fe.field) mapped[fe.field] = fe.message;
        });
        setErrors((prev) => ({ ...prev, ...mapped }));
      }
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Vendor — ${initialVendor.vendorId}` : 'Register New Vendor'}
      subtitle={
        isEditing
          ? 'Update supplier contact, commercial terms, and compliance details'
          : 'Register a supplier in Supabase. Reliability scores should be based on verified order history.'
      }
      maxWidth="max-w-2xl"
    >
      <form id="vendor-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && <ErrorBanner title="Could not save vendor" message={apiError} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Company Name" required error={errors.companyName}>
            <TextInput
              placeholder="Enter company name"
              value={form.companyName}
              onChange={(e) => updateField('companyName', e.target.value)}
            />
          </FormField>

          <FormField label="Primary Contact Person" required error={errors.contactPerson}>
            <TextInput
              placeholder="e.g., Rohan Kulkarni"
              value={form.contactPerson}
              onChange={(e) => updateField('contactPerson', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Business Email" required error={errors.email}>
            <TextInput
              type="email"
              placeholder="sales@supplier.com"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </FormField>

          <FormField label="Phone Number" required error={errors.phone}>
            <TextInput
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Company Address" required error={errors.address}>
          <TextInput
            placeholder="Street, City, State, Postal Code"
            value={form.address}
            onChange={(e) => updateField('address', e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Category" required>
            <SelectInput value={form.category} onChange={(e) => updateField('category', e.target.value)}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Payment Terms" required error={errors.paymentTerms}>
            <TextInput
              placeholder="e.g., Net 30"
              value={form.paymentTerms}
              onChange={(e) => updateField('paymentTerms', e.target.value)}
            />
          </FormField>

          <FormField label="Typical Delivery Time" required error={errors.deliveryTime}>
            <TextInput
              placeholder="e.g., 4-6 business days"
              value={form.deliveryTime}
              onChange={(e) => updateField('deliveryTime', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Website (Optional)" error={errors.website}>
            <TextInput
              placeholder="https://vendor.com"
              value={form.website}
              onChange={(e) => updateField('website', e.target.value)}
            />
          </FormField>

          <FormField label="GST Number (Optional)" error={errors.gstNumber}>
            <TextInput
              placeholder="e.g., 27AABCU9603R1ZM"
              value={form.gstNumber}
              onChange={(e) => updateField('gstNumber', e.target.value)}
            />
          </FormField>

          <FormField label="Vendor Status" required>
            <SelectInput value={form.status} onChange={(e) => updateField('status', e.target.value)}>
              <option value="Active">Active</option>
              <option value="Under Review">Under Review</option>
              <option value="Inactive">Inactive</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField label="Additional Notes (Optional)">
          <TextAreaInput
            rows={2}
            placeholder="Certifications, warehouse regions, account manager notes..."
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
          />
        </FormField>

        <div className="flex justify-end gap-2.5 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#2DD4BF] px-5 py-2 text-xs font-bold text-[#06070A] transition hover:bg-[#5EEAD4] disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Register Vendor'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
