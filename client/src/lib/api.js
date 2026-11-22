const ACCESS_TOKEN_KEY = 'auction_house_access_token';
export const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token) {
  if (token) localStorage.setItem(ACCESS_TOKEN_KEY, token);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function clearAccessToken() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
}

/**
 * Fetch a backend endpoint with the short-lived access token. Pass
 * `firebaseToken` only for /auth/sync, which exchanges a Firebase ID token for
 * the backend token.
 */
export async function apiFetch(path, { firebaseToken, ...init } = {}) {
  const headers = new Headers(init.headers || {});
  const token = firebaseToken || getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (response.status === 401 && !firebaseToken) clearAccessToken();
  return response;
}
