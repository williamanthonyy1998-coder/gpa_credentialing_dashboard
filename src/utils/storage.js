/**
 * Safely read JSON values from browser storage. Malformed, unexpected or
 * unavailable storage must never crash the application shell or a routed page.
 */
export function readStoredJson(key, fallback) {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw == null || raw === '') return fallback;

    const value = JSON.parse(raw);
    if (value == null) return fallback;
    if (Array.isArray(fallback)) return Array.isArray(value) ? value : fallback;
    if (fallback && typeof fallback === 'object') {
      return typeof value === 'object' && !Array.isArray(value) ? value : fallback;
    }
    return typeof value === typeof fallback ? value : fallback;
  } catch {
    return fallback;
  }
}

export function readStoredString(key, fallback = '') {
  try {
    if (typeof window === 'undefined') return fallback;
    const value = window.localStorage.getItem(key);
    return typeof value === 'string' ? value : fallback;
  } catch {
    return fallback;
  }
}
