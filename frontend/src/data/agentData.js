// Frontend-only demonstration metadata for the 4 specialized AI agents.
// Planned tool names represent future LangGraph + Gemini integrations.

export const DEMO_AGENTS = [
  {
    id: 'agent-procurement',
    name: 'Procurement Agent',
    role: 'Main Coordinator & Recommendation Synthesizer',
    description:
      'Orchestrates the end-to-end procurement pipeline, dispatches specialized sub-agents, resolves conflicts via fallback recovery, and prepares the final recommendation and draft PO for human approval.',
    responsibilities: [
      'Receive purchase requests and validate completeness',
      'Plan procurement workflow and check internal stock first',
      'Coordinate Vendor Research, Finance, and Compliance agents',
      'Combine multi-agent findings into an auditable decision',
      'Generate final vendor recommendation and draft PO',
    ],
    status: 'Completed',
    lastActivity: '2026-12-05 15:21',
    completedTasksCount: 14,
    plannedTools: ['check_inventory', 'coordinate_agents', 'generate_recommendation'],
    recentActivities: [
      'Evaluated PR-2026-1042 and initiated parallel sourcing workflow',
      'Triggered fallback routing after Compliance Agent flagged Apex Global',
      'Prepared draft PO recommendation for human manager approval',
    ],
    findings: [
      'Internal warehouse holds only 2 unreserved units; external procurement of 8-10 units is required.',
      'Zenith Enterprise Hardware satisfies cost, delivery SLA, and compliance policies.',
    ],
    warnings: [
      'Fallback vendor routing applied: primary low-cost bidder disqualified for missing SOC 2 and expired quote.',
    ],
    taskHistory: [
      { id: 'TSK-101', task: 'Dispatch workflow WF-2026-084', time: '15:20:55', outcome: 'Completed' },
      { id: 'TSK-102', task: 'Synthesize PR-2026-1042 recommendation', time: '15:21:08', outcome: 'Completed' },
    ],
  },
  {
    id: 'agent-research',
    name: 'Vendor Research Agent',
    role: 'Quotation Analysis & Supplier Benchmarking',
    description:
      'Collects supplier quotations, normalizes unit pricing and freight terms, reviews historical delivery records when available, and surfaces price discrepancies.',
    responsibilities: [
      'Analyze uploaded vendor quotations',
      'Compare normalized vendor prices and TCO',
      'Examine vendor reliability history (when evaluated)',
      'Identify price discrepancies and line-item mismatches',
      'Evaluate delivery timelines and payment terms',
    ],
    status: 'Completed',
    lastActivity: '2026-12-05 15:20',
    completedTasksCount: 19,
    plannedTools: ['get_vendor_quotations', 'compare_quotations', 'get_vendor_history'],
    recentActivities: [
      'Parsed 3 supplier quotations for PR-2026-1042',
      'Flagged $1,450 line-item total discrepancy on Apex Global proposal',
      'Ranked Zenith (4d SLA) ahead of CloudScale (6d SLA)',
    ],
    findings: [
      'Zenith Enterprise Hardware offers $4,280/unit with 4-business-day delivery and Net 30 terms.',
      'CloudScale Systems is $1,567 higher overall with 6-business-day delivery.',
    ],
    warnings: [
      'Apex Global quote contains a line-item mismatch and missing tax breakdown.',
    ],
    taskHistory: [
      { id: 'TSK-201', task: 'Compare 3 bids for PR-2026-1042', time: '15:20:58', outcome: 'Completed' },
      { id: 'TSK-202', task: 'Check historical reliability for Zenith', time: '15:21:00', outcome: 'Completed' },
    ],
  },
  {
    id: 'agent-finance',
    name: 'Finance Agent',
    role: 'Cost Validation & Budget Governance',
    description:
      'Validates landed purchase cost including subtotal, tax, and freight charges against department budget allocations and corporate payment policies.',
    responsibilities: [
      'Calculate total landed purchase cost',
      'Validate taxes and delivery charges',
      'Check available department budget headroom',
      'Identify financial variance and prepayment risks',
      'Provide budget validation status for approval',
    ],
    status: 'Completed',
    lastActivity: '2026-12-05 15:21',
    completedTasksCount: 11,
    plannedTools: ['calculate_purchase_cost', 'check_budget', 'validate_tax'],
    recentActivities: [
      'Verified $47,102 landed total for Zenith against $50,000 request budget',
      'Confirmed 9% regional tax and $450 freight charges match quote lines',
    ],
    findings: [
      'Zenith total ($47,102) remains $2,898 (5.8%) under the $50,000 budget cap.',
      'Net 30 payment terms align with corporate treasury guidelines.',
    ],
    warnings: [],
    taskHistory: [
      { id: 'TSK-301', task: 'Validate tax & freight for QT-2026-901', time: '15:21:01', outcome: 'Completed' },
      { id: 'TSK-302', task: 'Check AI Research & ML budget headroom', time: '15:21:03', outcome: 'Completed' },
    ],
  },
  {
    id: 'agent-compliance',
    name: 'Compliance Agent',
    role: 'Policy Audit & Vendor Eligibility Screening',
    description:
      'Enforces corporate procurement policies, verifies vendor registration standing, checks mandatory compliance documentation, and flags policy violations.',
    responsibilities: [
      'Verify corporate procurement policies',
      'Check vendor eligibility and active status',
      'Identify missing tax or compliance documents',
      'Detect policy violations (e.g., expired quotes)',
      'Report compliance and vendor risk findings',
    ],
    status: 'Needs Attention',
    lastActivity: '2026-12-05 15:21',
    completedTasksCount: 9,
    plannedTools: ['get_procurement_policies', 'verify_vendor_eligibility', 'check_policy_compliance'],
    recentActivities: [
      'Verified Zenith Enterprise Hardware & CloudScale active standing',
      'Blocked Apex Global quote due to expired validity date and missing terms',
    ],
    findings: [
      'Zenith and CloudScale satisfy the 3-quote competitive bidding rule for orders > $25,000.',
      'Apex Global Supply Co. failed validity and payment-term policy checks.',
    ],
    warnings: [
      'Policy Violation Flagged: Apex Global quote QT-2026-903 expired on 2026-11-30 and omits tax & payment terms.',
    ],
    taskHistory: [
      { id: 'TSK-401', task: 'Audit vendor eligibility for PR-2026-1042', time: '15:21:04', outcome: 'Needs Attention' },
      { id: 'TSK-402', task: 'Validate competitive bidding threshold', time: '15:21:06', outcome: 'Completed' },
    ],
  },
];
