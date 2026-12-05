import { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Info } from 'lucide-react';
import {
  AnalyticsFilterBar,
  AnalyticsOverviewStats,
} from '../components/analytics/AnalyticsOverviewStats';
import FinanceComplianceInsights from '../components/analytics/FinanceComplianceInsights';
import InventoryAnalyticsSection from '../components/analytics/InventoryAnalyticsSection';
import SavingsCostAnalytics from '../components/analytics/SavingsCostAnalytics';
import SpendingAnalyticsCharts from '../components/analytics/SpendingAnalyticsCharts';
import VendorPerformanceAnalytics from '../components/analytics/VendorPerformanceAnalytics';
import WorkflowAnalyticsSection from '../components/analytics/WorkflowAnalyticsSection';
import {
  computeFinanceAndComplianceSummary,
  computeInventoryAnalytics,
  computeSavingsAndCostAnalysis,
  computeSpendingMetrics,
  computeWorkflowAnalytics,
  DEMO_PO_ANALYTICS_RECORDS,
  filterAnalyticsRecords,
  getAnalyticsFilterOptions,
  getVendorPerformanceRows,
} from '../data/analyticsData';

const DEFAULT_FILTERS = {
  dateRange: 'all',
  department: 'All',
  category: 'All',
  vendor: 'All',
  poStatus: 'All',
};

export default function Analytics() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [toastMsg, setToastMsg] = useState('');

  const filterOptions = useMemo(() => getAnalyticsFilterOptions(), []);

  const filteredRecords = useMemo(
    () => filterAnalyticsRecords(DEMO_PO_ANALYTICS_RECORDS, filters),
    [filters]
  );

  const spending = useMemo(() => computeSpendingMetrics(filteredRecords), [filteredRecords]);
  const vendorRows = useMemo(() => getVendorPerformanceRows(filters), [filters]);
  const workflow = useMemo(() => computeWorkflowAnalytics(filteredRecords), [filteredRecords]);
  const savings = useMemo(() => computeSavingsAndCostAnalysis(filteredRecords), [filteredRecords]);
  const inventory = useMemo(() => computeInventoryAnalytics(), []);
  const financeCompliance = useMemo(() => computeFinanceAndComplianceSummary(), []);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExportSummary = () => {
    const headers = [
      'PO Number',
      'Request ID',
      'Department',
      'Category',
      'Vendor',
      'PO Date',
      'PO Status',
      'Estimated Value (INR)',
      'Final Value (INR)',
      'Cycle Time (Days)',
    ];
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredRecords.map((r) =>
      [
        r.poNumber,
        r.requestId,
        r.department,
        r.category,
        r.vendorName,
        r.poDate,
        r.poStatus,
        r.estimatedValue,
        r.finalValue,
        r.totalCycleDays,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'procurepilot_analytics_demo.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setToastMsg(`Exported ${filteredRecords.length} filtered analytics records to CSV (Demo Data).`);
    setTimeout(() => setToastMsg(''), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Demo Disclaimer Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE2FA] bg-[#EBF4FF] px-4 py-3 text-xs text-[#13294B]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
            <Info className="h-4 w-4" />
          </div>
          <p>
            <strong className="font-semibold">Demonstration Data (Frontend Only):</strong> All spend figures (₹),
            vendor delivery metrics, cycle times (days), and savings comparisons use simulated frontend demo data.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#BDECE4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F766E]">
          <BarChart3 className="h-3.5 w-3.5" />
          Demo BI Telemetry
        </span>
      </div>

      {/* Page Heading */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#13294B]">Procurement Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Comprehensive spend, vendor, workflow, savings, inventory, finance, and compliance insights across
          ProcurePilot.
        </p>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BDECE4] bg-[#E6F8F5] px-4 py-2.5 text-xs font-semibold text-[#0F766E] shadow-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Global Filters */}
      <AnalyticsFilterBar
        filters={filters}
        onChangeFilter={handleFilterChange}
        onReset={() => setFilters(DEFAULT_FILTERS)}
        onExportSummary={handleExportSummary}
        filterOptions={filterOptions}
        filteredCount={filteredRecords.length}
        totalCount={DEMO_PO_ANALYTICS_RECORDS.length}
      />

      {/* Overview KPIs */}
      <AnalyticsOverviewStats
        totalPurchaseRequests={workflow.totalPrCount}
        totalSpend={spending.totalSpend}
        avgPoValue={spending.avgPoValue}
        avgCycleDays={spending.avgCycleDays}
        activeVendorsCount={vendorRows.length}
        pendingApprovalsCount={workflow.pendingApprovalCount}
      />

      {/* Procurement Spending Charts */}
      <SpendingAnalyticsCharts spending={spending} />

      {/* Vendor Performance */}
      <VendorPerformanceAnalytics vendors={vendorRows} />

      {/* Workflow Analytics */}
      <WorkflowAnalyticsSection workflow={workflow} />

      {/* Savings & Cost Analysis */}
      <SavingsCostAnalytics savings={savings} />

      {/* Inventory Insights */}
      <InventoryAnalyticsSection inventory={inventory} />

      {/* Finance & Compliance Insights */}
      <FinanceComplianceInsights summary={financeCompliance} />
    </div>
  );
}
