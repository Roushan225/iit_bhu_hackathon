import { apiRequest } from './apiClient';

export function evaluateSavedRequest(requestId, humanApproval = null, options = {}) {
  const { workflowId = null, force = false } = options;
  const body = {};
  if (humanApproval) body.human_approval = humanApproval;
  if (workflowId) body.workflow_id = workflowId;
  if (force) body.force = true;

  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function resumeWorkflow(requestId, payload) {
  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchWorkflowHistory(requestId) {
  const query = requestId ? `?request_id=${encodeURIComponent(requestId)}` : '';
  return apiRequest(`/agents/procurement/workflows${query}`);
}

export function fetchCatalogue() {
  return apiRequest('/vendors/catalogue');
}

export function importCatalogue(csvText, mapping = {}, mode = 'preview') {
  return apiRequest('/vendors/catalogue/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ csv_text: csvText, mapping, mode }),
  });
}

export function confirmOffer(offerId, terms) {
  return apiRequest(`/vendors/catalogue/${encodeURIComponent(offerId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(terms),
  });
}
