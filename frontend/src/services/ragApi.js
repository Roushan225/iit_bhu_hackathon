import { apiRequest } from './apiClient';

const ACCESS_TOKEN_KEY = 'procurepilot.ragAccessToken';

export function getRagAccessToken() {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY) || '';
}

export function saveRagAccessToken(token) {
  if (token) window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  else window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

function withRagAuthorization(options) {
  const token = getRagAccessToken();
  if (!token) return options;
  return {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  };
}

export function generateRagAnswer(question) {
  return apiRequest('/rag/generate', withRagAuthorization({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, top_k: 5 }),
  }));
}

export function ingestRagDocument(file) {
  const formData = new FormData();
  formData.append('file', file);

  return apiRequest('/rag/ingest', withRagAuthorization({
    method: 'POST',
    body: formData,
  }));
}
