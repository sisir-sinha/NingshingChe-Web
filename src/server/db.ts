import { ApiError, badRequest } from './errors.js';
import type { Env } from './env.js';

/**
 * The only place the service-role key is used.
 *
 * PostgREST is reached directly rather than through supabase-js: one fetch, no
 * client library on the server, and no chance of a key ending up in an error
 * object that gets serialised back to the browser.
 */
export interface SelectOptions {
  select?: string;
  filters?: Record<string, string>;
  order?: string;
  limit?: number;
  offset?: number;
  count?: boolean;
  /** Forwarded so the database can check the dashboard session itself. */
  session?: string;
}

export interface DbResult<T> {
  rows: T[];
  total: number | null;
}

export class Db {
  constructor(private readonly env: Env) {}

  private headers(session?: string, extra: Record<string, string> = {}): Record<string, string> {
    return {
      apikey: this.env.serviceKey,
      Authorization: `Bearer ${this.env.serviceKey}`,
      Accept: 'application/json',
      'Accept-Profile': 'public',
      ...(session ? { 'x-dashboard-session': session } : {}),
      ...extra,
    };
  }

  async select<T = Record<string, unknown>>(table: string, options: SelectOptions = {}): Promise<DbResult<T>> {
    const params = new URLSearchParams();
    params.set('select', options.select || '*');
    for (const [key, value] of Object.entries(options.filters || {})) {
      if (value !== undefined && value !== null && value !== '') params.set(key, value);
    }
    if (options.order) params.set('order', options.order);
    if (options.limit !== undefined) params.set('limit', String(options.limit));
    if (options.offset !== undefined) params.set('offset', String(options.offset));

    const response = await fetch(`${this.env.supabaseUrl}/rest/v1/${encodeURIComponent(table)}?${params}`, {
      headers: this.headers(options.session, options.count ? { Prefer: 'count=exact' } : {}),
    });
    if (!response.ok) throw await this.failure(response, table);
    const rows = (await response.json()) as T[];
    const range = response.headers.get('content-range');
    const total = range && range.includes('/') ? Number(range.split('/')[1]) : null;
    return { rows, total: Number.isFinite(total) ? (total as number) : null };
  }

  async rpc<T = unknown>(name: string, args: Record<string, unknown> = {}, session?: string): Promise<T> {
    const response = await fetch(`${this.env.supabaseUrl}/rest/v1/rpc/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: this.headers(session, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify(args),
    });
    if (!response.ok) throw await this.failure(response, name);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  async patch(table: string, filters: Record<string, string>, values: Record<string, unknown>): Promise<void> {
    const params = new URLSearchParams(filters);
    const response = await fetch(`${this.env.supabaseUrl}/rest/v1/${encodeURIComponent(table)}?${params}`, {
      method: 'PATCH',
      headers: this.headers(undefined, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify(values),
    });
    if (!response.ok) throw await this.failure(response, table);
  }

  private async failure(response: Response, subject: string): Promise<ApiError> {
    let message = `The database refused ${subject} (${response.status}).`;
    let code = 'database_error';
    try {
      const body = (await response.json()) as { message?: string; code?: string; details?: string };
      if (body?.message) message = body.message;
      if (body?.code) code = body.code;
    } catch {
      /* a non-JSON error body is not worth guessing about */
    }
    if (response.status === 404) throw badRequest(`There is no ${subject} to read.`);
    return new ApiError(response.status >= 500 ? 502 : response.status, code, message);
  }
}
