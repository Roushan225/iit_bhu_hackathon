import { apiRequest } from './apiClient';

export function fetchPurchaseRequests({ status, search } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'All') params.set('status', status);
  if (search && search.trim()) params.set('search', search.trim());

  const queryString = params.toString();
  return apiRequest(`/requests${queryString ? `?${queryString}` : ''}`);
}

export function fetchPurchaseRequestById(id) {
  return apiRequest(`/requests/${encodeURIComponent(id)}`);
}

export function createPurchaseRequest(data) {
  return apiRequest('/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updatePurchaseRequestStatus(id, { status, statusNotes }) {
  return apiRequest(`/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, statusNotes }),
  });
}
