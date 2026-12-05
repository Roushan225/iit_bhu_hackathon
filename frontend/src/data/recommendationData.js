// Frontend-only demonstration final recommendations for AI Workspace.
// Never automatically awards the cheapest vendor when anomalies or policy risks exist.

export const DEMO_RECOMMENDATIONS = {
  'WF-2026-084': {
    workflowId: 'WF-2026-084',
    requestId: 'PR-2026-1042',
    recommendedVendor: 'Zenith Enterprise Hardware',
    quotedAmount: 47102,
    budgetCap: 50000,
    budgetStatus: 'Within Budget ($2,898 under cap)',
    deliveryEstimate: '4 business days',
    vendorReliabilityScore: 96,
    financeFindings: [
      'Subtotal ($42,800) + Tax ($3,852) + Freight ($450) matches stated total $47,102 cleanly.',
      'Net 30 payment terms pass corporate cash-flow and treasury policy.',
      '5.8% ($2,898) savings below the $50,000 department cap.',
    ],
    complianceFindings: [
      'Supplier holds active status with verified ISO 27001 and SOC 2 Type II credentials.',
      'Quotation QT-2026-901 is valid through 2026-12-28 with complete commercial terms.',
      '3-quote competitive bidding requirement satisfied.',
    ],
    advantages: [
      'Fastest compliant delivery SLA (4 business days vs. 6 days from CloudScale).',
      'Includes 36-month onsite hardware warranty.',
      'Zero mathematical or policy discrepancies.',
    ],
    risks: [
      'Hardware GPU allocation requires manager sign-off within 48 hours to lock 4-day lead time.',
    ],
    alternativeOptions: [
      {
        vendorName: 'CloudScale Systems Inc.',
        quotedAmount: 48669,
        deliveryEstimate: '6 business days',
        status: 'Compliant Backup',
        note: '$1,567 higher total cost with 24-month warranty.',
      },
      {
        vendorName: 'Apex Global Supply Co.',
        quotedAmount: 42150,
        deliveryEstimate: '14 business days',
        status: 'Disqualified (Cheapest Stated)',
        note: 'Not recommended despite lower stated price: expired quote, $1,450 total mismatch, missing tax & payment terms.',
      },
    ],
    explanation:
      'Zenith Enterprise Hardware is recommended over the cheaper Apex Global bid because Apex failed compliance validity, omitted tax/payment terms, and had a $1,450 line-item discrepancy. Zenith delivers the lowest compliant TCO with the fastest lead time.',
  },
  'WF-2026-083': {
    workflowId: 'WF-2026-083',
    requestId: 'PR-2026-1041',
    recommendedVendor: 'CloudScale Systems Inc.',
    quotedAmount: 29780,
    budgetCap: 32000,
    budgetStatus: 'Within Budget ($2,220 under cap)',
    deliveryEstimate: '5 business days',
    vendorReliabilityScore: 92,
    financeFindings: [
      'Landed cost $29,780 includes $2,440 tax and $220 freight.',
      'Net 45 terms offer favorable working-capital timing.',
    ],
    complianceFindings: [
      'Valid quotation through 2026-12-27 with complete terms.',
      'Competing Zenith quote QT-2026-905 flagged for missing freight charges.',
    ],
    advantages: ['Lowest compliant total cost ($8,152 below alternate bid).', '3-year DNA Advantage license included.'],
    risks: ['Live supplier API returned 503; recommendation relies on uploaded PDF quote QT-2026-904.'],
    alternativeOptions: [
      {
        vendorName: 'Zenith Enterprise Hardware',
        quotedAmount: 37932,
        deliveryEstimate: '3 business days',
        status: 'Flagged (Missing Freight)',
        note: '27% above CloudScale quote and exceeds $32,000 request budget.',
      },
    ],
    explanation:
      'CloudScale Systems Inc. provides complete commercial terms within the $32,000 budget cap while the alternate quote exceeded budget and omitted delivery fees.',
  },
  'WF-2026-082': {
    workflowId: 'WF-2026-082',
    requestId: 'PR-2026-1040',
    recommendedVendor: 'Precision Lab Instruments',
    quotedAmount: 25686,
    budgetCap: 26500,
    budgetStatus: 'Within Budget ($814 under cap)',
    deliveryEstimate: '8 business days',
    vendorReliabilityScore: null, // Not evaluated yet
    financeFindings: [
      'Landed cost $25,686 ($23,400 subtotal + $2,106 tax + $180 delivery) fits within $26,500 cap.',
    ],
    complianceFindings: [
      'ISO 17025 calibration certificate included.',
      'Vendor has 0 prior completed orders (Reliability: Not Evaluated).',
    ],
    advantages: ['Only bidder supplying factory-calibrated ISO 17025 1GHz scopes within budget.'],
    risks: ['Vendor reliability is Not Evaluated due to lack of historical order volume.'],
    alternativeOptions: [],
    explanation:
      'Precision Lab Instruments meets technical calibration requirements within budget. Human compliance review is advised since historical reliability is Not Evaluated.',
  },
};
