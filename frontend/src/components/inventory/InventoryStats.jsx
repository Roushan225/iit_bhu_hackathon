import { AlertTriangle, Boxes, DollarSign, Package, PackageX } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader, StatCard } from '../common/Card';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function InventoryStats({ stats, items, onSelectItem, onOpenAlerts }) {
  const recentItems = [...items]
    .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated))
    .slice(0, 4);

  const alertItems = items
    .filter((i) => i.stockStatus !== 'In Stock' || i.approachingMin)
    .slice(0, 4);

  const total = Math.max(stats.totalItems, 1);
  const inStockPct = Math.round((stats.inStockCount / total) * 100);
  const lowStockPct = Math.round((stats.lowStockCount / total) * 100);
  const outStockPct = Math.max(0, 100 - inStockPct - lowStockPct);

  return (
    <div className="space-y-6">
      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Inventory Items"
          value={stats.totalItems}
          subtitle="Active tracked SKUs"
          icon={Package}
          accent="sky"
        />
        <StatCard
          title="Available Stock Units"
          value={stats.totalAvailableUnits}
          subtitle="Total on-hand units"
          icon={Boxes}
          accent="navy"
        />
        <StatCard
          title="Low-Stock Items"
          value={stats.lowStockCount}
          change={stats.lowStockCount > 0 ? 'Reorder soon' : 'Healthy'}
          trend={stats.lowStockCount > 0 ? 'down' : 'up'}
          subtitle="Below minimum level"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Out-of-Stock Items"
          value={stats.outOfStockCount}
          change={stats.outOfStockCount > 0 ? 'Critical' : 'None'}
          trend={stats.outOfStockCount > 0 ? 'down' : 'up'}
          subtitle="0 unreserved units"
          icon={PackageX}
          accent="amber"
        />
        <StatCard
          title="Total Stock Value"
          value={formatCurrency(stats.totalValue, true)}
          subtitle={formatCurrency(stats.totalValue)}
          icon={DollarSign}
          accent="teal"
        />
      </div>

      {/* Category Distribution + Stock Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Category Distribution"
            subtitle="Stock valuation calculated from saved inventory records"
          />
          <div className="space-y-3.5 p-6">
            {stats.categoryDistribution.map((cat) => (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="truncate font-semibold text-[#16231E]">{cat.category}</span>
                    <span className="text-[11px] text-slate-400">({cat.count} SKUs)</span>
                  </div>
                  <span className="font-bold text-[#16231E] tabular-nums">
                    {formatCurrency(cat.value)} <span className="text-slate-400 font-medium">({cat.percentage}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Stock Status Breakdown"
            subtitle="Real-time classification based on unreserved fulfillable stock"
          />
          <div className="space-y-5 p-6">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#E7ECE9]">
              {stats.inStockCount > 0 && (
                <div
                  className="bg-gradient-to-r from-[#175240] to-[#217A5E] transition-all duration-500"
                  style={{ width: `${inStockPct}%` }}
                  title={`In Stock: ${stats.inStockCount}`}
                />
              )}
              {stats.lowStockCount > 0 && (
                <div
                  className="bg-amber-400 transition-all duration-500"
                  style={{ width: `${lowStockPct}%` }}
                  title={`Low Stock: ${stats.lowStockCount}`}
                />
              )}
              {stats.outOfStockCount > 0 && (
                <div
                  className="bg-rose-400 transition-all duration-500"
                  style={{ width: `${outStockPct}%` }}
                  title={`Out of Stock: ${stats.outOfStockCount}`}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#C5E2D4] bg-[#EAF3EF]/60 p-4">
                <p className="text-xs font-semibold text-[#134234]">In Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-[#16231E] tabular-nums">
                  {stats.inStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{inStockPct}% of SKUs</p>
              </div>
              <div className="rounded-2xl border border-[#FDE2B8] bg-[#FFF7E8]/70 p-4">
                <p className="text-xs font-semibold text-amber-700">Low Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-[#16231E] tabular-nums">
                  {stats.lowStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{lowStockPct}% of SKUs</p>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
                <p className="text-xs font-semibold text-rose-700">Out of Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-[#16231E] tabular-nums">
                  {stats.outOfStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{outStockPct}% of SKUs</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Recently Updated + Low Stock Alerts Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recently Updated Inventory" subtitle="Latest stock additions and adjustments" />
          <div className="divide-y divide-[#EEF2EF] px-6 py-2">
            {recentItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:bg-[#F8FAF9]"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#16231E]">{item.productName}</p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {item.sku} • {item.storageLocation}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <Badge variant={getStatusVariant(item.stockStatus)} dot>
                    {item.stockStatus}
                  </Badge>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">{item.lastUpdated}</p>
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Low-Stock Alerts Panel"
            subtitle="Alerts calculated from current saved inventory levels"
            action={
              <button
                type="button"
                onClick={onOpenAlerts}
                className="text-xs font-semibold text-[#175240] hover:underline"
              >
                View All Alerts
              </button>
            }
          />
          <div className="divide-y divide-[#EEF2EF] px-6 py-2">
            {alertItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">All inventory items are above minimum thresholds.</p>
            ) : (
              alertItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:bg-[#F8FAF9]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#16231E]">{item.productName}</p>
                    <p className="text-[11px] text-slate-500">
                      Fulfillable: <strong>{item.fulfillableQuantity}</strong> / Min: {item.minimumStockLevel}
                    </p>
                  </div>
                  <Badge variant={item.stockStatus === 'Out of Stock' ? 'rose' : 'amber'} dot>
                    {item.stockStatus === 'In Stock' ? 'Approaching Min' : item.stockStatus}
                  </Badge>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
