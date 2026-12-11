import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Info, PackageCheck, ShoppingCart } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { FormField, SelectInput } from '../common/FormControls';
import { EmptyState } from '../common/StateFeedback';
import { previewInventory } from '../../services/inventoryService';
import { getStatusVariant } from '../../utils/formatters';

export default function InventoryCheckPanel({ requests, items, initialRequestId = '' }) {
  const [selectedRequestId, setSelectedRequestId] = useState(initialRequestId || requests[0]?.id || '');
  const [selectedItemId, setSelectedItemId] = useState('AUTO');

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || requests[0] || null,
    [requests, selectedRequestId]
  );

  const autoMatchedItem = useMemo(() => {
    if (!selectedRequest) return null;
    const targetName = (selectedRequest.itemName || '').toLowerCase();
    return items.find((it) => it.productName.toLowerCase() === targetName) || null;
  }, [selectedRequest, items]);

  const effectiveItem = useMemo(() => {
    if (selectedItemId === 'AUTO') return autoMatchedItem;
    return items.find((it) => (it.id || it.sku) === selectedItemId) || null;
  }, [selectedItemId, autoMatchedItem, items]);

  const result = selectedRequest ? previewInventory(selectedRequest, effectiveItem) : null;

  const fulfillPct =
    result && result.requestedQuantity > 0
      ? Math.min(100, Math.round((result.availableToFulfil / result.requestedQuantity) * 100))
      : 0;

  if (requests.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={ClipboardCheck}
          title="No purchase requests available"
          description="Create a purchase request first to preview internal warehouse stock coverage."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-4 py-3 text-xs text-slate-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
        <span>
          <strong className="text-white">Inventory availability preview:</strong> Compares the selected saved request with current saved stock.
          The workflow checks stock again when you evaluate the request.
        </span>
      </div>

      {/* Selector Card */}
      <Card>
        <CardHeader
          title="Purchase Request Inventory Check"
          subtitle="Select a purchase request to verify whether warehouse stock can fulfill it before sourcing vendors"
        />
        <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
          <FormField label="Select Purchase Request">
            <SelectInput
              value={selectedRequest?.id || ''}
              onChange={(e) => {
                setSelectedRequestId(e.target.value);
                setSelectedItemId('AUTO');
              }}
            >
              {requests.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.id} — {req.itemName} ({req.quantity} units)
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Inventory SKU Match">
            <SelectInput value={selectedItemId} onChange={(e) => setSelectedItemId(e.target.value)}>
              <option value="AUTO">
                Auto-match ({autoMatchedItem ? `${autoMatchedItem.sku} — ${autoMatchedItem.productName}` : 'No direct SKU match'})
              </option>
              {items.map((it) => (
                <option key={it.id || it.sku} value={it.id || it.sku}>
                  {it.sku} — {it.productName} ({it.fulfillableQuantity} fulfillable)
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>
      </Card>

      {/* Result Panel */}
      {result && (
        <div className="space-y-5 rounded-2xl border border-[#2DD4BF]/25 bg-[#0D0F14] p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#2DD4BF]">{result.requestId}</span>
                  {result.sku && (
                    <span className="rounded-full border border-white/10 bg-[#06070A] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                      {result.sku}
                    </span>
                  )}
                </div>
                <h3 className="font-display mt-0.5 text-base font-bold text-white">{result.itemName}</h3>
              </div>
            </div>

            <Badge variant={getStatusVariant(result.availabilityStatus)} dot>
              {result.availabilityStatus}
            </Badge>
          </div>

          {/* 5 Quantitative Breakdown Tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
              <span className="block text-[11px] font-semibold text-slate-500">Requested Qty</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-white tabular-nums">
                {result.requestedQuantity}
              </span>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
              <span className="block text-[11px] font-semibold text-slate-500">Available Stock</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-white tabular-nums">
                {result.availableQuantity}
              </span>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
              <span className="block text-[11px] font-semibold text-slate-500">Reserved Stock</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-amber-400 tabular-nums">
                {result.reservedQuantity}
              </span>
            </div>

            <div className="rounded-xl border border-[#2DD4BF]/25 bg-[#06070A] p-4">
              <span className="block text-[11px] font-semibold text-[#2DD4BF]">Available to Fulfil</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#2DD4BF] tabular-nums">
                {result.availableToFulfil}
              </span>
            </div>

            <div className="rounded-xl border border-[#A78BFA]/25 bg-[#06070A] p-4">
              <span className="block text-[11px] font-semibold text-[#A78BFA]">Additional Required</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#A78BFA] tabular-nums">
                {result.additionalRequired}
              </span>
            </div>
          </div>

          {/* Coverage Bar & Summary */}
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#06070A] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Internal Stock Coverage</span>
              <span className="font-bold text-[#2DD4BF] tabular-nums">{fulfillPct}% covered internally</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#A78BFA] transition-all duration-500"
                style={{ width: `${fulfillPct}%` }}
              />
            </div>
            <div className="flex items-start gap-2.5 pt-1 text-xs text-slate-300">
              {result.additionalRequired === 0 ? (
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
              ) : result.availableToFulfil > 0 ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
              ) : (
                <ShoppingCart className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <p className="leading-relaxed">{result.summary}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
