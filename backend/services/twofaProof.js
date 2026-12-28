import crypto from 'crypto';

// Proof that a Supabase session passed the authenticator step. The password
// alone yields a valid Supabase token (the auth API is public), so the token
// cannot show this by itself. Tied to the token's session_id, which survives
// refreshes, and to the TOTP secret, so re-enrolling voids old proofs.
function sessionId(accessToken) {
  try {
    return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString()).session_id || null;
  } catch {
    return null;
  }
}

// Callers must have verified the access token with Supabase first.
export function signProof(accessToken, userId, totpSecret, key = process.env.SUPABASE_SERVICE_KEY) {
  const sid = sessionId(accessToken);
  if (!sid || !totpSecret || !key) return null;
  return crypto.createHmac('sha256', key).update(`admin-2fa|${userId}|${sid}|${totpSecret}`).digest('base64url');
}

export function checkProof(proof, accessToken, userId, totpSecret, key) {
  const expected = signProof(accessToken, userId, totpSecret, key);
  if (!expected || typeof proof !== 'string' || proof.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(proof), Buffer.from(expected));
}
