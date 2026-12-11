import { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../common/FormControls';
import { ErrorBanner } from '../common/StateFeedback';
import { INVENTORY_CATEGORIES } from '../../data/inventoryData';

function buildFormState(item, suppliers) {
  if (!item) {
    return {
      productName: '',
      sku: '',
      category: INVENTORY_CATEGORIES[0],
      description: '',
      unitOfMeasurement: 'Units',
      availableQuantity: '',
      reservedQuantity: '0',
      minimumStockLevel: '',
      unitPrice: '',
      storageLocation: '',
      supplierName: suppliers[0] || '',
    };
  }
  return {
    productName: item.productName || '',
    sku: item.sku || '',
    category: item.category || INVENTORY_CATEGORIES[0],
    description: item.description || '',
    unitOfMeasurement: item.unitOfMeasurement || 'Units',
    availableQuantity: String(item.availableQuantity ?? 0),
    reservedQuantity: String(item.reservedQuantity ?? 0),
    minimumStockLevel: String(item.minimumStockLevel ?? 0),
    unitPrice: String(item.unitPrice ?? 0),
    storageLocation: item.storageLocation || '',
    supplierName: item.supplierName || suppliers[0] || '',
  };
}

export default function InventoryForm({ isOpen, onClose, initialItem = null, existingItems = [], suppliers = [], onSubmit }) {
  const isEditing = Boolean(initialItem);
  const [form, setForm] = useState(() => buildFormState(initialItem, suppliers));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitInFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setForm(buildFormState(initialItem, suppliers));
      setErrors({});
      setFormError('');
      setSubmitting(false);
      submitInFlightRef.current = false;
    }
  }, [isOpen, initialItem, suppliers]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (formError) setFormError('');
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedSku = form.sku.trim().toUpperCase();

    if (!form.productName.trim() || form.productName.trim().length < 2) {
      nextErrors.productName = 'Product name must be at least 2 characters.';
    }
    if (!trimmedSku || trimmedSku.length < 3) {
      nextErrors.sku = 'SKU must be at least 3 characters.';
    } else if (!isEditing) {
      const duplicate = existingItems.find(
        (it) => it.sku?.toUpperCase() === trimmedSku
      );
      if (duplicate) {
        nextErrors.sku = `SKU "${trimmedSku}" already exists on ${duplicate.id || duplicate.sku}.`;
      }
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      nextErrors.description = 'Description must be at least 5 characters.';
    }
    if (!form.unitOfMeasurement.trim()) {
      nextErrors.unitOfMeasurement = 'Unit of measurement is required.';
    }

    const avail = Number(form.availableQuantity);
    const reserved = Number(form.reservedQuantity);
    const minLevel = Number(form.minimumStockLevel);
    const price = Number(form.unitPrice);

    if (form.availableQuantity === '' || !Number.isInteger(avail) || avail < 0) {
      nextErrors.availableQuantity = 'Available quantity must be a whole number >= 0.';
    }
    if (form.reservedQuantity === '' || !Number.isInteger(reserved) || reserved < 0) {
      nextErrors.reservedQuantity = 'Reserved quantity must be a whole number >= 0.';
    } else if (Number.isInteger(avail) && reserved > avail) {
      nextErrors.reservedQuantity = 'Reserved quantity cannot exceed available quantity.';
    }
    if (form.minimumStockLevel === '' || !Number.isInteger(minLevel) || minLevel < 0) {
      nextErrors.minimumStockLevel = 'Minimum stock level must be a whole number >= 0.';
    }
    if (!form.unitPrice || !Number.isFinite(price) || price <= 0) {
      nextErrors.unitPrice = 'Unit price must be greater than 0.';
    }
    if (!form.storageLocation.trim()) {
      nextErrors.storageLocation = 'Storage location is required.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current) return;
    if (!validate()) {
      setFormError('Please review the highlighted fields below.');
      return;
    }

    submitInFlightRef.current = true;
    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit({
        productName: form.productName.trim(),
        sku: isEditing ? initialItem.sku : form.sku.trim().toUpperCase(),
        category: form.category,
        description: form.description.trim(),
        unitOfMeasurement: form.unitOfMeasurement.trim(),
        availableQuantity: Number(form.availableQuantity),
        reservedQuantity: Number(form.reservedQuantity),
        minimumStockLevel: Number(form.minimumStockLevel),
        unitPrice: Number(form.unitPrice),
        storageLocation: form.storageLocation.trim(),
        supplierName: form.supplierName,
      });
      onClose();
    } catch (error) {
      setFormError(error.message || 'Could not save inventory item.');
      if (Array.isArray(error?.fieldErrors) && error.fieldErrors.length > 0) {
        const mapped = {};
        error.fieldErrors.forEach((fe) => {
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
      title={isEditing ? `Edit Inventory Item — ${initialItem.id}` : 'Add Inventory Item'}
      subtitle="Inventory changes are saved to the connected procurement database."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <ErrorBanner title="Validation error" message={formError} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Product Name" required error={errors.productName}>
            <TextInput
              placeholder="e.g., Enterprise Developer Laptop 16&quot;"
              value={form.productName}
              onChange={(e) => updateField('productName', e.target.value)}
            />
          </FormField>

          <FormField
            label="SKU"
            required
            error={errors.sku}
            hint={isEditing ? 'SKU is locked after creation to preserve record integrity.' : undefined}
          >
            <TextInput
              placeholder="e.g., HW-LAP-1600"
              value={form.sku}
              disabled={isEditing || submitting}
              onChange={(e) => updateField('sku', e.target.value)}
              className={isEditing ? 'cursor-not-allowed opacity-65' : ''}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Category" required>
            <SelectInput value={form.category} onChange={(e) => updateField('category', e.target.value)}>
              {INVENTORY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Unit of Measurement" required error={errors.unitOfMeasurement}>
            <SelectInput
              value={form.unitOfMeasurement}
              onChange={(e) => updateField('unitOfMeasurement', e.target.value)}
            >
              <option value="Units">Units</option>
              <option value="Boxes">Boxes</option>
              <option value="Packs">Packs</option>
              <option value="Sets">Sets</option>
              <option value="Licenses">Licenses</option>
            </SelectInput>
          </FormField>

          <FormField label="Supplier / Vendor">
            <SelectInput value={form.supplierName} onChange={(e) => updateField('supplierName', e.target.value)}>
              <option value="">Select supplier (optional)</option>
              {form.supplierName && !suppliers.includes(form.supplierName) && (
                <option value={form.supplierName}>{form.supplierName}</option>
              )}
              {suppliers.map((sup) => (
                <option key={sup} value={sup}>
                  {sup}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        <FormField label="Description" required error={errors.description}>
          <TextAreaInput
            rows={2}
            placeholder="Technical specifications, model, or packaging details..."
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <FormField label="Available Qty" required error={errors.availableQuantity}>
            <TextInput
              type="number"
              min="0"
              value={form.availableQuantity}
              onChange={(e) => updateField('availableQuantity', e.target.value)}
            />
          </FormField>

          <FormField label="Reserved Qty" required error={errors.reservedQuantity}>
            <TextInput
              type="number"
              min="0"
              value={form.reservedQuantity}
              onChange={(e) => updateField('reservedQuantity', e.target.value)}
            />
          </FormField>

          <FormField label="Min Stock Level" required error={errors.minimumStockLevel}>
            <TextInput
              type="number"
              min="0"
              value={form.minimumStockLevel}
              onChange={(e) => updateField('minimumStockLevel', e.target.value)}
            />
          </FormField>

          <FormField label="Unit Price (₹)" required error={errors.unitPrice}>
            <TextInput
              type="number"
              min="0.01"
              step="0.01"
              value={form.unitPrice}
              onChange={(e) => updateField('unitPrice', e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Storage Location" required error={errors.storageLocation}>
          <TextInput
            placeholder="e.g., BLR-DC-01 / Rack A2"
            value={form.storageLocation}
            onChange={(e) => updateField('storageLocation', e.target.value)}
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
            className="rounded-xl bg-[#2DD4BF] px-5 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4] disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Inventory Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
