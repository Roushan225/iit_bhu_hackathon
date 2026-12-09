// Frontend-only demonstration workflow runs, stages, and recovery alerts.

export const WORKFLOW_STAGES_TEMPLATE = [
  {
    step: 1,
    key: 'request_received',
    title: 'Purchase Request Received',
    description: 'Procurement Agent ingests requisition items, quantities, and budget constraints.',
    agent: 'Procurement Agent',
  },
  {
    step: 2,
    key: 'inventory_check',
    title: 'Inventory Check',
    description: 'Verifies unreserved warehouse stock before initiating external vendor sourcing.',
    agent: 'Procurement Agent',
  },
  {
    step: 3,
    key: 'vendor_research',
    title: 'Vendor Research Agent',
    description: 'Collects supplier quotations, compares pricing, and checks price discrepancies.',
    agent: 'Vendor Research Agent',
  },
  {
    step: 4,
    key: 'finance_check',
    title: 'Finance Agent',
    description: 'Validates landed cost, tax, delivery charges, and department budget headroom.',
    agent: 'Finance Agent',
  },
  {
    step: 5,
    key: 'compliance_check',
    title: 'Compliance Agent',
    description: 'Audits procurement policies, vendor eligibility, and quotation validity.',
    agent: 'Compliance Agent',
  },
  {
    step: 6,
    key: 'recommendation',
    title: 'Procurement Agent Recommendation',
    description: 'Synthesizes findings into a ranked recommendation with risks and alternatives.',
    agent: 'Procurement Agent',
  },
  {
    step: 7,
    key: 'draft_po',
    title: 'Draft Purchase Order',
    description: 'Prepares structured PO line items and commercial terms for review.',
    agent: 'Procurement Agent',
  },
  {
    step: 8,
    key: 'human_approval',
    title: 'Human Approval',
    description: 'Paused at human-in-the-loop gate awaiting manager authorization.',
    agent: 'Human Manager',
  },
];

export const DEMO_WORKFLOW_RUNS = [
  {
    workflowId: 'WF-2026-084',
    requestId: 'PR-2026-1042',
    requestTitle: 'AI Compute Workstations Expansion (10 Units)',
    startedDate: '2026-12-05',
    agentsInvolved: 4,
    status: 'Completed',
    finalRecommendation: 'Zenith Enterprise Hardware ($47,102)',
    durationLabel: '4.8s (Demo)',
    stages: WORKFLOW_STAGES_TEMPLATE.map((stage, idx) => ({
      ...stage,
      status: idx === 7 ? 'Pending' : idx === 4 ? 'Needs Attention' : 'Completed',
      timestamp: idx === 7 ? 'Awaiting Manager' : `15:20:${55 + idx * 2}`,
    })),
  },
  {
    workflowId: 'WF-2026-083',
    requestId: 'PR-2026-1041',
    requestTitle: 'Core Datacenter Aggregation Switches (8 Units)',
    startedDate: '2026-12-03',
    agentsInvolved: 4,
    status: 'Needs Attention',
    finalRecommendation: 'CloudScale Systems Inc. ($29,780) — Alternate quote missing freight',
    durationLabel: '5.3s (Demo)',
    stages: WORKFLOW_STAGES_TEMPLATE.map((stage, idx) => ({
      ...stage,
      status: idx < 4 ? 'Completed' : idx === 4 ? 'Needs Attention' : 'Idle',
      timestamp: idx < 5 ? `11:12:0${idx + 1}` : 'Paused',
    })),
  },
  {
    workflowId: 'WF-2026-082',
    requestId: 'PR-2026-1040',
    requestTitle: 'Hardware Lab Oscilloscopes (4 Units)',
    startedDate: '2026-12-02',
    agentsInvolved: 4,
    status: 'Completed',
    finalRecommendation: 'Precision Lab Instruments ($25,686)',
    durationLabel: '4.1s (Demo)',
    stages: WORKFLOW_STAGES_TEMPLATE.map((stage, idx) => ({
      ...stage,
      status: 'Completed',
      timestamp: `09:40:1${idx}`,
    })),
  },
  {
    workflowId: 'WF-2026-081',
    requestId: 'PR-2026-1039',
    requestTitle: 'Q4 Ergonomic Seating Refresh (25 Units)',
    startedDate: '2026-12-01',
    agentsInvolved: 2,
    status: 'Completed',
    finalRecommendation: 'Fulfilled from Internal Inventory (BLR-DC-01)',
    durationLabel: '1.9s (Demo)',
    stages: WORKFLOW_STAGES_TEMPLATE.map((stage, idx) => ({
      ...stage,
      status: idx <= 1 ? 'Completed' : 'Idle',
      timestamp: idx <= 1 ? `14:05:0${idx + 2}` : 'Skipped (In Stock)',
    })),
  },
];

export const DEMO_WORKFLOW_ALERTS = [
  {
    id: 'ALT-901',
    title: 'Quotation price mismatch',
    severity: 'High',
    description:
      'Apex Global Supply Co. quotation QT-2026-903 states $42,150 total, but subtotal + freight equals $40,700 ($1,450 variance).',
    affectedWorkflow: 'WF-2026-084',
    suggestedRecoveryAction: 'Disqualify mismatched bid and route evaluation to verified second bidder (Zenith).',
    status: 'Resolved',
  },
  {
    id: 'ALT-902',
    title: 'Vendor API unavailable',
    severity: 'High',
    description:
      'Simulated supplier catalog endpoint for CloudScale Systems returned HTTP 503 during automated price refresh.',
    affectedWorkflow: 'WF-2026-083',
    suggestedRecoveryAction: 'Retry vendor quotation sync or fall back to uploaded PDF quotation QT-2026-904.',
    status: 'Open',
  },
  {
    id: 'ALT-903',
    title: 'Budget exceeded',
    severity: 'Medium',
    description:
      'Enterprise SIEM Firewall Appliances quote ($25,900) exceeds initial $24,000 request estimate by $1,900.',
    affectedWorkflow: 'WF-2026-083',
    suggestedRecoveryAction: 'Flag variance to Finance reviewer and require manager budget override before PO draft.',
    status: 'Open',
  },
  {
    id: 'ALT-904',
    title: 'Missing compliance document',
    severity: 'Medium',
    description:
      'Zenith Express switch quotation QT-2026-905 omitted delivery charge breakdown and tax registration certificate.',
    affectedWorkflow: 'WF-2026-083',
    suggestedRecoveryAction: 'Request itemized freight addendum from supplier or prioritize compliant CloudScale quote.',
    status: 'Open',
  },
  {
    id: 'ALT-905',
    title: 'Unverified vendor information',
    severity: 'Low',
    description:
      'Precision Lab Instruments currently has 0 completed orders and an unevaluated historical reliability score.',
    affectedWorkflow: 'WF-2026-082',
    suggestedRecoveryAction: 'Display "Not Evaluated" disclosure and require secondary human compliance sign-off.',
    status: 'Resolved',
  },
];

export const DEMO_WORKSPACE_REQUESTS = [
  {
    id: 'PR-2026-1042',
    title: 'AI Compute Workstations Expansion',
    itemName: 'AI Compute Workstation (Dual RTX)',
    department: 'AI Research & ML',
    quantity: 10,
    estimatedBudget: 50000,
    inventoryAvailable: 3,
    inventoryReserved: 1,
    quotations: [
      { id: 'QT-2026-901', vendorName: 'Zenith Enterprise Hardware', amount: 47102 },
      { id: 'QT-2026-902', vendorName: 'CloudScale Systems Inc.', amount: 48669 },
      { id: 'QT-2026-903', vendorName: 'Apex Global Supply Co.', amount: 42150 },
    ],
  },
  {
    id: 'PR-2026-1041',
    title: 'Core Datacenter Aggregation Switches',
    itemName: 'Cisco Catalyst 9300 48-Port Switch',
    department: 'Core Infrastructure',
    quantity: 8,
    estimatedBudget: 32000,
    inventoryAvailable: 4,
    inventoryReserved: 0,
    quotations: [
      { id: 'QT-2026-904', vendorName: 'CloudScale Systems Inc.', amount: 29780 },
      { id: 'QT-2026-905', vendorName: 'Zenith Enterprise Hardware', amount: 37932 },
    ],
  },
  {
    id: 'PR-2026-1040',
    title: 'Hardware Lab Oscilloscopes',
    itemName: 'Digital Mixed-Signal Oscilloscope 1GHz',
    department: 'Hardware Engineering',
    quantity: 4,
    estimatedBudget: 26500,
    inventoryAvailable: 0,
    inventoryReserved: 0,
    quotations: [
      { id: 'QT-2026-906', vendorName: 'Precision Lab Instruments', amount: 25686 },
    ],
  },
];
