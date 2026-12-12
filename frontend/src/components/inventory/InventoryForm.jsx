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
  const formRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setForm(buildFormState(initialItem, suppliers));
      setErrors({});
      setFormError('');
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
    } else {
      const duplicate = existingItems.find(
        (it) => it.sku.toUpperCase() === trimmedSku && it.id !== initialItem?.id
      );
      if (duplicate) {
        nextErrors.sku = `SKU "${trimmedSku}" already exists on ${duplicate.id}.`;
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
    if (!validate()) {
      setFormError('Please review the highlighted fields below.');
      formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }

    try {
      await onSubmit({
      productName: form.productName.trim(),
      sku: form.sku.trim().toUpperCase(),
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
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Inventory Item — ${initialItem.id}` : 'Add Inventory Item'}
      subtitle="Inventory changes are saved to the connected procurement database."
      maxWidth="max-w-2xl"
      constrained
      lockScroll
      footer={(
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE3DF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8F6]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="inventory-item-form"
            className="rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-5 py-2 text-xs font-semibold text-white hover:brightness-105"
          >
            {isEditing ? 'Save Changes' : 'Add Inventory Item'}
          </button>
        </>
      )}
    >
      <form ref={formRef} id="inventory-item-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <ErrorBanner title="Validation error" message={formError} />}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <FormField label="Product Name" required error={errors.productName}>
            <TextInput
              placeholder="e.g., Enterprise Developer Laptop 16&quot;"
              value={form.productName}
              onChange={(e) => updateField('productName', e.target.value)}
            />
          </FormField>

          <FormField label="SKU" required error={errors.sku}>
            <TextInput
              placeholder="e.g., HW-LAP-1600"
              value={form.sku}
              onChange={(e) => updateField('sku', e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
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

        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-4 sm:gap-4">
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

          <FormField label="Unit Price ($)" required error={errors.unitPrice}>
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

      </form>
    </Modal>
  );
}
