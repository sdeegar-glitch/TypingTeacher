// The admin session, kept apart from the public site's keys so signing in or
// out of one does not touch the other. Access tokens last about an hour;
// adminFetch renews them with the refresh token and reports a session that can
// no longer be renewed.
const API = import.meta.env.VITE_API_URL || 'https://api.fasttypinglab.com';
const ACCESS_KEY = 'adminToken';
const REFRESH_KEY = 'adminRefreshToken';
const PROOF_KEY = 'adminTwoFaProof';
const MARGIN_MS = 10 * 60 * 1000;

export const SESSION_ENDED_EVENT = 'admin-session-ended';

export const getAdminToken = () => localStorage.getItem(ACCESS_KEY);

// Shows the API that this session passed the authenticator step.
export const storeProof = (proof?: string) => {
  if (proof) localStorage.setItem(PROOF_KEY, proof);
  else localStorage.removeItem(PROOF_KEY);
};
export const getProof = () => localStorage.getItem(PROOF_KEY);

export function storeSession(accessToken: string, refreshToken?: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_KEY);
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(PROOF_KEY);
}

function expiresSoon(token: string) {
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof exp === 'number' && exp * 1000 - Date.now() <= MARGIN_MS;
  } catch {
    return false;
  }
}

type RefreshResult = 'renewed' | 'expired' | 'unavailable';
let pending: Promise<RefreshResult> | null = null;

async function doRefresh(): Promise<RefreshResult> {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return 'expired';
  try {
    const res = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (res.ok) {
      const data = await res.json();
      storeSession(data.accessToken, data.refreshToken);
      return 'renewed';
    }
    if (res.status !== 400 && res.status !== 401) return 'unavailable';
    // The refresh token is single-use: another tab may have just renewed.
    return localStorage.getItem(REFRESH_KEY) !== refreshToken && getAdminToken() ? 'renewed' : 'expired';
  } catch {
    return 'unavailable';
  }
}

// One refresh at a time, shared by every request that needs it.
function refresh() {
  pending ??= doRefresh().finally(() => { pending = null; });
  return pending;
}

function endSession() {
  clearSession();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers);
    const token = getAdminToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const proof = getProof();
    if (proof) headers.set('X-Admin-2FA', proof);
    return fetch(`${API}${path}`, { ...init, headers });
  };

  const token = getAdminToken();
  if (token && expiresSoon(token)) await refresh();

  let res = await send();
  if (res.status !== 401) return res;

  const result = await refresh();
  if (result === 'renewed') res = await send();
  if (result === 'expired' || (result === 'renewed' && res.status === 401)) endSession();
  return res;
}
