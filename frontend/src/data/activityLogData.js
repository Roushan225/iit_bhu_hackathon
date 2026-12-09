// Product labels for activity views. Event records come from real user actions.
export const ACTOR_TYPES = ['User', 'Procurement Agent', 'Vendor Research Agent', 'Finance Agent', 'Compliance Agent', 'System'];
export const EVENT_STATUSES = ['Success', 'Warning', 'Failed', 'Pending'];
export const ACTIVITY_MODULES = ['Purchase Requests', 'Vendors', 'Quotations', 'Inventory', 'AI Workspace', 'Finance', 'Compliance', 'Purchase Orders', 'Approval Center'];
export const AI_MONITORED_AGENTS = [
  { name: 'Procurement Agent', role: 'Workflow coordinator', accent: 'sky' },
  { name: 'Vendor Research Agent', role: 'Quotation analysis', accent: 'teal' },
  { name: 'Finance Agent', role: 'Cost validation', accent: 'navy' },
  { name: 'Compliance Agent', role: 'Policy checks', accent: 'amber' },
];
