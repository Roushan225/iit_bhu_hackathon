import { AlertCircle, AlertTriangle, CheckCircle2, Eye, Info } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { EmptyState } from '../common/StateFeedback';

export default function StockAlerts({ items, onViewItem }) {
  const outOfStock = items.filter((i) => i.stockStatus === 'Out of Stock');
  const lowStock = items.filter((i) => i.stockStatus === 'Low Stock');
  const approachingMin = items.filter((i) => i.stockStatus === 'In Stock' && i.approachingMin);

  const totalAlerts = outOfStock.length + lowStock.length + approachingMin.length;

  const renderGroup = (title, description, groupItems, tone) => {
    if (groupItems.length === 0) return null;

    const styles = {
      critical: {
        border: 'border-rose-500/25',
        bg: 'bg-rose-500/[0.06]',
        icon: AlertCircle,
        iconClass: 'text-rose-400 bg-rose-500/15',
        badgeVariant: 'rose',
        badgeText: 'Critical • Out of Stock',
      },
      low: {
        border: 'border-amber-400/25',
        bg: 'bg-amber-400/[0.06]',
        icon: AlertTriangle,
        iconClass: 'text-amber-400 bg-amber-400/15',
        badgeVariant: 'amber',
        badgeText: 'Warning • Low Stock',
      },
      approaching: {
        border: 'border-[#2DD4BF]/25',
        bg: 'bg-[#2DD4BF]/[0.06]',
        icon: Info,
        iconClass: 'text-[#2DD4BF] bg-[#2DD4BF]/15',
        badgeVariant: 'teal',
        badgeText: 'Advisory • Approaching Minimum',
      },
    }[tone];

    const Icon = styles.icon;

    return (
      <Card>
        <CardHeader title={`${title} (${groupItems.length})`} subtitle={description} />
        <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
          {groupItems.map((item) => (
            <div
              key={item.id || item.sku}
              className={`flex flex-col justify-between gap-4 rounded-xl border ${styles.border} ${styles.bg} p-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconClass}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{item.productName}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      {item.sku} • {item.storageLocation}
                    </p>
                  </div>
                </div>
                <Badge variant={styles.badgeVariant}>{styles.badgeText}</Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3 text-xs text-slate-300">
                <div className="flex items-center gap-4 tabular-nums">
                  <span>
                    Available: <strong className="text-white">{item.availableQuantity}</strong>
                  </span>
                  <span>
                    Fulfillable: <strong className="text-white">{item.fulfillableQuantity}</strong>
                  </span>
                  <span>
                    Min Level: <strong className="text-white">{item.minimumStockLevel}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onViewItem(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-[#06070A] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#2DD4BF]/40 hover:text-white"
                >
                  <Eye className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  Inspect Item
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-[#2DD4BF]/25 bg-[#2DD4BF]/10 px-4 py-3 text-xs text-slate-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
        <span>
          <strong className="text-white">Current stock thresholds:</strong> Alerts are calculated from saved inventory levels and are not
          stored as separate notification records.
        </span>
      </div>

      {totalAlerts === 0 ? (
        <Card>
          <EmptyState
            icon={CheckCircle2}
            title="All stock levels are healthy"
            description="No items are out of stock, below minimum, or approaching reorder thresholds."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {renderGroup(
            'Critical — Out of Stock',
            'Items with 0 unreserved units available to fulfill requests',
            outOfStock,
            'critical'
          )}
          {renderGroup(
            'Warning — Low Stock',
            'Items at or below their minimum stock threshold',
            lowStock,
            'low'
          )}
          {renderGroup(
            'Advisory — Approaching Minimum Level',
            'Items within 25% of their configured minimum stock level',
            approachingMin,
            'approaching'
          )}
        </div>
      )}
    </div>
  );
}
