import { CheckSquare, Download, FileText, IndianRupee, RotateCcw, Store, Timer, TrendingUp } from 'lucide-react';
import { Card, StatCard } from '../common/Card';
import { SelectInput } from '../common/FormControls';
import { ANALYTICS_DATE_RANGES } from '../../data/analyticsData';
import { formatINR } from '../../utils/formatters';

export function AnalyticsFilterBar({
  filters,
  onChangeFilter,
  onReset,
  onExportSummary,
  filterOptions,
  filteredCount,
  totalCount,
}) {
  const hasFilters =
    filters.dateRange !== 'all' ||
    filters.department !== 'All' ||
    filters.category !== 'All' ||
    filters.vendor !== 'All' ||
    filters.poStatus !== 'All';

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-[#1E1B4B]">Global Analytics Filters</h2>
          <p className="text-xs text-slate-500">
            Filtering <strong className="text-[#1E1B4B]">{filteredCount}</strong> of {totalCount} demonstration PO
            records (Currency: ₹, Time: days, Qty: counts)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-[#F3F0FF] hover:text-[#5B21B6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
          <button
            type="button"
            onClick={onExportSummary}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B4B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1e3c6d]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Analytics CSV (Demo)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SelectInput
          value={filters.dateRange}
          onChange={(e) => onChangeFilter('dateRange', e.target.value)}
          aria-label="Date Range"
        >
          {ANALYTICS_DATE_RANGES.map((dr) => (
            <option key={dr.id} value={dr.id}>
              {dr.label}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={filters.department}
          onChange={(e) => onChangeFilter('department', e.target.value)}
          aria-label="Department"
        >
          <option value="All">All Departments</option>
          {filterOptions.departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={filters.category}
          onChange={(e) => onChangeFilter('category', e.target.value)}
          aria-label="Procurement Category"
        >
          <option value="All">All Categories</option>
          {filterOptions.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={filters.vendor}
          onChange={(e) => onChangeFilter('vendor', e.target.value)}
          aria-label="Vendor"
        >
          <option value="All">All Vendors</option>
          {filterOptions.vendors.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={filters.poStatus}
          onChange={(e) => onChangeFilter('poStatus', e.target.value)}
          aria-label="Purchase Order Status"
        >
          <option value="All">All PO Statuses</option>
          {filterOptions.poStatuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectInput>
      </div>
    </Card>
  );
}

export function AnalyticsOverviewStats({
  totalPurchaseRequests,
  totalSpend,
  avgPoValue,
  avgCycleDays,
  activeVendorsCount,
  pendingApprovalsCount,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <StatCard
        title="Total Purchase Requests"
        value={totalPurchaseRequests}
        subtitle="Sample PR records"
        icon={FileText}
        accent="navy"
      />
      <StatCard
        title="Total Procurement Spend"
        value={formatINR(totalSpend, true)}
        subtitle="Filtered active POs (₹)"
        icon={IndianRupee}
        accent="sky"
      />
      <StatCard
        title="Avg Purchase Order Value"
        value={formatINR(avgPoValue, true)}
        subtitle="Per active PO (₹)"
        icon={TrendingUp}
        accent="teal"
      />
      <StatCard
        title="Avg Procurement Cycle"
        value={`${avgCycleDays} days`}
        subtitle="Demo PR-to-PO/Review"
        icon={Timer}
        accent="sky"
      />
      <StatCard
        title="Active Vendors"
        value={activeVendorsCount}
        subtitle="Registered demo suppliers"
        icon={Store}
        accent="teal"
      />
      <StatCard
        title="Pending Approvals"
        value={pendingApprovalsCount}
        subtitle="In Approval Center"
        icon={CheckSquare}
        accent="amber"
      />
    </div>
  );
}
