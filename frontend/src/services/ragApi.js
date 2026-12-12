import { apiRequest } from './apiClient';
import { getReviewerToken } from './authApi';

const ACCESS_TOKEN_KEY = 'procurepilot.ragAccessToken';

export function getRagAccessToken() {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY)?.trim() || '';
}

export function saveRagAccessToken(token) {
  const normalizedToken = token?.trim() || '';
  if (normalizedToken) window.sessionStorage.setItem(ACCESS_TOKEN_KEY, normalizedToken);
  else window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

function withRagAuthorization(options) {
  const token = getRagAccessToken() || getReviewerToken();
  if (!token) {
    const error = new Error(
      'Sign in as a reviewer or enter a Document API access key to use Knowledge Chat.'
    );
    error.status = 401;
    throw error;
  }
  return {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  };
}

export function fetchRagHealth() {
  return apiRequest('/rag/health', withRagAuthorization({ method: 'GET' }));
}

export function generateRagAnswer(question) {
  return apiRequest('/rag/generate', withRagAuthorization({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: `According to the uploaded procurement documents, answer using only those documents. Quote complete sentences verbatim and place each source label at the end of its sentence: ${question}`,
      top_k: 5,
    }),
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
