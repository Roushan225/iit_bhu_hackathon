import { apiRequest } from './apiClient';

export function fetchInventory() {
  return apiRequest('/inventory');
}

export function saveInventoryItem(sku, data) {
  return apiRequest(`/inventory/${encodeURIComponent(sku)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function deleteInventoryItem(sku) {
  return apiRequest(`/inventory/${encodeURIComponent(sku)}`, { method: 'DELETE' });
}
