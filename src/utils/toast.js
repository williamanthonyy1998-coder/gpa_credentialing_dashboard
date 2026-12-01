/** Dispatch a lightweight in-app feedback message without coupling pages to UI state. */
export function showToast(message, tone = 'success') {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent('gpa:toast', {
    detail: { message: String(message), tone }
  }));
}
