import { login, logout, refresh, session, hasPermission } from './auth.js';
import { Db } from './db.js';
import { readEnv, assertConfigured, type Env } from './env.js';
import { ApiError, badRequest, forbidden, notFound, tooMany, unauthorized } from './errors.js';
import { bearerToken, verifyToken, type StaffClaims } from './jwt.js';
import { getArticle, getTopic, home, listArticles, listAuthors, listBooks, listComments, listForum, listMusic } from './content.js';

export interface ApiRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
  headers: Record<string, string | undefined>;
  ip?: string;
}

export interface ApiResponse {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
}

export interface Ctx {
  env: Env;
  db: Db;
  req: ApiRequest;
  claims?: StaffClaims;
}

interface Route {
  method: 'GET' | 'POST';
  pattern: RegExp;
  auth?: boolean;
  permission?: string;
  handler: (ctx: Ctx, params: string[]) => Promise<{ body: unknown; cache?: number }>;
}

const routes: Route[] = [
  {
    method: 'GET',
    pattern: /^\/api\/health$/,
    handler: async ({ env }) => ({
      body: {
        ok: true,
        // `configured` is about staff features: reads work with the publishable
        // key alone, sign-in and the console need both secrets.
        configured: Boolean(env.serviceKey && env.jwtSecret),
        public_reads: Boolean(env.serviceKey || env.publicKey),
        env: env.nodeEnv,
      },
      cache: 0,
    }),
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/login$/,
    handler: async ({ env, db, req }) => {
      assertConfigured(env, 'both');
      const body = (req.body ?? {}) as Record<string, unknown>;
      return {
        body: await login(env, db, {
          username: body.username,
          password: body.password,
          remember: body.remember,
          userAgent: req.headers['user-agent'],
        }),
        cache: 0,
      };
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/auth\/me$/,
    auth: true,
    handler: async ({ db, claims }) => ({ body: await session(db, claims as StaffClaims), cache: 0 }),
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/refresh$/,
    auth: true,
    handler: async ({ env, db, claims }) => ({ body: await refresh(env, db, claims as StaffClaims), cache: 0 }),
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/logout$/,
    auth: true,
    handler: async ({ db, claims }) => ({ body: await logout(db, claims as StaffClaims), cache: 0 }),
  },

  { method: 'GET', pattern: /^\/api\/public\/home$/, handler: async ({ db }) => ({ body: await home(db), cache: 60 }) },
  {
    method: 'GET',
    pattern: /^\/api\/public\/articles$/,
    handler: async ({ db, req }) => ({
      body: await listArticles(db, {
        category: req.query.category,
        tag: req.query.tag,
        author: req.query.author,
        q: req.query.q,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 12,
      }),
      cache: 60,
    }),
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/article\/(.+)$/,
    handler: async ({ db }, params) => {
      const article = await getArticle(db, decodeURIComponent(params[0]));
      if (!article) throw notFound('That article is not published.');
      return { body: article, cache: 120 };
    },
  },
  { method: 'GET', pattern: /^\/api\/public\/authors$/, handler: async ({ db }) => ({ body: await listAuthors(db), cache: 300 }) },
  { method: 'GET', pattern: /^\/api\/public\/books$/, handler: async ({ db }) => ({ body: await listBooks(db), cache: 300 }) },
  {
    method: 'GET',
    pattern: /^\/api\/public\/music$/,
    handler: async ({ db, req }) => ({ body: await listMusic(db, Number(req.query.limit) || 100), cache: 120 }),
  },
  { method: 'GET', pattern: /^\/api\/public\/forum$/, handler: async ({ db }) => ({ body: await listForum(db), cache: 30 }) },
  {
    method: 'GET',
    pattern: /^\/api\/public\/topic\/(.+)$/,
    handler: async ({ db }, params) => {
      const topic = await getTopic(db, decodeURIComponent(params[0]));
      if (!topic) throw notFound('That topic is not available.');
      return { body: topic, cache: 30 };
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/comments$/,
    handler: async ({ db, req }) => {
      const blogId = (req.query.blogId || '').trim();
      if (!blogId) throw badRequest('Which article? Pass blogId.');
      return { body: await listComments(db, blogId), cache: 30 };
    },
  },

  {
    method: 'GET',
    pattern: /^\/api\/admin\/schema$/,
    auth: true,
    permission: 'settings',
    handler: async ({ db, claims }) => ({
      body: await db.rpc('dashboard_schema_snapshot', {}, (claims as StaffClaims).sid),
      cache: 0,
    }),
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/rows$/,
    auth: true,
    permission: 'settings',
    handler: async ({ db, req, claims }) => {
      const table = (req.query.table || '').trim();
      if (!table) throw badRequest('Which table? Pass table.');
      let filters: Record<string, unknown> = {};
      if (req.query.filters) {
        try {
          filters = JSON.parse(req.query.filters) as Record<string, unknown>;
        } catch {
          throw badRequest('filters has to be JSON, like {"status":"Publish"}.');
        }
      }
      return {
        body: await db.rpc(
          'dashboard_table_rows',
          {
            p_table: table,
            p_limit: Number(req.query.limit) || 50,
            p_offset: Number(req.query.offset) || 0,
            p_search: req.query.search || '',
            p_order: req.query.order || '',
            p_dir: req.query.dir || 'asc',
            p_filters: filters,
          },
          (claims as StaffClaims).sid
        ),
        cache: 0,
      };
    },
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/rows$/,
    auth: true,
    permission: 'settings',
    handler: async ({ db, req, claims }) => {
      const body = (req.body ?? {}) as { table?: string; action?: string; rows?: unknown[] };
      const table = String(body.table ?? '').trim();
      const action = String(body.action ?? '').trim().toLowerCase();
      if (!table) throw badRequest('Which table? Pass table.');
      if (!['insert', 'update', 'delete'].includes(action)) throw badRequest('action has to be insert, update or delete.');
      if (!Array.isArray(body.rows) || !body.rows.length) throw badRequest('Send rows as a non-empty array.');
      if (body.rows.length > 500) throw badRequest('At most 500 rows per request.');
      return {
        body: await db.rpc('dashboard_rows_write', { p_table: table, p_action: action, p_rows: body.rows }, (claims as StaffClaims).sid),
        cache: 0,
      };
    },
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/audit$/,
    auth: true,
    permission: 'settings',
    handler: async ({ db, req, claims }) => ({
      body: await db.rpc('dashboard_data_audit_recent', { p_limit: Number(req.query.limit) || 50 }, (claims as StaffClaims).sid),
      cache: 0,
    }),
  },
];

/* A per-instance limiter: it slows a single client down, and is honest about
   being an approximation — the database's own lockout is the real backstop. */
const hits = new Map<string, { count: number; reset: number }>();
function limit(key: string, max: number, windowMs: number): void {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > max) throw tooMany();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}

function cors(env: Env, origin: string | undefined): Record<string, string> {
  const allow = origin && (env.allowedOrigins.includes('*') || env.allowedOrigins.includes(origin)) ? origin : '';
  return allow
    ? {
        'access-control-allow-origin': allow,
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-max-age': '86400',
        vary: 'origin',
      }
    : {};
}

export async function handle(req: ApiRequest, env: Env = readEnv()): Promise<ApiResponse> {
  const path = req.path.replace(/\/+$/, '') || '/';
  const base: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    ...cors(env, req.headers.origin),
  };

  if (req.method === 'OPTIONS') return { status: 204, body: null, headers: base };

  try {
    limit(`ip:${req.ip || 'unknown'}`, 120, 60_000);
    const route = routes.find((candidate) => candidate.method === req.method && candidate.pattern.test(path));
    if (!route) throw notFound(`No API route for ${req.method} ${path}.`);

    const db = new Db(env);
    const ctx: Ctx = { env, db, req };

    if (route.auth) {
      assertConfigured(env, 'both');
      const token = bearerToken(req.headers);
      if (!token) throw unauthorized('Send Authorization: Bearer <token>.');
      ctx.claims = verifyToken(token, env.jwtSecret);
      if (route.permission && !hasPermission(ctx.claims, route.permission)) {
        throw forbidden(`This needs the ${route.permission} permission.`);
      }
    } else {
      assertConfigured(env, 'data');
    }

    const params = (route.pattern.exec(path) ?? []).slice(1);
    const result = await route.handler(ctx, params);
    const cache = result.cache ?? 0;
    return {
      status: 200,
      body: result.body,
      headers: {
        ...base,
        'cache-control': cache ? `public, max-age=0, s-maxage=${cache}, stale-while-revalidate=600` : 'no-store',
      },
    };
  } catch (error) {
    if (error instanceof ApiError) {
      const headers: Record<string, string> = { ...base, 'cache-control': 'no-store' };
      if (error.status === 401) headers['www-authenticate'] = 'Bearer';
      if (error.status === 429) headers['retry-after'] = '60';
      return { status: error.status, body: error.toJSON(), headers };
    }
    // Never echo an unknown error: it may carry a connection string or a key.
    return {
      status: 500,
      body: { error: { code: 'internal_error', message: 'The API could not complete that request.' } },
      headers: { ...base, 'cache-control': 'no-store' },
    };
  }
}
