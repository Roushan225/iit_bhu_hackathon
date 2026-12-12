import { apiRequest } from './apiClient';

export function fetchRagHealth() {
  return apiRequest('/rag/health', { method: 'GET' });
}

export function generateRagAnswer(question) {
  return apiRequest('/rag/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: `In the uploaded documents: ${question}`,
      top_k: 5,
    }),
  });
}

export function ingestRagDocument(file) {
  const formData = new FormData();
  formData.append('file', file);

  return apiRequest('/rag/ingest', {
    method: 'POST',
    body: formData,
  });
}
