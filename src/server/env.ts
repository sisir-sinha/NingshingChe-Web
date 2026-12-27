import { unavailable } from './errors.js';

/**
 * Everything the API needs from the environment. Only two of these are secrets:
 * SUPABASE_SERVICE_ROLE_KEY and AUTH_JWT_SECRET. They are read here and never
 * leave the server — no response, log line or error message contains them.
 */
export interface Env {
  supabaseUrl: string;
  /** Service role: bypasses row-level security. Never leaves the server. */
  serviceKey: string;
  /**
   * Publishable (anon) key. Public by design — it can only do what the
   * database's row-level security allows — and it is what public reads use when
   * no service key is configured, so a deploy can serve the site before the
   * secrets are in place.
   */
  publicKey: string;
  jwtSecret: string;
  tokenTtlSeconds: number;
  allowedOrigins: string[];
  nodeEnv: string;
}

const DEFAULT_SUPABASE_URL = 'https://slcpvmpsynkqdozvlsii.supabase.co';
const DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_jqJACnQHmCMcGjt0kG6Sug_ddknIbAA';

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return {
    supabaseUrl: (source.SUPABASE_URL || source.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, ''),
    serviceKey: source.SUPABASE_SERVICE_ROLE_KEY || '',
    publicKey: source.SUPABASE_PUBLISHABLE_KEY || DEFAULT_PUBLISHABLE_KEY,
    jwtSecret: source.AUTH_JWT_SECRET || '',
    tokenTtlSeconds: Number(source.AUTH_TOKEN_TTL_SECONDS || 900),
    allowedOrigins: (source.API_ALLOWED_ORIGINS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    nodeEnv: source.NODE_ENV || 'development',
  };
}

/**
 * The key a read uses. The service key when it exists — public filters are then
 * enforced by our own query building — otherwise the publishable key, where
 * row-level security is the gate.
 */
export function readKey(env: Env): string {
  return env.serviceKey || env.publicKey;
}

/** Which staff secrets are absent — names only, never values. */
export function missingEnv(env: Env): string[] {
  const missing: string[] = [];
  if (!env.serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.jwtSecret) missing.push('AUTH_JWT_SECRET');
  return missing;
}

/** Throws 503 with the missing variable names, so a fresh deploy says what to set. */
export function assertConfigured(env: Env, needs: 'data' | 'auth' | 'both' = 'both'): void {
  // Reads need a key of some kind; staff routes need the two secrets.
  const missing =
    needs === 'data'
      ? readKey(env)
        ? []
        : ['SUPABASE_SERVICE_ROLE_KEY or SUPABASE_PUBLISHABLE_KEY']
      : missingEnv(env).filter((name) => (needs === 'both' ? true : name === 'AUTH_JWT_SECRET'));
  if (missing.length) {
    throw unavailable(`The API is not configured yet. Set ${missing.join(' and ')} in the hosting environment.`, {
      missing,
    });
  }
}
