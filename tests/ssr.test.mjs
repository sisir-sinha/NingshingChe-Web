/**
 * Server-side rendering, tested on the bundle production actually loads.
 *
 * The point of SSR here is that a page arrives finished: data resolved, head
 * tags written, no skeleton in the HTML. These tests render real routes through
 * dist/server and check exactly that — with `fetch` stubbed, so no test ever
 * touches the database.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundle = path.join(root, 'ssr-dist', 'entry-server.mjs');
const template = path.join(root, 'ssr-dist', 'template.mjs');
const shell = path.join(root, 'dist', 'index.html');

const built = fs.existsSync(bundle) && fs.existsSync(template) && fs.existsSync(shell);
const skip = built ? false : 'run `npm run build` first: ssr-dist/ is generated';

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key-do-not-print';
process.env.AUTH_JWT_SECRET = 'test-secret-0123456789-abcdefghijklmnop';

const calls = [];
globalThis.fetch = async (url) => {
  calls.push(String(url));
  const body = [];
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) };
};

let entry = null;
async function renderer() {
  if (!entry) {
    entry = await import(pathToFileURL(bundle).href);
    const tpl = await import(pathToFileURL(template).href);
    entry.useTemplate(tpl.default);
  }
  return entry;
}

async function renderPage(url) {
  const app = await renderer();
  const result = await app.render(url);
  return { result, doc: app.document(result) };
}

test('the home page arrives rendered, with its head and its data state', { skip }, async () => {
  const { result, doc } = await renderPage('/');
  assert.equal(result.statusCode, 200);
  assert.ok(result.html.length > 1000, 'the app rendered real markup');
  assert.ok(result.html.includes('class="topbar"'), 'the header is in the HTML');
  assert.ok(result.html.includes('id="main"'), 'the main region is in the HTML');
  assert.ok(doc.includes('window.__NC_STATE__='), 'the responses to hydrate from are included');
  assert.ok(doc.includes('/api/public/home'), 'the home request is part of the state');
  assert.ok(!doc.includes('<!--app-html-->'), 'the shell placeholder was filled');
  assert.ok(!doc.includes('class="sk--hero"'), 'no skeleton is left in a rendered page');
  assert.ok(doc.includes('<title>'), 'a title tag is present');
});

test('each route gets its own title, description and canonical', { skip }, async () => {
  const { doc } = await renderPage('/forum');
  assert.match(doc, /<title>[^<]*ফোরাম[^<]*<\/title>/);
  assert.match(doc, /rel="canonical" href="https:\/\/ningshingche\.com\/forum"/);
  assert.match(doc, /<meta property="og:url" content="https:\/\/ningshingche\.com\/forum">/);
});

test('an unknown path renders the 404 page and answers 404', { skip }, async () => {
  const { result } = await renderPage('/no-such-page');
  assert.equal(result.statusCode, 404);
});

test('the console is never given a token or a query result by the server', { skip }, async () => {
  const { result } = await renderPage('/admin');
  assert.equal(result.statusCode, 200);
  assert.ok(!result.html.includes('nc.staff.token'), 'no token handling leaks into the markup');
  assert.equal(result.state.includes('api/admin'), false, 'nothing from an admin route is serialised');
});

test('the server only ever routes public reads', { skip }, async () => {
  calls.length = 0;
  await renderPage('/recent');
  assert.ok(calls.length > 0, 'the render read something');
  assert.ok(
    calls.every((url) => url.startsWith('https://example.supabase.co/')),
    'every read went to the database, not to an internal API path'
  );
});

test('article HTML is sanitised on the server, not stripped', { skip }, async () => {
  const app = await renderer();
  const out = app.sanitizeHtml(
    '<p>হ্যালো <strong>বন্ধু</strong></p><script>alert(1)</script><img src="javascript:x">' +
      '<a href="https://example.com">লিংক</a><h1>শিরোনাম</h1>'
  );
  assert.match(out, /হ্যালো/, 'the text survives — an empty body here would blank every article');
  assert.match(out, /<strong>বন্ধু<\/strong>/);
  assert.equal(/<script/i.test(out), false, 'no script survives');
  assert.equal(/javascript:/i.test(out), false, 'no javascript: URL survives');
  assert.match(out, /rel="noopener nofollow"/, 'outbound links are hardened');
  assert.match(out, /<h2>শিরোনাম<\/h2>/, 'an in-article h1 becomes an h2');
});

test('no secret reaches the HTML', { skip }, async () => {
  const { doc } = await renderPage('/');
  assert.equal(doc.includes('test-service-role-key-do-not-print'), false);
  assert.equal(doc.includes('AUTH_JWT_SECRET'), false);
  assert.equal(doc.includes('SUPABASE_SERVICE_ROLE_KEY'), false);
});
