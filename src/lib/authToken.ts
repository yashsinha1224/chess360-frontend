const TOKEN_KEY = process.env.NEXT_PUBLIC_TOKEN_STORAGE_KEY as string;
const REDIRECT_KEY = 'chess_post_login_redirect';
const ERROR_KEY = 'chess_auth_error';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/** Call right before redirecting to Google, so we know where to send the user back to. */
export function setPostLoginRedirect(path: string) {
  sessionStorage.setItem(REDIRECT_KEY, path);
}

/** Read-once: returns the remembered path (or null) and clears it. */
export function consumePostLoginRedirect(): string | null {
  const v = sessionStorage.getItem(REDIRECT_KEY);
  sessionStorage.removeItem(REDIRECT_KEY);
  return v;
}

export function setAuthError(err: string) {
  sessionStorage.setItem(ERROR_KEY, err);
}

export function consumeAuthError(): string | null {
  const v = sessionStorage.getItem(ERROR_KEY);
  sessionStorage.removeItem(ERROR_KEY);
  return v;
}
