import { useEffect, useMemo, useState } from 'react';
import { Info, Play } from 'lucide-react';
import Modal from '../common/Modal';
import { FormField, SelectInput } from '../common/FormControls';
import { formatCurrency } from '../../utils/formatters';

export default function StartWorkflowModal({ isOpen, onClose, requests, onStart }) {
  const [selectedRequestId, setSelectedRequestId] = useState(requests[0]?.id || '');

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || requests[0],
    [requests, selectedRequestId]
  );

  useEffect(() => {
    if (isOpen && !requests.some((request) => request.id === selectedRequestId) && requests[0]) {
      setSelectedRequestId(requests[0].id);
    }
  }, [isOpen, requests, selectedRequestId]);

  const handleLaunch = (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    onStart({
      request: selectedRequest,
      selectedQuotesCount: selectedRequest.quotations?.length || 0,
    });
    onClose();
  };

  const fulfillable = Math.max(
    0,
    Number(selectedRequest?.inventoryAvailable || 0) - Number(selectedRequest?.inventoryReserved || 0)
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Run Procurement Evaluation"
      subtitle="The backend loads saved inventory, quotes, and vendor data, then stores the result in Supabase."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleLaunch} className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#CEE2D8] bg-[#EAF3EF]/70 px-4 py-3 text-xs text-[#16231E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
          <span>
            <strong>Live backend workflow:</strong> Only requests saved in the app are available. All quotations saved
            against the selected request will be evaluated. For supplier recommendations, register a matching inventory
            item (even if its stock is zero); missing inventory is treated as unverified. Any recommendation pauses for human review.
          </span>
        </div>

        <FormField label="Select Purchase Request" required>
          <SelectInput
            value={selectedRequestId}
            onChange={(e) => setSelectedRequestId(e.target.value)}
          >
            {requests.length === 0 && <option value="">Create a purchase request first</option>}
            {requests.map((req) => (
              <option key={req.id} value={req.id}>
                  {req.id} — {req.title} ({req.quantity} units)
              </option>
            ))}
          </SelectInput>
        </FormField>

        {selectedRequest && (
          <>
            {/* Request & Inventory Snapshot */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5EFFA] bg-[#F8FAF9] p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="block text-slate-400">Item</span>
                <span className="mt-0.5 font-bold text-[#16231E]">{selectedRequest.itemName}</span>
              </div>
              <div>
                <span className="block text-slate-400">Requested Qty</span>
                <span className="mt-0.5 font-bold text-[#16231E] tabular-nums">
                  {selectedRequest.quantity} units
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Estimated Budget</span>
                <span className="mt-0.5 font-bold text-[#175240] tabular-nums">
                  {formatCurrency(selectedRequest.estimatedBudget)}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Warehouse Fulfillable</span>
                <span className="mt-0.5 font-bold text-[#134234] tabular-nums">
                  {fulfillable} units ({selectedRequest.inventoryAvailable} on hand)
                </span>
              </div>
            </div>

            {/* Available Quotations */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#16231E]">
                  Saved Supplier Quotations ({selectedRequest.quotations?.length || 0})
              </p>
              {!selectedRequest.quotations || selectedRequest.quotations.length === 0 ? (
                <div className="rounded-2xl border border-[#E7ECE9] bg-[#F7FAF8] p-3.5 text-xs text-slate-500">
                  Add quotations for this request first. The coordinator cannot recommend a vendor without quote data.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedRequest.quotations.map((q) => (
                    <div key={q.id} className="flex w-full items-center justify-between rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-2.5 text-xs">
                      <span className="font-semibold">{q.vendorName} <span className="font-mono text-[11px] text-slate-400">({q.id})</span></span>
                      <span className="font-bold text-[#16231E] tabular-nums">{formatCurrency(q.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2.5 border-t border-[#E8EFEA] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE3DF] px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-[#F5F8F6]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!selectedRequest}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#217A5E] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(23,82,64,0.25)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            Run Evaluation
          </button>
        </div>
      </form>
    </Modal>
  );
}
