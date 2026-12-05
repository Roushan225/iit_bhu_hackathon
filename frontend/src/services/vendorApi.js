import { apiRequest } from './apiClient';

export function fetchVendors({ search, category, status } = {}) {
  const params = new URLSearchParams();
  if (search && search.trim()) params.set('search', search.trim());
  if (category && category !== 'All') params.set('category', category);
  if (status && status !== 'All') params.set('status', status);

  const queryString = params.toString();
  return apiRequest(`/vendors${queryString ? `?${queryString}` : ''}`);
}

export function fetchVendorById(id) {
  return apiRequest(`/vendors/${encodeURIComponent(id)}`);
}

export function fetchVendorPerformance(id) {
  return apiRequest(`/vendors/${encodeURIComponent(id)}/performance`);
}

export function createVendor(data) {
  return apiRequest('/vendors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function updateVendor(id, data) {
  return apiRequest(`/vendors/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function deleteVendor(id) {
  return apiRequest(`/vendors/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function updateVendorStatus(id, status) {
  return apiRequest(`/vendors/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}
