import { apiRequest } from './apiClient';

const REVIEWER_TOKEN_KEY = 'procurepilot.reviewerToken';

export function getReviewerToken() {
  try {
    return window.sessionStorage.getItem(REVIEWER_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveReviewerToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(REVIEWER_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(REVIEWER_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function clearReviewerToken() {
  saveReviewerToken('');
}

export function reviewerAuthHeaders() {
  const token = getReviewerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function fetchAuthSetup() {
  return apiRequest('/auth/setup');
}

export function fetchCurrentReviewer() {
  const token = getReviewerToken();
  if (!token) return Promise.resolve(null);
  return apiRequest('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function loginReviewer({ email, password }) {
  const session = await apiRequest('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  saveReviewerToken(session.access_token);
  return session;
}

export async function registerReviewer({ email, full_name, password, role = 'procurement_reviewer' }) {
  const session = await apiRequest('/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...reviewerAuthHeaders(),
    },
    body: JSON.stringify({ email, full_name, password, role }),
  });
  saveReviewerToken(session.access_token);
  return session;
}

export async function logoutReviewer() {
  const headers = reviewerAuthHeaders();
  clearReviewerToken();
  if (!headers.Authorization) return;
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      headers,
    });
  } catch {
    // session already cleared locally
  }
}
