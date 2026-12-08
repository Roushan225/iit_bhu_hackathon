import { apiRequest } from './apiClient';

export function evaluateSavedRequest(requestId, humanApproval = null) {
  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(humanApproval ? { human_approval: humanApproval } : {}),
  });
}

export function fetchWorkflowHistory(requestId) {
  const query = requestId ? `?request_id=${encodeURIComponent(requestId)}` : '';
  return apiRequest(`/agents/procurement/workflows${query}`);
}
