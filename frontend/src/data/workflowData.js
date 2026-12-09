// Static workflow stage definitions; execution state comes from saved API results.
export const WORKFLOW_STAGES_TEMPLATE = [
  { step: 1, key: 'request_received', title: 'Purchase Request Received', description: 'Load and validate the saved request.', agent: 'Procurement Agent' },
  { step: 2, key: 'inventory_check', title: 'Inventory Check', description: 'Check available stock before external sourcing.', agent: 'Procurement Agent' },
  { step: 3, key: 'vendor_research', title: 'Vendor Research Agent', description: 'Compare supplier quotations and available vendor information.', agent: 'Vendor Research Agent' },
  { step: 4, key: 'finance_check', title: 'Finance Agent', description: 'Validate quoted cost and available budget information.', agent: 'Finance Agent' },
  { step: 5, key: 'compliance_check', title: 'Compliance Agent', description: 'Check relevant policy requirements and evidence.', agent: 'Compliance Agent' },
  { step: 6, key: 'recommendation', title: 'Procurement Recommendation', description: 'Combine findings into a provisional recommendation.', agent: 'Procurement Agent' },
  { step: 7, key: 'draft_po', title: 'Purchase Order', description: 'Prepare an order only after approval.', agent: 'Procurement Agent' },
  { step: 8, key: 'human_approval', title: 'Human Approval', description: 'Wait for a human decision before order creation.', agent: 'Human Manager' },
];
