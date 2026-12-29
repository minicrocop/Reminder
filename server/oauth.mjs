import { createPublicKey, verify } from 'node:crypto';

const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const APPLE_ISSUER = 'https://appleid.apple.com';

function fail(message, status = 401) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function readList(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function oauthAudiences(env = process.env) {
  return {
    google: readList(env.GOOGLE_CLIENT_IDS || env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
    apple: readList(env.APPLE_CLIENT_IDS || env.EXPO_PUBLIC_APPLE_CLIENT_ID || 'com.reminders.app'),
  };
}

function decodePart(part) {
  return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

function decodeJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3) throw fail('Sign-in token is invalid');
  return {
    header: decodePart(parts[0]),
    payload: decodePart(parts[1]),
    signed: `${parts[0]}.${parts[1]}`,
    signature: Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64'),
  };
}

async function verifyGoogle(idToken, audiences) {
  if (audiences.length === 0) throw fail('Google sign-in is not configured', 503);
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== 'object') throw fail('Google sign-in could not be verified');
  if (!GOOGLE_ISSUERS.has(payload.iss)) throw fail('Google sign-in could not be verified');
  if (!audiences.includes(payload.aud)) throw fail('Google sign-in could not be verified');
  if (payload.email_verified !== true && payload.email_verified !== 'true') {
    throw fail('Google did not confirm that email');
  }
  if (!payload.sub || !payload.email) throw fail('Google sign-in could not be verified');
  if (Number(payload.exp) * 1000 <= Date.now()) throw fail('Google sign-in expired');
  return { subject: String(payload.sub), email: String(payload.email) };
}

let appleKeys = { fetchedAt: 0, keys: [] };

async function appleJwks() {
  if (Date.now() - appleKeys.fetchedAt < 60 * 60 * 1000 && appleKeys.keys.length > 0) return appleKeys.keys;
  const response = await fetch('https://appleid.apple.com/auth/keys');
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !Array.isArray(body.keys)) throw fail('Apple sign-in could not be verified', 503);
  appleKeys = { fetchedAt: Date.now(), keys: body.keys };
  return appleKeys.keys;
}

async function verifyApple(idToken, audiences) {
  if (audiences.length === 0) throw fail('Apple sign-in is not configured', 503);
  const jwt = decodeJwt(idToken);
  if (jwt.header.alg !== 'RS256' || typeof jwt.header.kid !== 'string') throw fail('Apple sign-in could not be verified');
  const keys = await appleJwks();
  const jwk = keys.find((entry) => entry.kid === jwt.header.kid);
  if (!jwk) throw fail('Apple sign-in could not be verified');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  const ok = verify('RSA-SHA256', Buffer.from(jwt.signed), key, jwt.signature);
  if (!ok) throw fail('Apple sign-in could not be verified');
  if (jwt.payload.iss !== APPLE_ISSUER) throw fail('Apple sign-in could not be verified');
  if (!audiences.includes(jwt.payload.aud)) throw fail('Apple sign-in could not be verified');
  if (Number(jwt.payload.exp) * 1000 <= Date.now()) throw fail('Apple sign-in expired');
  if (!jwt.payload.sub) throw fail('Apple sign-in could not be verified');
  return {
    subject: String(jwt.payload.sub),
    email: typeof jwt.payload.email === 'string' ? jwt.payload.email : null,
  };
}

export async function verifyOAuthToken(provider, idToken, audiences = oauthAudiences()) {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8000) {
    throw fail('Sign-in token is invalid');
  }
  if (provider === 'google') return verifyGoogle(idToken, audiences.google);
  if (provider === 'apple') return verifyApple(idToken, audiences.apple);
  throw fail('Choose Google or Apple', 400);
}
