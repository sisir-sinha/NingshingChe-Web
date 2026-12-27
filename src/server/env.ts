import { unavailable } from './errors.js';

/**
 * Everything the API needs from the environment. Only two of these are secrets:
 * SUPABASE_SERVICE_ROLE_KEY and AUTH_JWT_SECRET. They are read here and never
 * leave the server — no response, log line or error message contains them.
 */
export interface Env {
  supabaseUrl: string;
  serviceKey: string;
  jwtSecret: string;
  tokenTtlSeconds: number;
  allowedOrigins: string[];
  nodeEnv: string;
}

const DEFAULT_SUPABASE_URL = 'https://slcpvmpsynkqdozvlsii.supabase.co';

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return {
    supabaseUrl: (source.SUPABASE_URL || source.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, ''),
    serviceKey: source.SUPABASE_SERVICE_ROLE_KEY || '',
    jwtSecret: source.AUTH_JWT_SECRET || '',
    tokenTtlSeconds: Number(source.AUTH_TOKEN_TTL_SECONDS || 900),
    allowedOrigins: (source.API_ALLOWED_ORIGINS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    nodeEnv: source.NODE_ENV || 'development',
  };
}

/** Which required variables are absent — names only, never values. */
export function missingEnv(env: Env): string[] {
  const missing: string[] = [];
  if (!env.serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.jwtSecret) missing.push('AUTH_JWT_SECRET');
  return missing;
}

/** Throws 503 with the missing variable names, so a fresh deploy says what to set. */
export function assertConfigured(env: Env, needs: 'data' | 'auth' | 'both' = 'both'): void {
  const missing = missingEnv(env).filter((name) =>
    needs === 'both' ? true : needs === 'data' ? name === 'SUPABASE_SERVICE_ROLE_KEY' : name === 'AUTH_JWT_SECRET'
  );
  if (missing.length) {
    throw unavailable(`The API is not configured yet. Set ${missing.join(' and ')} in the hosting environment.`, {
      missing,
    });
  }
}
