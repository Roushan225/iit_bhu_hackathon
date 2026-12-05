// Frontend-only demonstration analytics dataset & pure aggregation helpers (Currency: ₹, Time: days, Qty: counts).
import { DEMO_APPROVAL_REQUESTS } from './approvalData.js';
import { DEMO_COMPLIANCE_REVIEWS } from './complianceData.js';
import { DEMO_DEPARTMENT_BUDGETS, DEMO_FINANCE_MONTHLY_SPEND, DEMO_FINANCE_REVIEWS } from './financeData.js';
import { DEMO_INVENTORY_ITEMS } from './inventoryData.js';
import { INITIAL_PURCHASE_REQUESTS, INITIAL_VENDORS } from './mockData.js';
import { DEMO_PURCHASE_ORDERS } from './purchaseOrderData.js';
import { DEMO_QUOTATIONS } from './quotationMockData.js';

export const ANALYTICS_DATE_RANGES = [
  { id: 'all', label: 'All Periods (Q4 2026)' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '7d', label: 'Last 7 Days' },
];

export const ANALYTICS_CATEGORIES = [
  'IT Infrastructure',
  'Cloud & Networking',
  'R&D Equipment',
  'Cybersecurity & Access',
  'Workplace & Facilities',
];

const CATEGORY_COLOR_MAP = {
  'IT Infrastructure': '#3B82F6',
  'Cloud & Networking': '#14B8A6',
  'R&D Equipment': '#60A5FA',
  'Cybersecurity & Access': '#F59E0B',
  'Workplace & Facilities': '#0D9488',
};

const REQUEST_CATEGORY_MAP = {
  'PR-2026-1042': 'IT Infrastructure',
  'PR-2026-1041': 'Cloud & Networking',
  'PR-2026-1040': 'R&D Equipment',
  'PR-2026-1039': 'Workplace & Facilities',
  'PR-2026-1038': 'Cybersecurity & Access',
  'PR-2026-1037': 'IT Infrastructure',
  'PR-2026-1035': 'Cybersecurity & Access',
};

const ESTIMATED_REQUEST_VALUE_INR = {
  'PR-2026-1042': 1150000,
  'PR-2026-1041': 920000,
  'PR-2026-1040': 560000,
  'PR-2026-1039': 312500,
  'PR-2026-1038': 465000,
  'PR-2026-1037': 780000,
  'PR-2026-1035': 175000,
};

const CYCLE_DAYS_BY_PO = {
  'PO-2026-0501': { requestToPoDays: 1.5, approvalDays: null, totalCycleDays: 2.2 },
  'PO-2026-0502': { requestToPoDays: 1.2, approvalDays: 1.0, totalCycleDays: 2.8 },
  'PO-2026-0503': { requestToPoDays: 1.8, approvalDays: null, totalCycleDays: 2.5 },
  'PO-2026-0504': { requestToPoDays: 1.4, approvalDays: 0.9, totalCycleDays: 3.1 },
  'PO-2026-0505': { requestToPoDays: 2.0, approvalDays: 1.3, totalCycleDays: 3.6 },
  'PO-2026-0506': { requestToPoDays: 1.0, approvalDays: null, totalCycleDays: 1.4 },
  'PO-2026-0507': { requestToPoDays: 1.1, approvalDays: 0.8, totalCycleDays: 2.6 },
};

// Unified transaction records combining POs with category, PR estimated value, and cycle metrics (INR ₹)
export const DEMO_PO_ANALYTICS_RECORDS = DEMO_PURCHASE_ORDERS.map((po) => {
  const category = REQUEST_CATEGORY_MAP[po.requestId] || 'IT Infrastructure';
  const finalValue = Number(po.totalAmount ?? po.finalTotal) || 0;
  const estimatedValue = ESTIMATED_REQUEST_VALUE_INR[po.requestId] || finalValue;
  const cycle = CYCLE_DAYS_BY_PO[po.id] || { requestToPoDays: 1.5, approvalDays: 1.0, totalCycleDays: 2.8 };
  return {
    id: po.id,
    poNumber: po.poNumber,
    requestId: po.requestId,
    itemName: po.itemName,
    vendorName: po.vendorName,
    department: po.department,
    category,
    poDate: po.poDate,
    poStatus: po.status,
    quantity: po.quantity,
    estimatedValue,
    finalValue,
    requestToPoDays: cycle.requestToPoDays,
    approvalDays: cycle.approvalDays,
    totalCycleDays: cycle.totalCycleDays,
  };
});

export function getAnalyticsFilterOptions() {
  const departments = Array.from(
    new Set([
      ...DEMO_DEPARTMENT_BUDGETS.map((d) => d.department),
      ...DEMO_PO_ANALYTICS_RECORDS.map((r) => r.department),
    ])
  ).sort();

  const vendors = Array.from(
    new Set([
      ...INITIAL_VENDORS.map((v) => v.name),
      ...DEMO_PO_ANALYTICS_RECORDS.map((r) => r.vendorName),
    ])
  ).sort();

  const poStatuses = ['Draft', 'Awaiting Approval', 'Approved', 'Submitted', 'Rejected', 'Cancelled'];

  return {
    departments,
    categories: ANALYTICS_CATEGORIES,
    vendors,
    poStatuses,
  };
}

export function filterAnalyticsRecords(records, filters) {
  const { dateRange = 'all', department = 'All', category = 'All', vendor = 'All', poStatus = 'All' } = filters;

  // Use 2026-12-06 as demo reference anchor so 7d / 30d filters filter cleanly on our demo dates
  const anchorDate = new Date('2026-12-06T00:00:00');

  return records.filter((rec) => {
    if (department !== 'All' && rec.department !== department) return false;
    if (category !== 'All' && rec.category !== category) return false;
    if (vendor !== 'All' && rec.vendorName !== vendor) return false;
    if (poStatus !== 'All' && rec.poStatus !== poStatus) return false;

    if (dateRange !== 'all' && rec.poDate) {
      const d = new Date(rec.poDate + 'T00:00:00');
      const diffDays = (anchorDate - d) / 86400000;
      if (dateRange === '7d' && diffDays > 7) return false;
      if (dateRange === '30d' && diffDays > 30) return false;
    }

    return true;
  });
}

export function computeSpendingMetrics(filteredRecords) {
  const activeRecords = filteredRecords.filter(
    (r) => r.poStatus !== 'Cancelled' && r.poStatus !== 'Rejected'
  );
  const totalSpend = activeRecords.reduce((sum, r) => sum + r.finalValue, 0);
  const avgPoValue = activeRecords.length > 0 ? Math.round(totalSpend / activeRecords.length) : 0;

  const avgCycleDays =
    filteredRecords.length > 0
      ? Number(
          (
            filteredRecords.reduce((sum, r) => sum + r.totalCycleDays, 0) / filteredRecords.length
          ).toFixed(1)
        )
      : 0;

  // Spend by Department
  const deptMap = {};
  for (const r of activeRecords) {
    deptMap[r.department] = (deptMap[r.department] || 0) + r.finalValue;
  }
  const spendByDepartment = Object.entries(deptMap)
    .map(([department, amount]) => ({ department, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Spend by Category
  const catMap = {};
  for (const r of activeRecords) {
    catMap[r.category] = (catMap[r.category] || 0) + r.finalValue;
  }
  const spendByCategory = Object.entries(catMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalSpend > 0 ? Math.round((amount / totalSpend) * 100) : 0,
      color: CATEGORY_COLOR_MAP[category] || '#3B82F6',
    }))
    .sort((a, b) => b.amount - a.amount);

  // PO Value Distribution brackets (₹)
  const brackets = [
    { label: '< ₹3L', min: 0, max: 300000, count: 0, total: 0 },
    { label: '₹3L – ₹6L', min: 300000, max: 600000, count: 0, total: 0 },
    { label: '₹6L – ₹10L', min: 600000, max: 1000000, count: 0, total: 0 },
    { label: '> ₹10L', min: 1000000, max: Infinity, count: 0, total: 0 },
  ];
  for (const r of activeRecords) {
    const b = brackets.find((item) => r.finalValue >= item.min && r.finalValue < item.max);
    if (b) {
      b.count += 1;
      b.total += r.finalValue;
    }
  }

  return {
    totalSpend,
    avgPoValue,
    avgCycleDays,
    activeOrderCount: activeRecords.length,
    spendByDepartment,
    spendByCategory,
    poValueDistribution: brackets,
    monthlyBudgetSeries: DEMO_FINANCE_MONTHLY_SPEND,
  };
}

export function getVendorPerformanceRows(filters) {
  const { vendor = 'All', category = 'All' } = filters;

  return INITIAL_VENDORS.filter((v) => {
    if (vendor !== 'All' && v.name !== vendor) return false;
    if (category !== 'All' && v.category !== category) return false;
    return true;
  }).map((v) => {
    const matchingPOs = DEMO_PURCHASE_ORDERS.filter((po) => po.vendorName === v.name);
    const completedOrders = matchingPOs.filter((po) => po.status === 'Submitted').length;
    const pendingOrders = matchingPOs.filter((po) =>
      ['Draft', 'Awaiting Approval', 'Approved'].includes(po.status)
    ).length;
    const totalPoValue = matchingPOs
      .filter((po) => po.status !== 'Cancelled' && po.status !== 'Rejected')
      .reduce((sum, po) => sum + po.totalAmount, 0);

    // Strictly do NOT invent a reliability score if missing or unevaluated (e.g. Precision Lab has 0 historical completed orders in quotation/recommendation data)
    const isPrecisionUnevaluated = v.name === 'Precision Lab Instruments';
    const hasVerifiedScore = !isPrecisionUnevaluated && typeof v.reliabilityScore === 'number';

    return {
      vendorId: v.id,
      vendorName: v.name,
      category: v.category,
      totalPurchaseOrders: matchingPOs.length,
      completedOrders,
      pendingOrders,
      totalProcurementValue: totalPoValue,
      onTimeDeliveryRate: isPrecisionUnevaluated ? null : v.onTimeRate,
      avgDeliveryTimeDays: v.avgLeadTimeDays,
      reliabilityScore: hasVerifiedScore ? v.reliabilityScore : null,
      complianceStatus: v.complianceStatus,
    };
  });
}

export function computeWorkflowAnalytics(filteredRecords) {
  // Purchase Requests by Status from INITIAL_PURCHASE_REQUESTS
  const prStatusMap = {};
  for (const pr of INITIAL_PURCHASE_REQUESTS) {
    prStatusMap[pr.status] = (prStatusMap[pr.status] || 0) + 1;
  }
  const prByStatus = Object.entries(prStatusMap).map(([status, count]) => ({ status, count }));

  // Purchase Orders by Status from filteredRecords
  const poStatusMap = {};
  for (const rec of filteredRecords) {
    poStatusMap[rec.poStatus] = (poStatusMap[rec.poStatus] || 0) + 1;
  }
  const poByStatus = Object.entries(poStatusMap).map(([status, count]) => ({ status, count }));

  const approvedCount = DEMO_APPROVAL_REQUESTS.filter((a) => a.approvalStatus === 'Approved').length;
  const rejectedCount = DEMO_APPROVAL_REQUESTS.filter((a) => a.approvalStatus === 'Rejected').length;
  const returnedCount = DEMO_APPROVAL_REQUESTS.filter(
    (a) => a.approvalStatus === 'Returned for Correction'
  ).length;
  const pendingApprovalCount = DEMO_APPROVAL_REQUESTS.filter((a) =>
    ['Pending', 'Under Review'].includes(a.approvalStatus)
  ).length;

  const approvalSamples = filteredRecords.filter((r) => r.approvalDays !== null);
  const avgApprovalTimeDays =
    approvalSamples.length > 0
      ? Number(
          (approvalSamples.reduce((s, r) => s + r.approvalDays, 0) / approvalSamples.length).toFixed(1)
        )
      : 0;

  const avgRequestToPoDays =
    filteredRecords.length > 0
      ? Number(
          (
            filteredRecords.reduce((s, r) => s + r.requestToPoDays, 0) / filteredRecords.length
          ).toFixed(1)
        )
      : 0;

  const pendingPrCount = INITIAL_PURCHASE_REQUESTS.filter((pr) =>
    ['Awaiting Approval', 'Agent Analyzing', 'Changes Requested'].includes(pr.status)
  ).length;

  const completedWorkflowsCount = INITIAL_PURCHASE_REQUESTS.filter((pr) =>
    ['PO Generated', 'Fulfilled from Inventory'].includes(pr.status)
  ).length;

  return {
    totalPrCount: INITIAL_PURCHASE_REQUESTS.length,
    prByStatus,
    poByStatus,
    approvedCount,
    rejectedCount,
    returnedCount,
    pendingApprovalCount,
    avgApprovalTimeDays,
    avgRequestToPoDays,
    pendingPrCount,
    completedWorkflowsCount,
  };
}

export function computeSavingsAndCostAnalysis(filteredRecords) {
  const validRecords = filteredRecords.filter(
    (r) => r.poStatus !== 'Cancelled' && r.poStatus !== 'Rejected'
  );

  const estimatedPurchaseValue = validRecords.reduce((sum, r) => sum + r.estimatedValue, 0);
  const finalPoValue = validRecords.reduce((sum, r) => sum + r.finalValue, 0);

  // Separate savings strictly by approval & fulfillment maturity:
  // 1) Estimated Savings: Draft / Awaiting Approval POs vs initial request estimate
  const estimatedSavings = validRecords
    .filter((r) => r.poStatus === 'Draft' || r.poStatus === 'Awaiting Approval')
    .reduce((sum, r) => sum + Math.max(0, r.estimatedValue - r.finalValue), 0);

  // 2) Potential Savings: Approved (not yet submitted) POs vs request estimate
  const potentialSavings = validRecords
    .filter((r) => r.poStatus === 'Approved')
    .reduce((sum, r) => sum + Math.max(0, r.estimatedValue - r.finalValue), 0);

  // 3) Realized Savings: Completed/Submitted POs vs initial estimate
  const realizedPoSavings = validRecords
    .filter((r) => r.poStatus === 'Submitted')
    .reduce((sum, r) => sum + Math.max(0, r.estimatedValue - r.finalValue), 0);

  // Quotation price comparisons (PR-2026-1042 & PR-2026-1041) converted into demo INR scale
  const quotationPriceComparisons = [
    {
      requestId: 'PR-2026-1042',
      itemName: 'AI Compute Workstations (10 Units)',
      selectedVendor: 'Zenith Enterprise Hardware',
      selectedQuoteInr: 1125600,
      alternateVendor: 'CloudScale Systems Inc.',
      alternateQuoteInr: 1168400,
      excludedLowestVendor: 'Apex Global Supply Co. (₹9,85,000 — Disqualified)',
      compliantSpreadInr: 42800,
      note: 'Apex Global bid excluded from savings claims due to expired quote, missing GST, and arithmetic discrepancy.',
    },
    {
      requestId: 'PR-2026-1041',
      itemName: 'Cisco Catalyst 9300 Switches (8 Units)',
      selectedVendor: 'CloudScale Systems Inc.',
      selectedQuoteInr: 842400,
      alternateVendor: 'Zenith Enterprise Hardware',
      alternateQuoteInr: 1068000,
      excludedLowestVendor: null,
      compliantSpreadInr: 225600,
      note: 'Selected approved CloudScale quote QT-2026-904 saves ₹2,25,600 vs. alternate Zenith bid (missing freight).',
    },
    {
      requestId: 'PR-2026-1040',
      itemName: 'Digital Mixed-Signal Oscilloscopes (4 Units)',
      selectedVendor: 'Precision Lab Instruments (Pending Approval)',
      selectedQuoteInr: 544424,
      alternateVendor: 'Single Compliant Bidder',
      alternateQuoteInr: 544424,
      excludedLowestVendor: null,
      compliantSpreadInr: 0,
      note: 'Unapproved draft PO — excluded from realized and potential savings until approved.',
    },
  ];

  // Cost distribution by category
  const catTotals = {};
  for (const r of validRecords) {
    catTotals[r.category] = (catTotals[r.category] || 0) + r.finalValue;
  }
  const costByCategory = Object.entries(catTotals)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    estimatedPurchaseValue,
    finalPoValue,
    estimatedSavings,
    potentialSavings,
    realizedPoSavings,
    hasCompletedActuals: validRecords.some((r) => r.poStatus === 'Submitted'),
    quotationPriceComparisons,
    costByCategory,
    rawQuotationCount: DEMO_QUOTATIONS.length,
  };
}

export function computeInventoryAnalytics() {
  const INR_DEMO_MULTIPLIER = 22;
  let totalInventoryValueInr = 0;
  let totalAvailable = 0;
  let totalReserved = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const categoryBuckets = {};

  for (const item of DEMO_INVENTORY_ITEMS) {
    const avail = item.availableQuantity || 0;
    const reserved = item.reservedQuantity || 0;
    const fulfillable = Math.max(0, avail - reserved);
    const valInr = avail * (item.unitPrice || 0) * INR_DEMO_MULTIPLIER;

    totalInventoryValueInr += valInr;
    totalAvailable += avail;
    totalReserved += reserved;

    if (fulfillable === 0) {
      outOfStockCount += 1;
    } else if (fulfillable <= item.minimumStockLevel) {
      lowStockCount += 1;
    }

    if (!categoryBuckets[item.category]) {
      categoryBuckets[item.category] = {
        category: item.category,
        availableUnits: 0,
        reservedUnits: 0,
        skuCount: 0,
        valueInr: 0,
      };
    }
    categoryBuckets[item.category].availableUnits += avail;
    categoryBuckets[item.category].reservedUnits += reserved;
    categoryBuckets[item.category].skuCount += 1;
    categoryBuckets[item.category].valueInr += valInr;
  }

  return {
    totalSkus: DEMO_INVENTORY_ITEMS.length,
    totalInventoryValueInr,
    totalAvailable,
    totalReserved,
    lowStockCount,
    outOfStockCount,
    healthyStockCount: Math.max(0, DEMO_INVENTORY_ITEMS.length - lowStockCount - outOfStockCount),
    byCategory: Object.values(categoryBuckets).sort((a, b) => b.valueInr - a.valueInr),
  };
}

export function computeFinanceAndComplianceSummary() {
  const totalBudget = DEMO_DEPARTMENT_BUDGETS.reduce((s, d) => s + d.allocatedBudget, 0);
  const totalCommitted = DEMO_DEPARTMENT_BUDGETS.reduce((s, d) => s + d.committedSpend, 0);
  const utilizationPct = totalBudget > 0 ? Number(((totalCommitted / totalBudget) * 100).toFixed(1)) : 0;

  const pendingFinanceReviews = DEMO_FINANCE_REVIEWS.filter(
    (r) => r.reviewStatus === 'Pending Review'
  ).length;
  const overBudgetRequests = DEMO_FINANCE_REVIEWS.filter(
    (r) => r.budgetStatus === 'Over Budget' || r.budgetStatus === 'Insufficient Budget'
  );

  const compliantCount = DEMO_COMPLIANCE_REVIEWS.filter((r) => r.overallResult === 'Compliant').length;
  const pendingComplianceCount = DEMO_COMPLIANCE_REVIEWS.filter(
    (r) => r.overallResult === 'Pending Review'
  ).length;
  const flaggedCount = DEMO_COMPLIANCE_REVIEWS.filter(
    (r) => r.overallResult === 'Non-Compliant' || r.overallResult === 'High Risk'
  ).length;
  const highRiskIssues = DEMO_COMPLIANCE_REVIEWS.filter(
    (r) => r.severity === 'High' || r.severity === 'Critical'
  );

  return {
    finance: {
      totalBudget,
      totalCommitted,
      utilizationPct,
      departments: DEMO_DEPARTMENT_BUDGETS.map((d) => ({
        ...d,
        utilizationPct: Number(((d.committedSpend / d.allocatedBudget) * 100).toFixed(1)),
      })),
      pendingFinanceReviews,
      overBudgetRequests,
    },
    compliance: {
      totalChecks: DEMO_COMPLIANCE_REVIEWS.length,
      compliantCount,
      pendingComplianceCount,
      flaggedCount,
      highRiskIssues,
    },
  };
}
