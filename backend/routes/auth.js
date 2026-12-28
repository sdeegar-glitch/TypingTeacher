import express from 'express';
import rateLimit from 'express-rate-limit';
import { supabase } from '../supabaseClient.js';
import { logActivity } from '../activityLog.js';
import { verifyTotp, createPendingLogin, peekPendingLogin, consumePendingLogin } from '../twofa.js';
import { signProof } from '../services/twofaProof.js';
import { attachReferral } from '../services/referrals.js';
import { verifyTurnstile } from '../services/turnstile.js';

const router = express.Router();

const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_THRESHOLD = 5;

// Real per-IP throttling on top of the account-level lockout below — two
// independent layers, since IP-based limits alone miss distributed attempts
// against one account, and account-based limits alone miss credential
// stuffing across many accounts from one IP.
const loginLimiter = rateLimit({
  windowMs: LOCKOUT_WINDOW_MS,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts from this network. Please try again in 15 minutes.' },
});

// Signup had no dedicated limiter at all before this — only the global
// 100/min in index.js, which is loose enough to allow mass fake-account
// creation. This is on top of, not instead of, the Turnstile check below:
// the limiter caps damage from a single IP even if a future Turnstile bypass
// is ever found, and the Turnstile check stops distributed attempts a
// per-IP limiter alone would miss.
const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many accounts created from this network. Please try again later.' },
});

// Shared by /signup and /login. No-ops (lets the request through) until
// TURNSTILE_SECRET_KEY is configured — see services/turnstile.js.
async function requireTurnstile(req, res, next) {
  const result = await verifyTurnstile(req.body?.turnstileToken, req.ip);
  if (result.success) return next();
  return res.status(400).json({ error: 'Please complete the verification challenge and try again.' });
}

const twoFaLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification attempts. Please try again in a few minutes.' },
});

async function isAccountLockedOut(email) {
  const since = new Date(Date.now() - LOCKOUT_WINDOW_MS).toISOString();
  const { count } = await supabase
    .from('activity_log')
    .select('*', { count: 'exact', head: true })
    .eq('action', 'login_failed')
    .eq('actor_email', email)
    .gte('created_at', since);
  return (count || 0) >= LOCKOUT_THRESHOLD;
}

router.post('/signup', signupLimiter, requireTurnstile, async (req, res) => {
  const { email, password, name, phone, ref } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  // Normalise the optional phone (digits/+/spaces only, keep it lightweight).
  const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim().slice(0, 20) : null;

  // Use Supabase auth
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { name, phone: cleanPhone },
    email_confirm: true
  });

  if (error) return res.status(400).json({ error: error.message });

  // Insert into our users table. Try with phone; if the column doesn't exist
  // yet (migration not run), fall back to a row without it so signup never breaks.
  //
  // Both attempts' outcomes are logged. This used to swallow the second
  // attempt's error entirely — a real incident (a stale connection silently
  // no-op'ing the write on Render's free tier after idle) meant new accounts
  // got a working login but no `users` row at all, with nothing in the logs
  // to explain it. The auth account still succeeds either way (that's the
  // right tradeoff — a bookkeeping row is not worth blocking signup over),
  // but a persistent failure is now visible instead of silent.
  if (data?.user) {
    const baseRow = { id: data.user.id, email: data.user.email, name: name };
    const { data: insData, error: insErr } = await supabase
      .from('users')
      .insert([{ ...baseRow, phone: cleanPhone }])
      .select('id');

    if (insErr || !insData?.length) {
      const { data: retryData, error: retryErr } = await supabase.from('users').insert([baseRow]).select('id');
      if (retryErr || !retryData?.length) {
        console.error(
          `[signup] users row NOT created for ${data.user.id} (${email}). ` +
          `first attempt: ${insErr?.message || 'no rows returned'}; retry: ${retryErr?.message || 'no rows returned'}`
        );
      }
    }

    // Credit the inviter, if this signup came from a referral link. Deliberately
    // awaited but never allowed to fail the signup — attachReferral swallows its
    // own errors and reports a reason instead.
    if (ref) await attachReferral(data.user.id, ref);
  }

  // Sign the new user in immediately so signup logs them in (createUser does not
  // create a session). Returning accessToken lets the frontend store it like login.
  // refreshToken lets it silently renew that session past the ~1hr access-token
  // expiry instead of forcing a re-login (see POST /auth/refresh below).
  const { data: signInData } = await supabase.auth.signInWithPassword({ email, password });
  res.status(201).json({
    user_id: data?.user?.id,
    email,
    accessToken: signInData?.session?.access_token,
    refreshToken: signInData?.session?.refresh_token,
  });
});

// POST /auth/oauth-sync — called by the frontend right after a Google (OAuth)
// sign-in. Verifies the Supabase access token and makes sure the user has a row
// in our `users` table (OAuth users are created in auth but not in `users`).
router.post('/oauth-sync', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing bearer token' });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: 'Invalid or expired session' });

  const u = data.user;
  const { data: existing } = await supabase
    .from('users')
    .select('id, is_banned')
    .eq('id', u.id)
    .maybeSingle();

  if (existing?.is_banned) return res.status(403).json({ error: 'This account has been banned.' });

  if (!existing) {
    const name =
      u.user_metadata?.name ||
      u.user_metadata?.full_name ||
      (u.email ? u.email.split('@')[0] : 'User');
    const avatar = u.user_metadata?.avatar_url || u.user_metadata?.picture || null;
    // Try to seed the Google photo; fall back if the avatar_url column isn't migrated.
    const { error: insErr } = await supabase.from('users').insert([{ id: u.id, email: u.email, name, avatar_url: avatar }]);
    if (insErr) await supabase.from('users').insert([{ id: u.id, email: u.email, name }]);
    // Only on first sync — an existing account signing in again must not be able
    // to re-attribute itself to a new referrer.
    if (req.body?.ref) await attachReferral(u.id, req.body.ref);
    logActivity({ action: 'signup_google', entity: 'auth', actor_email: u.email, ip: req.ip, status: 'success' });
  }

  res.json({ ok: true, user: { id: u.id, email: u.email } });
});

router.post('/login', loginLimiter, requireTurnstile, async (req, res) => {
  const { email, password } = req.body;

  const lockedOut = await isAccountLockedOut(email);
  if (lockedOut) {
    logActivity({ action: 'login_blocked_bruteforce', entity: 'auth', actor_email: email, ip: req.ip, status: 'warning' });
    return res.status(429).json({ error: `Too many failed attempts for this account. Try again in 15 minutes.` });
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Awaited deliberately: the brute-force check on the next request counts
    // these rows, so the write must land before this response returns.
    await logActivity({ action: 'login_failed', entity: 'auth', actor_email: email, ip: req.ip, status: 'error' });
    return res.status(401).json({ error: error.message });
  }

  const { data: profile } = await supabase.from('users').select('is_banned, totp_enabled').eq('id', data.user.id).maybeSingle();
  if (profile?.is_banned) {
    await supabase.auth.admin.signOut(data.session.access_token).catch(() => {});
    logActivity({ action: 'login_blocked_banned', entity: 'auth', actor_email: email, ip: req.ip, status: 'warning' });
    return res.status(403).json({ error: 'This account has been banned.' });
  }

  if (profile?.totp_enabled) {
    // Real session token is withheld until the TOTP code is verified below.
    const pendingToken = createPendingLogin({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      user: data.user,
      email,
    });
    logActivity({ action: 'login_2fa_pending', entity: 'auth', actor_email: email, ip: req.ip });
    return res.json({ requires2FA: true, pendingToken });
  }

  logActivity({ action: 'login_success', entity: 'auth', actor_email: email, ip: req.ip, status: 'success' });
  res.json({ accessToken: data.session?.access_token, refreshToken: data.session?.refresh_token, user: data.user });
});

router.post('/login/2fa', twoFaLimiter, async (req, res) => {
  const { pendingToken, code } = req.body;
  if (!pendingToken || !code) return res.status(400).json({ error: 'pendingToken and code are required' });

  const entry = peekPendingLogin(pendingToken);
  if (!entry) return res.status(401).json({ error: 'This login attempt expired. Please log in again.' });

  const { data: profile } = await supabase.from('users').select('totp_secret').eq('id', entry.user.id).maybeSingle();
  if (!profile?.totp_secret || !verifyTotp(code, profile.totp_secret)) {
    logActivity({ action: 'login_2fa_failed', entity: 'auth', actor_email: entry.email, ip: req.ip, status: 'error' });
    return res.status(401).json({ error: 'Invalid authentication code.' });
  }

  consumePendingLogin(pendingToken);
  logActivity({ action: 'login_success', entity: 'auth', actor_email: entry.email, ip: req.ip, status: 'success', meta: { via: '2fa' } });
  const twoFaProof = signProof(entry.accessToken, entry.user.id, profile.totp_secret);
  res.json({ accessToken: entry.accessToken, refreshToken: entry.refreshToken, user: entry.user, twoFaProof });
});

// POST /auth/refresh - exchange a refresh token for a new access token, so the
// frontend can keep a session alive past the ~1hr access-token expiry without
// asking the user to log in again. Supabase rotates the refresh token on every
// use (the old one is invalidated), so the caller must store the new pair.
const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many refresh attempts.' },
});

router.post('/refresh', refreshLimiter, async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken || typeof refreshToken !== 'string') {
    return res.status(400).json({ error: 'refreshToken is required' });
  }

  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data?.session) {
    // Expected and unremarkable when the refresh token itself has expired or was
    // already rotated by a previous call — the frontend falls back to logging
    // the user out, so this is not logged as a security event.
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }

  // A ban has to end sessions that are already signed in, not only block login.
  const { data: profile } = await supabase.from('users').select('is_banned').eq('id', data.session.user.id).maybeSingle();
  if (profile?.is_banned) {
    await supabase.auth.admin.signOut(data.session.access_token).catch(() => {});
    return res.status(401).json({ error: 'This account has been banned.' });
  }

  res.json({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  });
});

// POST /auth/logout - revoke the caller's session on the server so a copied
// token stops working, not just disappears from this browser.
router.post('/logout', async (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (token) await supabase.auth.admin.signOut(token).catch(() => {});
  res.json({ ok: true });
});

export default router;
