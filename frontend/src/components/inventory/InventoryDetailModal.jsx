import { useEffect, useState } from 'react';
import { Building2, Calendar, Edit3, MapPin, Package, Trash2 } from 'lucide-react';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import { ErrorBanner } from '../common/StateFeedback';
import { formatCurrency, formatShortDate, getStatusVariant } from '../../utils/formatters';

export default function InventoryDetailModal({ item, isOpen, onClose, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setConfirmDelete(false);
      setDeleting(false);
      setDeleteError('');
    }
  }, [isOpen, item?.id, item?.sku]);

  if (!item) return null;

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete(item);
      onClose();
    } catch (err) {
      setDeleteError(err?.message || 'Could not delete inventory item.');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${item.productName}`}
      subtitle={`${item.id || item.sku} • SKU: ${item.sku} • ${item.category}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {deleteError && <ErrorBanner title="Delete failed" message={deleteError} />}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-xs font-bold text-[#2DD4BF]">{item.sku}</p>
              <p className="text-xs text-slate-400">Unit: {item.unitOfMeasurement}</p>
            </div>
          </div>
          <Badge variant={getStatusVariant(item.stockStatus)} dot>
            {item.stockStatus}
          </Badge>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Product Description</p>
          <p className="mt-1.5 leading-relaxed text-slate-300">{item.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs sm:grid-cols-3">
          <div>
            <span className="block text-slate-500">Available Stock</span>
            <span className="font-display mt-0.5 text-base font-extrabold text-white tabular-nums">
              {item.availableQuantity} {item.unitOfMeasurement}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Reserved Stock</span>
            <span className="font-display mt-0.5 text-base font-extrabold text-amber-400 tabular-nums">
              {item.reservedQuantity}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Available to Fulfil</span>
            <span className="font-display mt-0.5 text-base font-extrabold text-[#2DD4BF] tabular-nums">
              {item.fulfillableQuantity}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Minimum Stock Level</span>
            <span className="mt-0.5 font-bold text-white tabular-nums">{item.minimumStockLevel}</span>
          </div>
          <div>
            <span className="block text-slate-500">Unit Price</span>
            <span className="mt-0.5 font-bold text-white tabular-nums">{formatCurrency(item.unitPrice)}</span>
          </div>
          <div>
            <span className="block text-slate-500">Total Stock Value</span>
            <span className="font-display mt-0.5 text-base font-extrabold text-[#A78BFA] tabular-nums">
              {formatCurrency(item.totalValue)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#06070A] p-4 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2 text-slate-300">
            <MapPin className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
            <div>
              <span className="block text-[10px] text-slate-500">Storage Location</span>
              <span className="font-semibold text-white">{item.storageLocation}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Building2 className="h-4 w-4 shrink-0 text-[#A78BFA]" />
            <div>
              <span className="block text-[10px] text-slate-500">Supplier</span>
              <span className="font-semibold text-white">{item.supplierName || 'Not Assigned'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="h-4 w-4 shrink-0 text-slate-500" />
            <div>
              <span className="block text-[10px] text-slate-500">Last Updated</span>
              <span className="font-mono font-semibold text-white">
                {formatShortDate(item.lastUpdated) || 'Not recorded'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Item
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5">
              <span className="text-xs font-semibold text-rose-300">Delete this item?</span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg bg-[#06070A] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={deleting}
              onClick={onClose}
              className="rounded-xl border border-white/[0.09] bg-[#06070A] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-50"
            >
              Close
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4] disabled:opacity-50"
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
