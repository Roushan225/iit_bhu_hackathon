// Frontend-only demonstration data for Activity Logs & AI Agent Monitoring.

export const ACTOR_TYPES = [
  'User',
  'Procurement Agent',
  'Vendor Research Agent',
  'Finance Agent',
  'Compliance Agent',
  'System',
];

export const EVENT_STATUSES = ['Success', 'Warning', 'Failed', 'Pending'];

export const ACTIVITY_MODULES = [
  'Purchase Requests',
  'Vendors',
  'Quotations',
  'Inventory',
  'AI Workspace',
  'Finance',
  'Compliance',
  'Purchase Orders',
  'Approval Center',
];

export const AI_MONITORED_AGENTS = [
  {
    name: 'Procurement Agent',
    role: 'Orchestrator & PO Drafting',
    accent: 'sky',
  },
  {
    name: 'Vendor Research Agent',
    role: 'Supplier Discovery & Quote Comparison',
    accent: 'teal',
  },
  {
    name: 'Finance Agent',
    role: 'Budget, GST & Price Anomaly Validation',
    accent: 'navy',
  },
  {
    name: 'Compliance Agent',
    role: 'Policy, KYC & Document Verification',
    accent: 'amber',
  },
];

function formatRelativeDateTime(daysAgo, timeStr) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const datePart = d.toISOString().slice(0, 10);
  return `${datePart} ${timeStr}`;
}

export function getTimelineGroup(timestamp) {
  if (!timestamp) return 'Older Activities';
  const dateOnly = String(timestamp).slice(0, 10);
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  const yest = new Date(today);
  yest.setDate(today.getDate() - 1);
  const yestStr = yest.toISOString().slice(0, 10);

  if (dateOnly >= todayStr) return 'Today';
  if (dateOnly === yestStr) return 'Yesterday';

  const parsed = new Date(dateOnly + 'T00:00:00');
  const diffDays = Math.floor((today - parsed) / 86400000);
  if (diffDays <= 6) return 'Earlier This Week';
  return 'Older Activities';
}

export function buildDemoActivityLogs() {
  const raw = [
    {
      eventId: 'EVT-2026-918',
      timestamp: formatRelativeDateTime(0, '16:45:12'),
      actorName: 'Aarav Mehta',
      actorType: 'User',
      action: 'Approval requested',
      module: 'Approval Center',
      relatedEntityId: 'APP-2026-101 / PO-2026-0501',
      description:
        'Routed draft purchase order PO-2026-0501 (₹11,25,600) to the Approval Center for VP sign-off.',
      status: 'Pending',
      previousValue: 'PO Status: Draft',
      newValue: 'PO Status: Awaiting Approval',
      metadata: {
        department: 'AI Research & ML',
        approverQueue: 'VP Procurement',
        amountINR: '₹11,25,600',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-917',
      timestamp: formatRelativeDateTime(0, '16:38:04'),
      actorName: 'Procurement Agent',
      actorType: 'Procurement Agent',
      action: 'Draft purchase order generated',
      module: 'Purchase Orders',
      relatedEntityId: 'PO-2026-0501',
      description:
        'Generated draft PO-2026-0501 for 10x AI Compute Workstations using recommended quote QT-2026-901.',
      status: 'Success',
      previousValue: 'Request PR-2026-1042 Approved Quote',
      newValue: 'Draft PO-2026-0501 Created',
      metadata: {
        workflowId: 'WF-2026-084',
        vendor: 'Zenith Enterprise Hardware',
        latencyMs: 640,
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-916',
      timestamp: formatRelativeDateTime(0, '15:52:40'),
      actorName: 'Compliance Agent',
      actorType: 'Compliance Agent',
      action: 'Compliance document flagged',
      module: 'Compliance',
      relatedEntityId: 'DOC-304 / VND-006',
      description:
        'Flagged expired Business Registration Certificate for Vanguard Security Solutions during PR-2026-1038 check.',
      status: 'Warning',
      previousValue: 'Document Status: Verified',
      newValue: 'Document Status: Expired (2026-11-15)',
      metadata: {
        policyRule: 'POL-105 & POL-106',
        severity: 'Critical Compliance Risk',
      },
      errorDetails:
        'Business incorporation proof expired on 2026-11-15; restricted cybersecurity hardware requires CISO clearance.',
    },
    {
      eventId: 'EVT-2026-915',
      timestamp: formatRelativeDateTime(0, '14:25:19'),
      actorName: 'Finance Agent',
      actorType: 'Finance Agent',
      action: 'Quotation price mismatch detected',
      module: 'Quotations',
      relatedEntityId: 'QT-2026-903',
      description:
        'Detected ₹1,450 arithmetic discrepancy, missing GST split, and omitted payment terms on Apex Global quote.',
      status: 'Warning',
      previousValue: 'Quote State: Pending Review',
      newValue: 'Quote State: Flagged',
      metadata: {
        vendor: 'Apex Global Supply Co.',
        varianceDetected: '$1,450 / Missing Tax',
      },
      errorDetails:
        'Line items + shipping (40,700) did not match stated quote total (42,150); validity expired 2026-11-30.',
    },
    {
      eventId: 'EVT-2026-914',
      timestamp: formatRelativeDateTime(0, '13:18:05'),
      actorName: 'Vendor Research Agent',
      actorType: 'Vendor Research Agent',
      action: 'Agent retry completed',
      module: 'AI Workspace',
      relatedEntityId: 'WF-2026-083 / VND-002',
      description:
        'Recovered quote lookup for CloudScale Systems Inc. via verified uploaded PDF proposal QT-2026-904.',
      status: 'Success',
      previousValue: 'Retry Attempt 1 (API 503)',
      newValue: 'Recovered via PDF Quote QT-2026-904',
      metadata: {
        retryCount: 2,
        fallbackSource: 'CloudScale_Cisco9300.pdf',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-913',
      timestamp: formatRelativeDateTime(0, '13:17:42'),
      actorName: 'Vendor Research Agent',
      actorType: 'Vendor Research Agent',
      action: 'Vendor API request failed',
      module: 'Vendors',
      relatedEntityId: 'VND-002',
      description:
        'Automated supplier pricing endpoint timed out while polling CloudScale Systems live catalog API.',
      status: 'Failed',
      previousValue: 'Live Catalog Poll Initiated',
      newValue: 'Fallback Retry Scheduled',
      metadata: {
        endpoint: 'cloudscalesys.io/partner-pricing (simulated)',
        httpStatus: 503,
      },
      errorDetails: 'HTTP 503 Service Unavailable after 4000ms timeout; automatic fallback recovery triggered.',
    },
    {
      eventId: 'EVT-2026-912',
      timestamp: formatRelativeDateTime(0, '11:40:00'),
      actorName: 'Finance Agent',
      actorType: 'Finance Agent',
      action: 'Finance validation completed',
      module: 'Finance',
      relatedEntityId: 'FIN-REV-101 / PR-2026-1042',
      description:
        'Validated ₹11,25,600 landed cost against AI Research & ML remaining Q4 budget (₹15,50,000 available).',
      status: 'Success',
      previousValue: 'Budget Check: Pending',
      newValue: 'Budget Check: Within Budget',
      metadata: {
        department: 'AI Research & ML',
        postApprovalUtilization: '90.6%',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-911',
      timestamp: formatRelativeDateTime(0, '10:05:33'),
      actorName: 'Dr. Priya Nair',
      actorType: 'User',
      action: 'Purchase request created',
      module: 'Purchase Requests',
      relatedEntityId: 'PR-2026-1042',
      description: 'Submitted new requisition for 10x AI Compute Workstations (Dual RTX 4090) for ML cluster.',
      status: 'Success',
      previousValue: 'None',
      newValue: 'PR-2026-1042 (Pending)',
      metadata: {
        department: 'AI Research & ML',
        quantity: 10,
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-910',
      timestamp: formatRelativeDateTime(1, '17:20:15'),
      actorName: 'Procurement Agent',
      actorType: 'Procurement Agent',
      action: 'AI workflow started',
      module: 'AI Workspace',
      relatedEntityId: 'WF-2026-084',
      description: 'Orchestrated 4-node multi-agent evaluation pipeline for PR-2026-1042.',
      status: 'Success',
      previousValue: 'Pipeline Idle',
      newValue: 'Workflow WF-2026-084 Active',
      metadata: {
        nodesTriggered: 'Inventory -> Vendor Research -> Finance -> Compliance',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-909',
      timestamp: formatRelativeDateTime(1, '16:12:48'),
      actorName: 'Sanya Kapoor',
      actorType: 'User',
      action: 'Quotation uploaded',
      module: 'Quotations',
      relatedEntityId: 'QT-2026-906',
      description: 'Uploaded PrecisionLab_OSC1000.pdf from Precision Lab Instruments for PR-2026-1040.',
      status: 'Success',
      previousValue: '0 Quotations for PR-2026-1040',
      newValue: 'QT-2026-906 (Pending Verification)',
      metadata: {
        fileName: 'PrecisionLab_OSC1000.pdf',
        fileSizeKb: 618,
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-908',
      timestamp: formatRelativeDateTime(1, '14:30:10'),
      actorName: 'Procurement Agent',
      actorType: 'Procurement Agent',
      action: 'Inventory availability checked',
      module: 'Inventory',
      relatedEntityId: 'PR-2026-1039 / INV-309',
      description: 'Allocated 25 Ergonomic Task Chairs directly from BLR-DC-01 surplus stock, avoiding external PO spend.',
      status: 'Success',
      previousValue: 'Stock Available: 34 units',
      newValue: 'Reserved: 25 units for PR-2026-1039',
      metadata: {
        warehouse: 'BLR-DC-01',
        costSavings: '₹3,12,500 avoided',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-907',
      timestamp: formatRelativeDateTime(1, '11:05:22'),
      actorName: 'Meera Iyer',
      actorType: 'User',
      action: 'Purchase order approved',
      module: 'Approval Center',
      relatedEntityId: 'PO-2026-0502',
      description: 'Authorized PO-2026-0502 for CloudScale Systems Inc. (Cisco Catalyst 9300 Switches, ₹8,42,400).',
      status: 'Success',
      previousValue: 'Status: Awaiting Approval',
      newValue: 'Status: Approved',
      metadata: {
        approvalId: 'APP-2026-105',
        paymentTerms: 'Net 45',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-906',
      timestamp: formatRelativeDateTime(2, '15:45:00'),
      actorName: 'Meera Iyer',
      actorType: 'User',
      action: 'Purchase order rejected',
      module: 'Approval Center',
      relatedEntityId: 'PO-2026-0505',
      description:
        'Rejected PO-2026-0505 (Enterprise SIEM Firewall Cluster) due to expired vendor cert and ₹1,45,000 budget shortfall.',
      status: 'Failed',
      previousValue: 'Status: Awaiting Approval',
      newValue: 'Status: Rejected',
      metadata: {
        approvalId: 'APP-2026-106',
        department: 'InfoSec',
      },
      errorDetails: 'Rejected by VP Procurement: Policy POL-105 & POL-106 not satisfied.',
    },
    {
      eventId: 'EVT-2026-905',
      timestamp: formatRelativeDateTime(3, '10:20:00'),
      actorName: 'Aarav Mehta',
      actorType: 'User',
      action: 'Vendor added',
      module: 'Vendors',
      relatedEntityId: 'VND-005',
      description: 'Registered Precision Lab Instruments under R&D Equipment category pending bank mandate verification.',
      status: 'Success',
      previousValue: 'Unregistered',
      newValue: 'VND-005 (Approved — KYC Pending)',
      metadata: {
        category: 'R&D Equipment',
        location: 'Chennai, TN',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-904',
      timestamp: formatRelativeDateTime(4, '06:00:00'),
      actorName: 'ProcurePilot Scheduler',
      actorType: 'System',
      action: 'Nightly compliance certificate scan completed',
      module: 'Compliance',
      relatedEntityId: 'SYS-SCAN-402',
      description: 'Scanned 6 supplier profiles and 8 compliance documents; detected 1 expired registration.',
      status: 'Warning',
      previousValue: 'Last Scan: Prior Day',
      newValue: '1 Expired Certificate Flagged',
      metadata: {
        documentsChecked: 8,
        expiredCount: 1,
      },
      errorDetails: 'Vanguard_BusinessReg_2024.pdf exceeded expiry date (2026-11-15).',
    },
    {
      eventId: 'EVT-2026-903',
      timestamp: formatRelativeDateTime(5, '09:30:18'),
      actorName: 'ProcurePilot System',
      actorType: 'System',
      action: 'Department budget ledger snapshot synced',
      module: 'Finance',
      relatedEntityId: 'SYS-BUDGET-Q4',
      description: 'Synchronized committed spend and headroom baselines across 6 departments in demo ledger.',
      status: 'Success',
      previousValue: 'Snapshot v41',
      newValue: 'Snapshot v42',
      metadata: {
        departmentsSynced: 6,
        totalAllocatedINR: '₹2,00,00,000',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-902',
      timestamp: formatRelativeDateTime(9, '11:15:00'),
      actorName: 'Compliance Agent',
      actorType: 'Compliance Agent',
      action: 'Supplier KYC baseline verified',
      module: 'Compliance',
      relatedEntityId: 'VND-001',
      description: 'Verified Zenith Enterprise Hardware GST certificate, ISO 27001, and Master Vendor Agreement.',
      status: 'Success',
      previousValue: 'Review Due',
      newValue: 'Verified through 2027-09-30',
      metadata: {
        policyRule: 'POL-101 & POL-105',
      },
      errorDetails: null,
    },
    {
      eventId: 'EVT-2026-901',
      timestamp: formatRelativeDateTime(12, '08:45:10'),
      actorName: 'ProcurePilot System',
      actorType: 'System',
      action: 'Demo audit trail initialized',
      module: 'Purchase Orders',
      relatedEntityId: 'SYS-INIT-001',
      description: 'Initialized local browser demonstration event stream for ProcurePilot frontend suite.',
      status: 'Success',
      previousValue: 'None',
      newValue: 'Demo Telemetry Ready',
      metadata: {
        mode: 'Frontend Only Demo',
      },
      errorDetails: null,
    },
  ];

  return raw.map((item) => ({
    ...item,
    dateGroup: getTimelineGroup(item.timestamp),
  }));
}

export function normalizeContextLogs(contextLogs = []) {
  return (contextLogs || []).map((log, idx) => {
    const actorType =
      log.actorType === 'ai'
        ? log.actor?.includes('Compliance')
          ? 'Compliance Agent'
          : log.actor?.includes('Finance')
          ? 'Finance Agent'
          : log.actor?.includes('Vendor')
          ? 'Vendor Research Agent'
          : 'Procurement Agent'
        : log.actorType === 'system'
        ? 'System'
        : 'User';

    const status =
      log.severity === 'warning'
        ? 'Warning'
        : log.severity === 'danger' || log.severity === 'error'
        ? 'Failed'
        : 'Success';

    const timestamp = log.timestamp || formatRelativeDateTime(0, '12:00:00');
    return {
      eventId: log.id || `CTX-${idx + 1}`,
      timestamp,
      dateGroup: getTimelineGroup(timestamp),
      actorName: log.actor || 'Workspace Activity',
      actorType,
      action: log.action || 'Activity recorded',
      module: log.action?.toLowerCase().includes('vendor')
        ? 'Vendors'
        : log.action?.toLowerCase().includes('quotation')
        ? 'Quotations'
        : log.action?.toLowerCase().includes('purchase order')
        ? 'Purchase Orders'
        : log.action?.toLowerCase().includes('agent')
        ? 'AI Workspace'
        : 'Purchase Requests',
      relatedEntityId: log.target || 'N/A',
      description: log.details || log.action || '',
      status,
      previousValue: null,
      newValue: null,
      metadata: { source: 'Live Session Context' },
      errorDetails: null,
    };
  });
}
