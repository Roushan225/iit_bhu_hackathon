import { AlertTriangle, Boxes, IndianRupee, Lock, PackageCheck, XCircle } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { formatINR } from '../../utils/formatters';

export default function InventoryAnalyticsSection({ inventory }) {
  const {
    totalSkus,
    totalInventoryValueInr,
    totalAvailable,
    totalReserved,
    lowStockCount,
    outOfStockCount,
    healthyStockCount,
    byCategory = [],
  } = inventory;

  const maxCatVal = Math.max(...byCategory.map((c) => c.valueInr), 1);
  const maxCatUnits = Math.max(...byCategory.map((c) => c.availableUnits + c.reservedUnits), 1);

  return (
    <Card>
      <CardHeader
        title="Inventory Analytics (Reused Demo Stock Data)"
        subtitle="Stock availability, reservations, reorder risk, and INR category valuation across warehouse SKUs"
        action={<Badge variant="navy">{totalSkus} Tracked SKUs</Badge>}
      />

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[#DCE8F8] bg-[#F8FAF9] p-3.5">
            <span className="text-[11px] font-semibold text-slate-500">Total Inventory Value</span>
            <p className="mt-1 flex items-center gap-1 font-display text-lg font-extrabold text-[#16231E] tabular-nums">
              <IndianRupee className="h-4 w-4 text-[#175240]" />
              {formatINR(totalInventoryValueInr, true)}
            </p>
          </div>
          <div className="rounded-xl border border-[#C5E2D4] bg-[#EAF3EF]/60 p-3.5">
            <span className="text-[11px] font-semibold text-[#134234]">Available Stock</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#134234] tabular-nums">
              <Boxes className="h-4 w-4" />
              {totalAvailable} units
            </p>
          </div>
          <div className="rounded-xl border border-[#CEE2D8] bg-[#EAF3EF]/60 p-3.5">
            <span className="text-[11px] font-semibold text-[#175240]">Reserved Stock</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#175240] tabular-nums">
              <Lock className="h-4 w-4" />
              {totalReserved} units
            </p>
          </div>
          <div className="rounded-xl border border-[#FDE2B8] bg-[#FFFDF8] p-3.5">
            <span className="text-[11px] font-semibold text-[#B45309]">Low Stock Items</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#B45309] tabular-nums">
              <AlertTriangle className="h-4 w-4" />
              {lowStockCount} SKUs
            </p>
          </div>
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF8F9] p-3.5">
            <span className="text-[11px] font-semibold text-[#BE123C]">Out-of-Stock Items</span>
            <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-extrabold text-[#BE123C] tabular-nums">
              <XCircle className="h-4 w-4" />
              {outOfStockCount} SKUs
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Stock Levels by Category */}
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-4 space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-bold text-[#16231E]">Stock Levels by Category (Units)</h4>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-[#217A5E]" /> Available
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-[#1B5E4A]" /> Reserved
                </span>
              </div>
            </div>

            {byCategory.map((cat) => {
              const availW = Math.round((cat.availableUnits / maxCatUnits) * 100);
              const resW = Math.round((cat.reservedUnits / maxCatUnits) * 100);
              return (
                <div key={cat.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#16231E]">{cat.category}</span>
                    <span className="text-slate-600 tabular-nums">
                      {cat.availableUnits} avail • {cat.reservedUnits} reserved
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                    <div className="h-full bg-[#217A5E]" style={{ width: `${availW}%` }} />
                    <div className="h-full bg-[#1B5E4A]" style={{ width: `${resW}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inventory Valuation by Category + Stock Health */}
          <div className="rounded-xl border border-[#E5EAE7] bg-[#F7FAF8] p-4 space-y-3.5">
            <div className="flex items-center justify-between text-xs">
              <h4 className="font-bold text-[#16231E]">Inventory Distribution &amp; Value by Category (₹)</h4>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#134234]">
                <PackageCheck className="h-3.5 w-3.5" />
                {healthyStockCount} Healthy SKUs
              </span>
            </div>

            {byCategory.map((cat) => (
              <div key={cat.category} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#16231E]">
                    {cat.category} ({cat.skuCount} SKUs)
                  </span>
                  <span className="font-bold text-[#175240] tabular-nums">{formatINR(cat.valueInr)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#175240] to-[#2E8B6E]"
                    style={{ width: `${Math.round((cat.valueInr / maxCatVal) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
