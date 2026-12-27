/**
 * The API's security rules, tested where they can be tested honestly: the JWT
 * it mints, the guards in front of /api/admin, and the one filter that keeps
 * drafts off the public site.
 *
 * The server is TypeScript, so `npm run test:api` compiles it to .tmp-api first
 * and these tests require the compiled JavaScript — the same code Vercel runs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const OUT = path.join(__dirname, '..', '.tmp-api', 'server');
if (!fs.existsSync(path.join(OUT, 'router.js'))) {
  throw new Error('Compile the server first: npm run test:api');
}

const toUrl = (file) => new URL(`file://${path.join(OUT, file)}`).href;
const { handle } = await import(toUrl('router.js'));
const { signToken, verifyToken } = await import(toUrl('jwt.js'));
const { readEnv, missingEnv } = await import(toUrl('env.js'));

const SECRET = 'test-secret-0123456789-abcdefghijklmnop';
const ENV = readEnv({
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-xyz',
  AUTH_JWT_SECRET: SECRET,
  API_ALLOWED_ORIGINS: 'https://ningshingche.com',
});

const token = (overrides = {}) =>
  signToken(
    { sub: 'user-1', sid: 'session-raw-token', username: 'sisir', name: 'Sisir', role: 'Super Admin', permissions: ['settings'], ...overrides },
    SECRET,
    900
  );

const call = (method, path_, options = {}) =>
  handle(
    { method, path: path_, query: options.query || {}, body: options.body, headers: options.headers || {}, ip: options.ip || 'test' },
    options.env || ENV
  );

/** Replaces fetch so no test ever reaches a real database. */
function stubFetch(reply) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const body = typeof reply === 'function' ? reply(String(url), init) : reply;
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => body,
    };
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

// --------------------------------------------------------------------- token

test('a token it mints is a token it accepts', () => {
  const claims = verifyToken(token(), SECRET);
  assert.equal(claims.sub, 'user-1');
  assert.equal(claims.sid, 'session-raw-token');
  assert.deepEqual([...claims.permissions], ['settings']);
});

test('a token with a changed body is refused', () => {
  const parts = token().split('.');
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(parts[1], 'base64').toString()), permissions: ['*'] })).toString('base64url');
  assert.throws(() => verifyToken(`${parts[0]}.${forged}.${parts[2]}`, SECRET), /not valid/);
});

test('a token signed with another secret is refused', () => {
  assert.throws(() => verifyToken(token(), 'a-different-secret'), /not valid/);
});

test('an expired token is refused, and says so', () => {
  const old = signToken({ sub: 'u', sid: 's', username: 'u', name: 'u', role: null, permissions: [] }, SECRET, 60, Math.floor(Date.now() / 1000) - 3600);
  assert.throws(() => verifyToken(old, SECRET), /expired/);
});

test('a token carrying no session id is refused', () => {
  assert.throws(() => verifyToken(token({ sid: '' }), SECRET), /no session/);
});

// -------------------------------------------------------------------- guards

test('the database console refuses a request with no bearer token', async () => {
  const response = await call('GET', '/api/admin/rows', { query: { table: 'blogs' } });
  assert.equal(response.status, 401);
  assert.match(response.body.error.message, /Bearer/);
  assert.equal(response.headers['www-authenticate'], 'Bearer');
});

test('a valid token without the permission cannot read the console', async () => {
  const response = await call('GET', '/api/admin/rows', {
    query: { table: 'blogs' },
    headers: { authorization: `Bearer ${token({ permissions: ['blogs'] })}` },
  });
  assert.equal(response.status, 403);
  assert.match(response.body.error.message, /settings/);
});

test('a token with the permission is let through, and the session is forwarded', async () => {
  const stub = stubFetch({ rows: [], total: 0, columns: [], read_only: false });
  try {
    const response = await call('GET', '/api/admin/rows', {
      query: { table: 'blogs', limit: '25' },
      headers: { authorization: `Bearer ${token()}` },
    });
    assert.equal(response.status, 200);
    const request = stub.calls[0];
    assert.match(request.url, /\/rpc\/dashboard_table_rows$/);
    assert.equal(request.init.headers['x-dashboard-session'], 'session-raw-token', 'the database must re-check the session itself');
    assert.equal(request.init.headers.apikey, 'service-role-key-xyz');
  } finally {
    stub.restore();
  }
});

test('the service key never appears in a response', async () => {
  const stub = stubFetch({ rows: [], total: 0 });
  try {
    for (const route of ['/api/public/articles', '/api/public/forum', '/api/public/books', '/api/health']) {
      const response = await call('GET', route);
      assert.ok(!JSON.stringify(response.body).includes('service-role-key-xyz'), `${route} leaked the key`);
    }
  } finally {
    stub.restore();
  }
});

test('an unknown route is a 404 and not a stack trace', async () => {
  const response = await call('GET', '/api/does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, 'not_found');
  assert.ok(!JSON.stringify(response.body).includes('at '));
});

test('login needs a username and a password before it touches the database', async () => {
  const stub = stubFetch({});
  try {
    const response = await call('POST', '/api/auth/login', { body: { username: '' } });
    assert.equal(response.status, 400);
    assert.equal(stub.calls.length, 0, 'a malformed login must not reach the database');
  } finally {
    stub.restore();
  }
});

test('a deploy with no secrets still serves public reads, and says what staff features need', async () => {
  const bare = readEnv({});
  assert.deepEqual([...missingEnv(bare)], ['SUPABASE_SERVICE_ROLE_KEY', 'AUTH_JWT_SECRET']);
  assert.ok(bare.publicKey, 'the publishable key is public by design and always available');

  const stub = stubFetch([]);
  try {
    const read = await call('GET', '/api/public/home', { env: bare });
    assert.equal(read.status, 200, 'public reads do not wait for a secret');
    assert.equal(stub.calls.length > 0, true, 'and they do reach the database');
  } finally {
    stub.restore();
  }

  const staff = await call('GET', '/api/admin/schema', {
    env: bare,
    headers: { authorization: `Bearer ${token({ sid: 's' })}` },
  });
  assert.equal(staff.status, 503);
  assert.match(staff.body.error.message, /SUPABASE_SERVICE_ROLE_KEY/);
});

test('public reads use the publishable key when there is no service key, and never the reverse', async () => {
  const bare = readEnv({ SUPABASE_SERVICE_ROLE_KEY: '' });
  const stub = stubFetch([]);
  try {
    await call('GET', '/api/public/articles', { env: bare, query: { limit: '3' } });
    const key = stub.calls[0].init.headers.apikey;
    assert.equal(key, bare.publicKey);
    assert.equal(key.includes('service'), false);
  } finally {
    stub.restore();
  }
});

// ------------------------------------------------------- what the API exposes

test('every read of a table that has drafts asks only for published rows', async () => {
  const stub = stubFetch([]);
  try {
    await call('GET', '/api/public/articles');
    await call('GET', '/api/public/home');
    await call('GET', '/api/public/forum');
    await call('GET', '/api/public/comments', { query: { blogId: 'abc' } });

    // Books, music and authors have no draft state — their tables have no status
    // column — so the rule applies to the four tables that do.
    const withDrafts = ['blogs', 'forum_discussions', 'forum_replies', 'comments'];
    const reads = stub.calls
      .map((entry) => new URL(entry.url))
      .filter((url) => withDrafts.some((table) => url.pathname.endsWith(`/rest/v1/${table}`)));

    assert.ok(reads.length >= 4, `expected reads of the draft-bearing tables, saw ${stub.calls.map((c) => c.url).join(', ')}`);
    for (const url of reads) {
      assert.equal(url.searchParams.get('status'), 'eq.Publish', `a read of ${url.pathname} was not restricted to published rows`);
    }
    // And nothing else may be read from those tables without that filter.
    for (const entry of stub.calls) {
      const url = new URL(entry.url);
      if (withDrafts.some((table) => url.pathname.endsWith(`/rest/v1/${table}`))) {
        assert.ok(url.searchParams.get('status') === 'eq.Publish', `unfiltered read: ${entry.url}`);
      }
    }
  } finally {
    stub.restore();
  }
});

test('a search term cannot add a filter of its own', async () => {
  const stub = stubFetch([]);
  try {
    await call('GET', '/api/public/articles', { query: { q: 'x*,title.ilike.*,status.neq.Publish' } });
    const url = new URL(stub.calls[0].url);

    // The only status constraint is still "published"…
    assert.deepEqual(url.searchParams.getAll('status'), ['eq.Publish']);
    // …and the term stayed inside the two search predicates it belongs to.
    const or = url.searchParams.get('or') ?? '';
    assert.match(or, /^\(title\.ilike\.\*[^,()]*\*,seo_description\.ilike\.\*[^,()]*\*\)$/, `the or-clause was tampered with: ${or}`);
    // safeLike() removes commas from the term, so the clause still has exactly
    // one separator: the one the server put there.
    assert.equal(or.split(',').length, 2, `the clause gained a predicate: ${or}`);
  } finally {
    stub.restore();
  }
});

test('CORS is only opened to the origins that are configured', async () => {
  const allowed = await call('GET', '/api/health', { headers: { origin: 'https://ningshingche.com' } });
  assert.equal(allowed.headers['access-control-allow-origin'], 'https://ningshingche.com');
  const denied = await call('GET', '/api/health', { headers: { origin: 'https://evil.example' } });
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
});

test('a batch write is capped before it reaches the database', async () => {
  const stub = stubFetch({});
  try {
    const rows = Array.from({ length: 501 }, () => ({ key: {}, values: {} }));
    const response = await call('POST', '/api/admin/rows', {
      body: { table: 'comments', action: 'update', rows },
      headers: { authorization: `Bearer ${token()}` },
    });
    assert.equal(response.status, 400);
    assert.equal(stub.calls.length, 0);
  } finally {
    stub.restore();
  }
});

test('an unknown write action is refused', async () => {
  const response = await call('POST', '/api/admin/rows', {
    body: { table: 'comments', action: 'drop', rows: [{ key: {} }] },
    headers: { authorization: `Bearer ${token()}` },
  });
  assert.equal(response.status, 400);
  assert.match(response.body.error.message, /insert, update or delete/);
});
