// Frontend-only demonstration activity feed for AI Workspace.

export const DEMO_AGENT_ACTIVITIES = [
  {
    id: 'ACT-106',
    agentName: 'Procurement Agent',
    description: 'Generated final recommendation & draft PO for PR-2026-1042',
    status: 'Completed',
    timestamp: '2026-12-05 15:21:08',
    details:
      'Combined findings across all 3 sub-agents. Selected Zenith Enterprise Hardware ($47,102) and paused at Human Approval gate.',
  },
  {
    id: 'ACT-105',
    agentName: 'Compliance Agent',
    description: 'Checked procurement policies and disqualified expired quote QT-2026-903',
    status: 'Needs Attention',
    timestamp: '2026-12-05 15:21:04',
    details:
      'Apex Global quote expired on 2026-11-30 and lacked tax and payment terms. Zenith & CloudScale passed policy verification.',
  },
  {
    id: 'ACT-104',
    agentName: 'Finance Agent',
    description: 'Completed budget validation and tax/freight verification',
    status: 'Completed',
    timestamp: '2026-12-05 15:21:01',
    details:
      'Confirmed $47,102 landed total ($42,800 subtotal + $3,852 tax + $450 delivery) sits $2,898 below the $50,000 request budget.',
  },
  {
    id: 'ACT-103',
    agentName: 'Vendor Research Agent',
    description: 'Compared 3 supplier quotations for PR-2026-1042',
    status: 'Completed',
    timestamp: '2026-12-05 15:20:58',
    details:
      'Normalized unit pricing, delivery SLAs (4d vs 6d vs 14d), and warranty coverage across Zenith, CloudScale, and Apex Global.',
  },
  {
    id: 'ACT-102',
    agentName: 'Procurement Agent',
    description: 'Checked warehouse inventory availability for HW-GPU-4090W',
    status: 'Completed',
    timestamp: '2026-12-05 15:20:56',
    details:
      'Found 3 units on hand with 1 reserved (2 fulfillable). External sourcing required for remaining units.',
  },
  {
    id: 'ACT-101',
    agentName: 'Procurement Agent',
    description: 'Received purchase request PR-2026-1042 from AI Research & ML',
    status: 'Completed',
    timestamp: '2026-12-05 15:20:55',
    details:
      'Initialized workflow WF-2026-084 for 10x AI Compute Workstations with $50,000 estimated budget.',
  },
];
