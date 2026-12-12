import { API_BASE_URL, apiRequest } from './apiClient';
import { reviewerAuthHeaders } from './authApi';

export function evaluateSavedRequest(requestId, humanApproval = null, options = {}) {
  const { workflowId = null, force = false } = options;
  const body = {};
  if (humanApproval) body.human_approval = humanApproval;
  if (workflowId) body.workflow_id = workflowId;
  if (force) body.force = true;

  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function consumeSseStream(path, body, onEvent) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000),
  });

  if (!response.ok || !response.body) {
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = await response.json();
      message = payload?.detail || payload?.message || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResponse = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';

    for (const frame of frames) {
      const line = frame
        .split('\n')
        .find((entry) => entry.startsWith('data: '));
      if (!line) continue;
      const event = JSON.parse(line.slice(6));
      if (event.type === 'error') {
        throw new Error(event.detail || 'Procurement evaluation failed');
      }
      if (event.type === 'complete') {
        finalResponse = event.response;
      } else if (onEvent) {
        onEvent(event);
      }
    }
  }

  if (!finalResponse) {
    throw new Error('The workflow stream closed before returning a final evaluation.');
  }
  return finalResponse;
}

export function streamEvaluateSavedRequest(requestId, humanApproval = null, options = {}, onEvent) {
  const { workflowId = null, force = false } = options;
  const body = {};
  if (humanApproval) body.human_approval = humanApproval;
  if (workflowId) body.workflow_id = workflowId;
  if (force) body.force = true;

  return consumeSseStream(
    `/agents/procurement/requests/${encodeURIComponent(requestId)}/evaluate-stream`,
    body,
    onEvent
  );
}

export function reviewSavedWorkflow(requestId, { decision, workflowId, notes = '' }) {
  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...reviewerAuthHeaders(),
    },
    body: JSON.stringify({
      decision,
      workflow_id: workflowId,
      notes,
    }),
  });
}

export function resumeWorkflow(requestId, payload) {
  return apiRequest(`/agents/procurement/requests/${encodeURIComponent(requestId)}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function streamResumeWorkflow(requestId, payload, onEvent) {
  return consumeSseStream(
    `/agents/procurement/requests/${encodeURIComponent(requestId)}/resume-stream`,
    payload,
    onEvent
  );
}

export function sendIntakeChat(messages, draft = {}) {
  return apiRequest('/agents/procurement/intake-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, draft }),
  });
}

export function streamIntakeChat(messages, draft = {}, onEvent) {
  return consumeSseStream(
    '/agents/procurement/intake-chat-stream',
    { messages, draft },
    onEvent
  );
}

export function createVoiceSession() {
  return apiRequest('/voice/session', { method: 'POST' });
}

export function fetchWorkflowHistory(requestId) {
  const query = requestId ? `?request_id=${encodeURIComponent(requestId)}` : '';
  return apiRequest(`/agents/procurement/workflows${query}`);
}

export function fetchCatalogue() {
  return apiRequest('/vendors/catalogue');
}

export function importCatalogue(csvText, mapping = {}, mode = 'preview') {
  return apiRequest('/vendors/catalogue/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ csv_text: csvText, mapping, mode }),
  });
}

export function confirmOffer(offerId, terms) {
  return apiRequest(`/vendors/catalogue/${encodeURIComponent(offerId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(terms),
  });
}
