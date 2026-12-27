import { createHash } from 'node:crypto';
import type { Db } from './db.js';
import type { Env } from './env.js';
import { ApiError, badRequest, unauthorized } from './errors.js';
import { signToken, type StaffClaims } from './jwt.js';

/**
 * Staff sign-in, end to end:
 *
 *   1. the API asks the database to check the password — `dashboard_login` owns
 *      the bcrypt comparison, the lockout counter and the last_login stamp, so
 *      there is exactly one implementation of "is this password right";
 *   2. the database hands back an opaque session token, which stays inside the
 *      server and is forwarded as `x-dashboard-session` on every privileged
 *      call, so a revoked session stops working immediately;
 *   3. the browser gets a short-lived JWT bearer that names the session id. It
 *      cannot be used against the database directly, and it expires in 15
 *      minutes.
 */
interface LoginPayload {
  ok: boolean;
  error?: string;
  token?: string;
  expires_at?: string;
  user?: {
    id: string;
    username?: string;
    display_name?: string;
    role?: string | { name?: string; permissions?: string[] };
    permissions?: string[];
  };
}

export interface PublicUser {
  id: string;
  username: string;
  name: string;
  role: string | null;
  permissions: string[];
}

function toPublicUser(payload: LoginPayload['user']): PublicUser {
  const role = payload?.role;
  return {
    id: String(payload?.id ?? ''),
    username: String(payload?.username ?? ''),
    name: String(payload?.display_name || payload?.username || ''),
    role: typeof role === 'string' ? role : (role?.name ?? null),
    permissions: payload?.permissions ?? (typeof role === 'object' ? role?.permissions ?? [] : []),
  };
}

export async function login(
  env: Env,
  db: Db,
  input: { username: unknown; password: unknown; remember?: unknown; userAgent?: string }
) {
  const username = String(input.username ?? '').trim();
  const password = String(input.password ?? '');
  if (!username || !password) throw badRequest('Enter your username and password.');

  const result = await db.rpc<LoginPayload>('dashboard_login', {
    p_username: username,
    p_password: password,
    p_remember: Boolean(input.remember),
    p_user_agent: (input.userAgent ?? '').slice(0, 300),
  });

  if (!result?.ok || !result.token) {
    throw new ApiError(401, 'login_failed', result?.error || 'The username or password is incorrect.');
  }

  const user = toPublicUser(result.user);
  const token = signToken(
    { sub: user.id, sid: result.token, username: user.username, name: user.name, role: user.role, permissions: user.permissions },
    env.jwtSecret,
    env.tokenTtlSeconds
  );

  return {
    ok: true,
    token,
    tokenType: 'Bearer',
    expiresIn: env.tokenTtlSeconds,
    sessionExpiresAt: result.expires_at ?? null,
    user,
  };
}

/** Asks the database whether the session behind this token is still alive. */
export async function session(db: Db, claims: StaffClaims) {
  const result = await db.rpc<{ ok: boolean; error?: string; user?: LoginPayload['user']; expires_at?: string }>(
    'dashboard_session',
    {},
    claims.sid
  );
  if (!result?.ok) throw unauthorized(result?.error || 'Your session has expired. Sign in again.');
  return { ok: true, user: toPublicUser(result.user), expiresAt: result.expires_at ?? null };
}

export async function refresh(env: Env, db: Db, claims: StaffClaims) {
  const current = await session(db, claims);
  const user = current.user;
  const token = signToken(
    { sub: user.id, sid: claims.sid, username: user.username, name: user.name, role: user.role, permissions: user.permissions },
    env.jwtSecret,
    env.tokenTtlSeconds
  );
  return { ok: true, token, tokenType: 'Bearer', expiresIn: env.tokenTtlSeconds, sessionExpiresAt: current.expiresAt, user };
}

export async function logout(db: Db, claims: StaffClaims) {
  const tokenHash = createHash('sha256').update(claims.sid).digest('hex');
  await db.patch('dashboard_sessions', { token_hash: `eq.${tokenHash}` }, { revoked_at: new Date().toISOString() });
  return { ok: true };
}

/** True when the signed-in role may touch the database console. */
export function hasPermission(claims: StaffClaims, permission: string): boolean {
  return claims.permissions.includes(permission) || claims.permissions.includes('*');
}
