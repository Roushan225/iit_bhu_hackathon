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
        border: 'border-rose-200',
        bg: 'bg-rose-50/60',
        icon: AlertCircle,
        iconClass: 'text-rose-600 bg-rose-100',
        badgeVariant: 'rose',
        badgeText: 'Critical • Out of Stock',
      },
      low: {
        border: 'border-[#FDE2B8]',
        bg: 'bg-[#FFF7E8]/70',
        icon: AlertTriangle,
        iconClass: 'text-amber-600 bg-amber-100',
        badgeVariant: 'amber',
        badgeText: 'Warning • Low Stock',
      },
      approaching: {
        border: 'border-[#CEE2D8]',
        bg: 'bg-[#EAF3EF]/60',
        icon: Info,
        iconClass: 'text-[#175240] bg-white',
        badgeVariant: 'sky',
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
              key={item.id}
              className={`flex flex-col justify-between gap-4 rounded-2xl border ${styles.border} ${styles.bg} p-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconClass}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#16231E]">{item.productName}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {item.sku} • {item.storageLocation}
                    </p>
                  </div>
                </div>
                <Badge variant={styles.badgeVariant}>{styles.badgeText}</Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3 text-xs">
                <div className="flex items-center gap-4 tabular-nums">
                  <span>
                    Available: <strong className="text-[#16231E]">{item.availableQuantity}</strong>
                  </span>
                  <span>
                    Fulfillable: <strong className="text-[#16231E]">{item.fulfillableQuantity}</strong>
                  </span>
                  <span>
                    Min Level: <strong className="text-[#16231E]">{item.minimumStockLevel}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onViewItem(item)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#DCE3DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#16231E] shadow-2xs hover:bg-[#F5F8F6]"
                >
                  <Eye className="h-3.5 w-3.5 text-[#1B5E4A]" />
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
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#CEE2D8] bg-[#EAF3EF]/70 px-4 py-3 text-xs text-[#16231E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
        <span>
          <strong>Current stock thresholds:</strong> Alerts are calculated from saved inventory levels and are not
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
