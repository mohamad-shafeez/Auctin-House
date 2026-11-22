import { apiFetch, setAccessToken } from './api';

/**
 * Verify the Firebase user with the backend and store the short-lived access
 * token used by REST and Socket.io calls.
 */
export async function syncBackendUser(firebaseUser, extra = {}) {
  const idToken = await firebaseUser.getIdToken(true);
  const response = await apiFetch('/auth/sync', {
    method: 'POST',
    firebaseToken: idToken,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(extra),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Backend authentication failed');
  }

  const data = await response.json();
  if (!data.accessToken || !data.user) {
    throw new Error('Backend returned an invalid authentication response');
  }
  setAccessToken(data.accessToken);
  return data.user;
}
