import { apiRequest } from './apiClient';

const PENDING_IDEMPOTENCY_KEYS_KEY = 'procurepilot.pendingPurchaseRequestKeys';
const inFlightSubmissions = new Map();
const fallbackPendingKeys = new Map();

async function fingerprintRequest(data) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure browser cryptography is required to submit a purchase request.');
  }
  const serialized = JSON.stringify(data);
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(serialized)
  );
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return { serialized, fingerprint };
}

function createIdempotencyKey() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readPendingKeys() {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(PENDING_IDEMPOTENCY_KEYS_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function getPendingKey(fingerprint) {
  const storedKey = readPendingKeys()[fingerprint];
  return typeof storedKey === 'string' ? storedKey : fallbackPendingKeys.get(fingerprint);
}

function savePendingKey(fingerprint, key) {
  fallbackPendingKeys.set(fingerprint, key);
  try {
    const pending = readPendingKeys();
    delete pending[fingerprint];
    pending[fingerprint] = key;
    const recent = Object.fromEntries(Object.entries(pending).slice(-20));
    window.sessionStorage.setItem(PENDING_IDEMPOTENCY_KEYS_KEY, JSON.stringify(recent));
  } catch {
    // The in-memory fallback still preserves retries while this page stays open.
  }
}

function clearPendingKey(fingerprint, key) {
  if (fallbackPendingKeys.get(fingerprint) === key) fallbackPendingKeys.delete(fingerprint);
  try {
    const pending = readPendingKeys();
    if (pending[fingerprint] === key) {
      delete pending[fingerprint];
      window.sessionStorage.setItem(PENDING_IDEMPOTENCY_KEYS_KEY, JSON.stringify(pending));
    }
  } catch {
    // A completed request should still succeed when session storage is unavailable.
  }
}

async function submitPurchaseRequest(data, fingerprint, serialized) {
  const idempotencyKey = getPendingKey(fingerprint) || createIdempotencyKey();
  savePendingKey(fingerprint, idempotencyKey);
  const response = await apiRequest('/requests', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: serialized,
  });
  clearPendingKey(fingerprint, idempotencyKey);
  return response;
}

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
  const serialized = JSON.stringify(data);
  const existing = inFlightSubmissions.get(serialized);
  if (existing) return existing;

  const submission = fingerprintRequest(data).then(({ fingerprint }) =>
    submitPurchaseRequest(data, fingerprint, serialized)
  );
  inFlightSubmissions.set(serialized, submission);
  submission.then(
    () => { if (inFlightSubmissions.get(serialized) === submission) inFlightSubmissions.delete(serialized); },
    () => { if (inFlightSubmissions.get(serialized) === submission) inFlightSubmissions.delete(serialized); }
  );
  return submission;
}

export function updatePurchaseRequestStatus(id, { status, statusNotes }) {
  return apiRequest(`/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, statusNotes }),
  });
}
