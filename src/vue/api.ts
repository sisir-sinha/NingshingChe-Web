import type {
  ArticleDetail, ArticleList, AuthorProfile, Book, Comment, ForumPayload, HomePayload,
  LoginResponse, StaffUser, Topic, Track,
} from './types';

/**
 * The browser's only door to the database. There is no Supabase key in this
 * bundle: every read and write goes through /api, which holds the service key
 * on the server and checks the bearer token before it touches a row.
 */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly code = 'error') {
    super(message);
    this.name = 'ApiError';
  }
}

const TOKEN_KEY = 'nc.staff.token';
let token: string | null = null;
try {
  token = localStorage.getItem(TOKEN_KEY);
} catch {
  token = null;
}

export function staffToken(): string | null {
  return token;
}

export function setStaffToken(value: string | null): void {
  token = value;
  try {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode: the token lives in memory for this tab only */
  }
}

type Query = Record<string, string | number | undefined | null>;

function url(path: string, params?: Query): string {
  const target = new URL(`${BASE}${path}`, location.origin);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    target.searchParams.set(key, String(value));
  }
  return target.pathname + target.search;
}

async function request<T>(method: 'GET' | 'POST', path: string, options: { params?: Query; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.auth || path.startsWith('/api/admin')) {
    if (!token) throw new ApiError(401, 'Sign in to the dashboard to use this.', 'unauthorized');
    headers.authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url(path, options.params), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'The server could not be reached. Check your connection.', 'network');
  }

  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string; code?: string } }
    | null;

  if (!response.ok) {
    const message = payload?.error?.message || `Request failed (${response.status}).`;
    if (response.status === 401) setStaffToken(null);
    throw new ApiError(response.status, message, payload?.error?.code || 'error');
  }
  return payload as T;
}

export const get = <T>(path: string, params?: Query) => request<T>('GET', path, { params });
export const post = <T>(path: string, body?: unknown, options: { auth?: boolean } = {}) =>
  request<T>('POST', path, { body, ...options });

export const api = {
  home: () => get<HomePayload>('/api/public/home'),
  articles: (params: { category?: string; tag?: string; author?: string; q?: string; page?: number; limit?: number }) =>
    get<ArticleList>('/api/public/articles', params),
  article: (slug: string) => get<ArticleDetail>(`/api/public/article/${encodeURIComponent(slug)}`),
  authors: () => get<AuthorProfile[]>('/api/public/authors'),
  books: () => get<Book[]>('/api/public/books'),
  music: (limit = 100) => get<Track[]>('/api/public/music', { limit }),
  forum: () => get<ForumPayload>('/api/public/forum'),
  topic: (id: string) => get<Topic>(`/api/public/topic/${encodeURIComponent(id)}`),
  comments: (blogId: string) => get<Comment[]>('/api/public/comments', { blogId }),

  schema: () => get<{ tables: { name: string; rows: number }[] } & Record<string, unknown>>('/api/admin/schema'),
  adminRows: (table: string, params: { limit?: number; offset?: number; search?: string; order?: string; dir?: string; filters?: Record<string, unknown> } = {}) =>
    get<{ rows: Record<string, unknown>[]; columns: { name: string; type: string }[]; total: number; read_only: boolean }>('/api/admin/rows', {
      table,
      ...params,
      filters: params.filters ? JSON.stringify(params.filters) : undefined,
    }),
  write: (table: string, action: 'insert' | 'update' | 'delete', rows: { key?: Record<string, unknown>; values?: Record<string, unknown> }[]) =>
    post<{ summary: { ok: number; failed: number; total: number }; results: unknown[] }>('/api/admin/rows', { table, action, rows }),
  audit: () => get<Record<string, unknown>[]>('/api/admin/audit'),
  login: (username: string, password: string, remember = false) =>
    post<LoginResponse>('/api/auth/login', { username, password, remember }),
  me: () => get<{ ok: boolean; user: StaffUser; expiresAt: string | null }>('/api/auth/me'),
  logout: () => post<{ ok: boolean }>('/api/auth/logout'),
  refresh: () => post<LoginResponse>('/api/auth/refresh'),
};
