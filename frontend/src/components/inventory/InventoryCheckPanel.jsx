import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Info, PackageCheck, ShoppingCart } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { FormField, SelectInput } from '../common/FormControls';
import { previewInventory } from '../../services/inventoryService';
import { getStatusVariant } from '../../utils/formatters';

export default function InventoryCheckPanel({ requests, items }) {
  const [selectedRequestId, setSelectedRequestId] = useState(requests[0]?.id || '');
  const [selectedItemId, setSelectedItemId] = useState('AUTO');

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || requests[0],
    [requests, selectedRequestId]
  );

  const autoMatchedItem = useMemo(() => {
    if (!selectedRequest) return null;
    const targetName = (selectedRequest.itemName || '').toLowerCase();
    return (
      items.find(
        (it) =>
          it.productName.toLowerCase() === targetName
      ) || null
    );
  }, [selectedRequest, items]);

  const effectiveItem = useMemo(() => {
    if (selectedItemId === 'AUTO') return autoMatchedItem;
    return items.find((it) => it.id === selectedItemId) || null;
  }, [selectedItemId, autoMatchedItem, items]);

  const result = selectedRequest ? previewInventory(selectedRequest, effectiveItem) : null;

  const fulfillPct =
    result && result.requestedQuantity > 0
      ? Math.min(100, Math.round((result.availableToFulfil / result.requestedQuantity) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#DDD6FE] bg-[#F3F0FF]/70 px-4 py-3 text-xs text-[#1E1B4B]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
        <span>
          <strong>Inventory availability preview:</strong> Compares the selected saved request with current saved stock.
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
              value={selectedRequestId}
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
                <option key={it.id} value={it.id}>
                  {it.sku} — {it.productName} ({it.fulfillableQuantity} fulfillable)
                </option>
              ))}
            </SelectInput>
          </FormField>


        </div>
      </Card>

      {/* Result Panel */}
      {result && (
        <div className="rounded-[20px] border border-[#DDD6FE] bg-gradient-to-br from-[#F3F0FF] via-[#F9F8FC] to-[#E6F8F5] p-6 shadow-[0_8px_30px_rgba(91,33,182,0.06)] space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#5B21B6] shadow-2xs">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#5B21B6]">{result.requestId}</span>
                  {result.sku && (
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1E1B4B]">
                      {result.sku}
                    </span>
                  )}
                </div>
                <h3 className="font-display mt-0.5 text-base font-bold text-[#1E1B4B]">{result.itemName}</h3>
              </div>
            </div>

            <Badge variant={getStatusVariant(result.availabilityStatus)} dot>
              {result.availabilityStatus}
            </Badge>
          </div>

          {/* 5 Quantitative Breakdown Tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-400">Requested Qty</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#1E1B4B] tabular-nums">
                {result.requestedQuantity}
              </span>
            </div>

            <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-400">Available Stock</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#1E1B4B] tabular-nums">
                {result.availableQuantity}
              </span>
            </div>

            <div className="rounded-2xl border border-white bg-white/90 p-4 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-400">Reserved Stock</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-amber-600 tabular-nums">
                {result.reservedQuantity}
              </span>
            </div>

            <div className="rounded-2xl border border-[#BDECE4] bg-white p-4 shadow-2xs">
              <span className="block text-[11px] font-semibold text-[#0F766E]">Available to Fulfil</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#0D9488] tabular-nums">
                {result.availableToFulfil}
              </span>
            </div>

            <div className="rounded-2xl border border-[#DDD6FE] bg-white p-4 shadow-2xs">
              <span className="block text-[11px] font-semibold text-[#5B21B6]">Additional Required</span>
              <span className="font-display mt-1 block text-2xl font-extrabold text-[#5B21B6] tabular-nums">
                {result.additionalRequired}
              </span>
            </div>
          </div>

          {/* Coverage Bar & Summary */}
          <div className="rounded-2xl border border-white bg-white/85 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1E1B4B]">Internal Stock Coverage</span>
              <span className="font-bold text-[#0F766E] tabular-nums">{fulfillPct}% covered internally</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E3ECF7]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#14B8A6] transition-all duration-500"
                style={{ width: `${fulfillPct}%` }}
              />
            </div>
            <div className="flex items-start gap-2.5 pt-1 text-xs text-slate-600">
              {result.additionalRequired === 0 ? (
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
              ) : result.availableToFulfil > 0 ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
              ) : (
                <ShoppingCart className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <p className="leading-relaxed">{result.summary}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
