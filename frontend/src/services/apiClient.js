export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export async function apiRequest(path, options = {}) {
  const read = !options.method || options.method === 'GET';
  const timeout = read ? 30000 : 120000;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: options.signal || AbortSignal.timeout(timeout),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw new Error(read ? 'The server took too long to respond. Refresh to retry.'
        : 'The server has not confirmed the result. Refresh the saved records before retrying.');
    }
    throw err;
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.detail;
    const detailMessage = Array.isArray(detail)
      ? detail.map((item) => [item.loc?.slice(1).join('.'), item.msg].filter(Boolean).join(' — ')).join('; ')
      : detail;
    const error = new Error(
      payload?.message || detailMessage || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.fieldErrors = payload?.errors || (Array.isArray(detail) ? detail.map((item) => ({ field: item.loc?.[1], message: item.msg })) : []);
    throw error;
  }

  if (payload === null && response.status !== 204) {
    throw new Error('The server returned an unexpected response. Check the API connection.');
  }
  return payload;
}
