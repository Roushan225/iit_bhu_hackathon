// Frontend-only demonstration financial budgets, validations, and alerts (INR ₹).

export const DEMO_DEPARTMENT_BUDGETS = [
  {
    id: 'DEPT-01',
    department: 'AI Research & ML',
    allocatedBudget: 4500000,
    committedSpend: 2950000,
  },
  {
    id: 'DEPT-02',
    department: 'Core Infrastructure',
    allocatedBudget: 6000000,
    committedSpend: 4280000,
  },
  {
    id: 'DEPT-03',
    department: 'Product Engineering',
    allocatedBudget: 3500000,
    committedSpend: 2100000,
  },
  {
    id: 'DEPT-04',
    department: 'Hardware Engineering',
    allocatedBudget: 2500000,
    committedSpend: 2240000,
  },
  {
    id: 'DEPT-05',
    department: 'InfoSec',
    allocatedBudget: 2000000,
    committedSpend: 1680000,
  },
  {
    id: 'DEPT-06',
    department: 'Workplace Operations',
    allocatedBudget: 1500000,
    committedSpend: 890000,
  },
];

export const DEMO_FINANCE_MONTHLY_SPEND = [
  { month: 'Jul', allocated: 3100000, committed: 2150000, actual: 2080000 },
  { month: 'Aug', allocated: 3250000, committed: 2480000, actual: 2390000 },
  { month: 'Sep', allocated: 3000000, committed: 2260000, actual: 2190000 },
  { month: 'Oct', allocated: 3500000, committed: 2890000, actual: 2740000 },
  { month: 'Nov', allocated: 3400000, committed: 2620000, actual: 2530000 },
  { month: 'Dec', allocated: 3750000, committed: 2940000, actual: 2210000 },
];

export const DEMO_FINANCE_CATEGORY_SPEND = [
  { category: 'IT Infrastructure', amount: 5420000, percentage: 38, color: '#3B82F6' },
  { category: 'Cloud & Networking', amount: 3560000, percentage: 25, color: '#14B8A6' },
  { category: 'R&D Equipment', amount: 2420000, percentage: 17, color: '#60A5FA' },
  { category: 'Cybersecurity & Access', amount: 1710000, percentage: 12, color: '#5EEAD4' },
  { category: 'Workplace & Facilities', amount: 1130000, percentage: 8, color: '#93C5FD' },
];

export const DEMO_FINANCE_REVIEWS = [
  {
    id: 'FIN-REV-101',
    requestId: 'PR-2026-1042',
    itemName: 'AI Compute Workstations (10 Units)',
    vendorName: 'Zenith Enterprise Hardware',
    department: 'AI Research & ML',
    requestedAmount: 1125600,
    submissionDate: '2026-12-05',
    budgetStatus: 'Within Budget',
    reviewStatus: 'Pending Review',
    validationSummary:
      'Total landed cost (₹11,25,600) fits comfortably inside the ₹15,50,000 remaining AI Research & ML budget.',
    costBreakdown: {
      itemSubtotal: 960000,
      gstRate: '18%',
      gstAmount: 172800,
      shippingCharges: 28800,
      discounts: 36000,
      totalLandedCost: 1125600,
    },
  },
  {
    id: 'FIN-REV-102',
    requestId: 'PR-2026-1041',
    itemName: 'Cisco Catalyst 9300 Switches (8 Units)',
    vendorName: 'CloudScale Systems Inc.',
    department: 'Core Infrastructure',
    requestedAmount: 842400,
    submissionDate: '2026-12-04',
    budgetStatus: 'Within Budget',
    reviewStatus: 'Pending Review',
    validationSummary:
      'Requested amount ₹8,42,400 is within Core Infrastructure headroom (₹17,20,000 available), though unit price rose 6% vs Q3 benchmark.',
    costBreakdown: {
      itemSubtotal: 720000,
      gstRate: '18%',
      gstAmount: 129600,
      shippingCharges: 14800,
      discounts: 22000,
      totalLandedCost: 842400,
    },
  },
  {
    id: 'FIN-REV-103',
    requestId: 'PR-2026-1040',
    itemName: 'Digital Mixed-Signal Oscilloscopes (4 Units)',
    vendorName: 'Precision Lab Instruments',
    department: 'Hardware Engineering',
    requestedAmount: 388200,
    submissionDate: '2026-12-04',
    budgetStatus: 'Over Budget',
    reviewStatus: 'Pending Review',
    validationSummary:
      'Purchase exceeds remaining Hardware Engineering budget (₹2,60,000) by ₹1,28,200; department budget is already at 89.6% utilization.',
    costBreakdown: {
      itemSubtotal: 315000,
      gstRate: '18%',
      gstAmount: 56700,
      shippingCharges: 24500,
      discounts: 8000,
      totalLandedCost: 388200,
    },
  },
  {
    id: 'FIN-REV-104',
    requestId: 'PR-2026-1038',
    itemName: 'Enterprise SIEM Firewall Cluster (3 Units)',
    vendorName: 'Vanguard Security Solutions',
    department: 'InfoSec',
    requestedAmount: 465000,
    submissionDate: '2026-12-02',
    budgetStatus: 'Insufficient Budget',
    reviewStatus: 'Pending Review',
    validationSummary:
      'InfoSec has ₹3,20,000 available, leaving a ₹1,45,000 shortfall. Requires CapEx reallocation before PO issuance.',
    costBreakdown: {
      itemSubtotal: 390000,
      gstRate: '18%',
      gstAmount: 70200,
      shippingCharges: 14800,
      discounts: 10000,
      totalLandedCost: 465000,
    },
  },
  {
    id: 'FIN-REV-105',
    requestId: 'PR-2026-1044',
    itemName: 'Engineering Onboarding Laptops (15 Units)',
    vendorName: 'Zenith Enterprise Hardware',
    department: 'Product Engineering',
    requestedAmount: 742000,
    submissionDate: '2026-12-05',
    budgetStatus: 'Pending Validation',
    reviewStatus: 'Pending Review',
    validationSummary:
      'Awaiting final GST invoice verification and freight confirmation prior to budget reservation.',
    costBreakdown: {
      itemSubtotal: 645000,
      gstRate: '18%',
      gstAmount: 116100,
      shippingCharges: 10900,
      discounts: 30000,
      totalLandedCost: 742000,
    },
  },
  {
    id: 'FIN-REV-106',
    requestId: 'PR-2026-1039',
    itemName: 'Workplace Acoustic Pods & Chairs',
    vendorName: 'Nordic Ergonomics & Office',
    department: 'Workplace Operations',
    requestedAmount: 264500,
    submissionDate: '2026-11-30',
    budgetStatus: 'Within Budget',
    reviewStatus: 'Completed',
    validationSummary:
      'Reviewed and cleared against Workplace Operations Q4 budget allocation.',
    costBreakdown: {
      itemSubtotal: 230000,
      gstRate: '18%',
      gstAmount: 41400,
      shippingCharges: 8100,
      discounts: 15000,
      totalLandedCost: 264500,
    },
  },
];

export const DEMO_FINANCE_ALERTS = [
  {
    id: 'FALT-201',
    title: 'Purchase exceeds allocated department budget',
    severity: 'High',
    requestId: 'PR-2026-1038',
    department: 'InfoSec',
    description:
      'Enterprise SIEM Firewall Cluster (₹4,65,000) exceeds remaining InfoSec allocation (₹3,20,000) by ₹1,45,000.',
  },
  {
    id: 'FALT-202',
    title: 'Budget nearing utilization limit (89.6%)',
    severity: 'High',
    requestId: 'PR-2026-1040',
    department: 'Hardware Engineering',
    description:
      'Hardware Engineering has committed ₹22,40,000 of ₹25,00,000. Approving PR-2026-1040 will exceed Q4 ceiling.',
  },
  {
    id: 'FALT-203',
    title: 'Unexpected increase in quotation price',
    severity: 'Medium',
    requestId: 'PR-2026-1041',
    department: 'Core Infrastructure',
    description:
      'Cisco Catalyst 9300 unit quotation increased by 6.2% compared with historical Q3 purchase rate.',
  },
  {
    id: 'FALT-204',
    title: 'High shipping and delivery charges',
    severity: 'Medium',
    requestId: 'PR-2026-1040',
    department: 'Hardware Engineering',
    description:
      'Insured lab freight fee of ₹24,500 represents 7.8% of item subtotal (standard benchmark <= 3.5%).',
  },
  {
    id: 'FALT-205',
    title: 'Pending financial validation',
    severity: 'Low',
    requestId: 'PR-2026-1044',
    department: 'Product Engineering',
    description:
      'Laptop batch requisition (₹7,42,000) requires GST tax-split confirmation before budget hold.',
  },
];
