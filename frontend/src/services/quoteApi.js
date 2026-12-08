import { apiRequest } from './apiClient';

export function fetchQuotes({ requestId } = {}) {
  const query = requestId ? `?request_id=${encodeURIComponent(requestId)}` : '';
  return apiRequest(`/quotes${query}`);
}

export function createQuote(data) {
  return apiRequest('/quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateQuoteStatus(id, status) {
  return apiRequest(`/quotes/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}
