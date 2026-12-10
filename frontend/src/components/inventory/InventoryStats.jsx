import { AlertTriangle, Boxes, DollarSign, Package, PackageX } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader, StatCard } from '../common/Card';
import { formatCurrency, getStatusVariant } from '../../utils/formatters';

export default function InventoryStats({ stats, items, onSelectItem, onOpenAlerts }) {
  const recentItems = [...items]
    .sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || ''))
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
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
          accent="violet"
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
          accent="rose"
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
            {stats.categoryDistribution.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No inventory categories to display yet.</p>
            ) : (
              stats.categoryDistribution.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="truncate font-semibold text-white">{cat.category}</span>
                      <span className="text-[11px] text-slate-500">({cat.count} SKUs)</span>
                    </div>
                    <span className="font-bold text-white tabular-nums">
                      {formatCurrency(cat.value)} <span className="font-medium text-slate-400">({cat.percentage}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Stock Status Breakdown"
            subtitle="Real-time classification based on unreserved fulfillable stock"
          />
          <div className="space-y-5 p-6">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
              {stats.inStockCount > 0 && (
                <div
                  className="bg-[#2DD4BF] transition-all duration-500"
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

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#2DD4BF]/25 bg-[#06070A] p-4">
                <p className="text-xs font-semibold text-[#2DD4BF]">In Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-white tabular-nums">
                  {stats.inStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{inStockPct}% of SKUs</p>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-[#06070A] p-4">
                <p className="text-xs font-semibold text-amber-400">Low Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-white tabular-nums">
                  {stats.lowStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{lowStockPct}% of SKUs</p>
              </div>
              <div className="rounded-xl border border-rose-500/25 bg-[#06070A] p-4">
                <p className="text-xs font-semibold text-rose-400">Out of Stock</p>
                <p className="font-display mt-1.5 text-2xl font-bold text-white tabular-nums">
                  {stats.outOfStockCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{outStockPct}% of SKUs</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Recently Updated + Low Stock Alerts Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recently Updated Inventory" subtitle="Latest stock additions and adjustments" />
          <div className="divide-y divide-white/[0.04] px-6 py-2">
            {recentItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No inventory items recorded yet.</p>
            ) : (
              recentItems.map((item) => (
                <button
                  key={item.id || item.sku}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{item.productName}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      {item.sku} • {item.storageLocation}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant={getStatusVariant(item.stockStatus)} dot>
                      {item.stockStatus}
                    </Badge>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">{item.lastUpdated}</p>
                  </div>
                </button>
              ))
            )}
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
                className="text-xs font-semibold text-[#2DD4BF] hover:underline"
              >
                View All Alerts
              </button>
            }
          />
          <div className="divide-y divide-white/[0.04] px-6 py-2">
            {alertItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">All inventory items are above minimum thresholds.</p>
            ) : (
              alertItems.map((item) => (
                <button
                  key={item.id || item.sku}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{item.productName}</p>
                    <p className="text-[11px] text-slate-400">
                      Fulfillable: <strong className="text-white">{item.fulfillableQuantity}</strong> / Min:{' '}
                      {item.minimumStockLevel}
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
