import { useEffect, useState } from 'react';
import { Building2, Calendar, Edit3, MapPin, Package, Trash2 } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function InventoryDetailModal({ item, isOpen, onClose, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen) setConfirmDelete(false);
  }, [isOpen, item?.id]);

  if (!item) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${item.productName}`}
      subtitle={`${item.id} • SKU: ${item.sku} • ${item.category}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Top Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE3DF] bg-[#F7FAF8] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#175240] shadow-2xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-xs font-bold text-[#175240]">{item.sku}</p>
              <p className="text-xs text-slate-500">Unit: {item.unitOfMeasurement}</p>
            </div>
          </div>
          <Badge variant={getStatusVariant(item.stockStatus)} dot>
            {item.stockStatus}
          </Badge>
        </div>

        {/* Description */}
        <div className="rounded-2xl border border-[#E7ECE9] bg-white p-4 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Product Description</p>
          <p className="mt-1.5 leading-relaxed text-slate-700">{item.description}</p>
        </div>

        {/* Stock & Financial Metrics */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E8EFEA] bg-[#F7FAF8] p-4 text-xs sm:grid-cols-3">
          <div>
            <span className="block text-slate-400">Available Stock</span>
            <span className="mt-0.5 font-display text-base font-extrabold text-[#16231E] tabular-nums">
              {item.availableQuantity} {item.unitOfMeasurement}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Reserved Stock</span>
            <span className="mt-0.5 font-display text-base font-extrabold text-amber-700 tabular-nums">
              {item.reservedQuantity}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Available to Fulfil</span>
            <span className="mt-0.5 font-display text-base font-extrabold text-[#134234] tabular-nums">
              {item.fulfillableQuantity}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Minimum Stock Level</span>
            <span className="mt-0.5 font-bold text-[#16231E] tabular-nums">{item.minimumStockLevel}</span>
          </div>
          <div>
            <span className="block text-slate-400">Unit Price</span>
            <span className="mt-0.5 font-bold text-[#16231E] tabular-nums">{formatCurrency(item.unitPrice)}</span>
          </div>
          <div>
            <span className="block text-slate-400">Total Stock Value</span>
            <span className="mt-0.5 font-display text-base font-extrabold text-[#175240] tabular-nums">
              {formatCurrency(item.totalValue)}
            </span>
          </div>
        </div>

        {/* Location, Supplier, Date */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E7ECE9] bg-white p-4 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2 text-slate-700">
            <MapPin className="h-4 w-4 shrink-0 text-[#1B5E4A]" />
            <div>
              <span className="block text-[10px] text-slate-400">Storage Location</span>
              <span className="font-semibold text-[#16231E]">{item.storageLocation}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <Building2 className="h-4 w-4 shrink-0 text-[#217A5E]" />
            <div>
              <span className="block text-[10px] text-slate-400">Supplier</span>
              <span className="font-semibold text-[#16231E]">{item.supplierName || 'Not Assigned'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <span className="block text-[10px] text-slate-400">Last Updated</span>
              <span className="font-mono font-semibold text-[#16231E]">{item.lastUpdated}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EFEA] pt-4">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Item
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-rose-800">Delete this item?</span>
              <button
                type="button"
                onClick={() => {
                  onDelete(item);
                  onClose();
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DCE3DF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8F6]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#175240] px-4 py-2 text-xs font-semibold text-white hover:brightness-105"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Item
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
