import { createHmac, timingSafeEqual } from 'node:crypto';
import { unauthorized } from './errors.js';

/**
 * HS256 JWTs, hand-rolled on node:crypto so the API has no auth dependency to
 * keep patched. The token is the bearer the browser holds; it carries the
 * dashboard session id, which the database still checks on every call.
 */
export interface StaffClaims {
  sub: string;
  sid: string;
  username: string;
  name: string;
  role: string | null;
  permissions: string[];
  iat: number;
  exp: number;
  iss: string;
}

const ISSUER = 'ningshingche-api';

const b64url = (input: Buffer | string): string =>
  Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const fromB64url = (input: string): Buffer =>
  Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function signature(signingInput: string, secret: string): string {
  return b64url(createHmac('sha256', secret).update(signingInput).digest());
}

export function signToken(
  payload: Omit<StaffClaims, 'iat' | 'exp' | 'iss'>,
  secret: string,
  ttlSeconds: number,
  now = Math.floor(Date.now() / 1000)
): string {
  if (!secret) throw unauthorized('The API cannot sign tokens.');
  const claims: StaffClaims = { ...payload, iat: now, exp: now + Math.max(60, ttlSeconds), iss: ISSUER };
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(claims));
  const signingInput = `${header}.${body}`;
  return `${signingInput}.${signature(signingInput, secret)}`;
}

export function verifyToken(token: string, secret: string, now = Math.floor(Date.now() / 1000)): StaffClaims {
  if (!token || !secret) throw unauthorized();
  const parts = token.split('.');
  if (parts.length !== 3) throw unauthorized('That token is malformed.');
  const [header, body, provided] = parts;
  const expected = signature(`${header}.${body}`, secret);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw unauthorized('That token is not valid.');

  let claims: StaffClaims;
  try {
    const parsed = JSON.parse(fromB64url(body).toString('utf8')) as StaffClaims;
    claims = parsed;
  } catch {
    throw unauthorized('That token is malformed.');
  }
  if (claims.iss !== ISSUER) throw unauthorized('That token was not issued here.');
  if (!claims.exp || claims.exp <= now) throw unauthorized('Your session has expired. Sign in again.');
  if (!claims.sid) throw unauthorized('That token carries no session.');
  return claims;
}

/** Reads `Authorization: Bearer <token>` (also accepts the raw token). */
export function bearerToken(headers: Record<string, string | undefined>): string {
  const raw = headers.authorization || headers.Authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : '';
}
