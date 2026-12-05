import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Info, Play, Square } from 'lucide-react';
import Modal from '../common/Modal';
import { FormField, SelectInput } from '../common/FormControls';
import { formatCurrency } from '../../utils/formatters';

export default function StartWorkflowModal({ isOpen, onClose, requests, onStart }) {
  const [selectedRequestId, setSelectedRequestId] = useState(requests[0]?.id || '');
  const [selectedQuoteIds, setSelectedQuoteIds] = useState([]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || requests[0],
    [requests, selectedRequestId]
  );

  useEffect(() => {
    if (isOpen && selectedRequest) {
      setSelectedQuoteIds((selectedRequest.quotations || []).map((q) => q.id));
    }
  }, [isOpen, selectedRequest]);

  const toggleQuote = (qId) => {
    setSelectedQuoteIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const handleLaunch = (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    onStart({
      request: selectedRequest,
      selectedQuotesCount: selectedQuoteIds.length,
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
      title="Start Simulated Multi-Agent Workflow"
      subtitle="Select a purchase request and review inputs before launching the demonstration flow"
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleLaunch} className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF]/70 px-4 py-3 text-xs text-[#13294B]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <span>
            <strong>Demonstration Simulation:</strong> Launching this workflow animates the 8-stage agent sequence using
            local React state. No real AI API calls or backend database writes are executed.
          </span>
        </div>

        <FormField label="Select Purchase Request" required>
          <SelectInput
            value={selectedRequestId}
            onChange={(e) => setSelectedRequestId(e.target.value)}
          >
            {requests.map((req) => (
              <option key={req.id} value={req.id}>
                {req.id} — {req.title} ({req.quantity} units) {req.isLive ? '[Live DB]' : '[Demo]'}
              </option>
            ))}
          </SelectInput>
        </FormField>

        {selectedRequest && (
          <>
            {/* Request & Inventory Snapshot */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5EFFA] bg-[#F8FBFF] p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="block text-slate-400">Item</span>
                <span className="mt-0.5 font-bold text-[#13294B]">{selectedRequest.itemName}</span>
              </div>
              <div>
                <span className="block text-slate-400">Requested Qty</span>
                <span className="mt-0.5 font-bold text-[#13294B] tabular-nums">
                  {selectedRequest.quantity} units
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Estimated Budget</span>
                <span className="mt-0.5 font-bold text-[#2563EB] tabular-nums">
                  {formatCurrency(selectedRequest.estimatedBudget)}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Warehouse Fulfillable</span>
                <span className="mt-0.5 font-bold text-[#0F766E] tabular-nums">
                  {fulfillable} units ({selectedRequest.inventoryAvailable} on hand)
                </span>
              </div>
            </div>

            {/* Available Quotations */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#13294B]">
                Available Supplier Quotations ({selectedRequest.quotations?.length || 0})
              </p>
              {!selectedRequest.quotations || selectedRequest.quotations.length === 0 ? (
                <div className="rounded-2xl border border-[#E8F0FA] bg-[#FAFBFD] p-3.5 text-xs text-slate-500">
                  No pre-loaded quotations attached to this request. Simulation will demonstrate sourcing discovery.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedRequest.quotations.map((q) => {
                    const checked = selectedQuoteIds.includes(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => toggleQuote(q.id)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                          checked
                            ? 'border-[#3B82F6] bg-[#EBF4FF]/60 text-[#13294B]'
                            : 'border-[#DCE7F5] bg-white text-slate-500 hover:bg-[#F5F9FF]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 font-semibold">
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-[#2563EB]" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400" />
                          )}
                          {q.vendorName} <span className="font-mono text-[11px] text-slate-400">({q.id})</span>
                        </span>
                        <span className="font-bold text-[#13294B] tabular-nums">{formatCurrency(q.amount)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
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
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#14B8A6] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(59,130,246,0.25)] transition hover:brightness-105"
          >
            <Play className="h-3.5 w-3.5" />
            Start Simulated Workflow
          </button>
        </div>
      </form>
    </Modal>
  );
}
