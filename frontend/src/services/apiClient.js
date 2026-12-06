export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.detail;
    const detailMessage = Array.isArray(detail)
      ? detail.map((item) => item?.msg).filter(Boolean).join('; ')
      : detail;
    const error = new Error(
      payload?.message || detailMessage || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.fieldErrors = payload?.errors || [];
    throw error;
  }

  return payload;
}
