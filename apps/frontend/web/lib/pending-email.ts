/**
 * Carries the address from sign-up or login to the verify-email page. Kept in
 * sessionStorage, not the URL, so an email address never lands in hosting
 * access logs. If storage is blocked, the page simply asks for it.
 */
const KEY = "owalter.pendingEmail";

export function rememberPendingEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Storage blocked: the verify page falls back to asking.
  }
}

export function readPendingEmail() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearPendingEmail() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
