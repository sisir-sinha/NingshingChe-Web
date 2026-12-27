import { DOMParser as ServerDOMParser } from 'linkedom';
export { sanitizeHtml } from './sanitize.js';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory } from 'vue-router';
import App from './App.vue';
import { createAppRouter } from './vue/router';
import { setServerTransport } from './vue/api';
import { beginRender, endRender, resolveHead, type Head } from './vue/ssr-state';
import { home, listArticles, listAuthors, listBooks, listForum } from './server/content.js';
import { handle } from './server/router.js';
import { Db } from './server/db.js';
import { readEnv } from './server/env.js';

/**
 * The server half of the app — one render per request.
 *
 * Reads are answered by the same router `/api` uses, called in-process: no HTTP
 * hop back to ourselves, no second implementation, and the service key still
 * never leaves the function. Only `/api/public/*` is reachable from here, so a
 * page render can never touch a staff route even by mistake.
 */
// Article bodies are sanitised before they are shown; the browser sanitises with
// the real DOMParser, the server uses a lightweight one so the markup it sends
// is already clean and identical to what the client would produce.
(globalThis as unknown as { DOMParser?: unknown }).DOMParser ??= ServerDOMParser;

setServerTransport(async ({ path }) => {
  const url = new URL(path, 'http://render.local');
  if (!url.pathname.startsWith('/api/public/')) {
    return { status: 404, body: { error: { message: 'Not available while rendering.', code: 'not_found' } } };
  }
  const result = await handle(
    {
      method: 'GET',
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      body: undefined,
      headers: { accept: 'application/json' },
      ip: '127.0.0.1',
    },
    readEnv(envSource)
  );
  return { status: result.status, body: result.body };
});

export interface RenderResult {
  html: string;
  head: string;
  state: string;
  statusCode: number;
}

/**
 * Called by the function in production and by the dev middleware in Vite, with
 * the client build's index.html as the shell.
 */
export function useTemplate(html: string): void {
  template = html;
}

let template = '';

/**
 * The variables the render may read. In production these are the deployment's
 * environment; under `npm run dev` the Vite middleware hands over .env.local,
 * which Node's process.env does not contain.
 */
let envSource: NodeJS.ProcessEnv = process.env;

export function useEnv(source: Record<string, string> | NodeJS.ProcessEnv): void {
  envSource = { ...process.env, ...source } as NodeJS.ProcessEnv;
}

export async function render(rawUrl: string): Promise<RenderResult> {
  beginRender();
  const url = rawUrl || '/';
  // The memory history carries the deployment's base path, so the links in a
  // rendered page point where the site actually lives (a project sub-path on
  // github.io, the root on the domain).
  const router = createAppRouter(createMemoryHistory(process.env.BASE_PATH || '/'));

  const app = createSSRApp(App);
  app.use(router);

  await router.push(url);
  await router.isReady();

  const html = await renderToString(app);
  // The head is resolved after rendering: a page's title lives in data that
  // finishes loading during the render, not before it.
  const head = resolveHead();
  const context = endRender();
  const route = router.currentRoute.value;

  return {
    html,
    head: headTags(head),
    state: `<script>window.__NC_STATE__=${escapeJson(JSON.stringify(Object.fromEntries(context.responses)))}</script>`,
    statusCode: route.name === 'not-found' ? 404 : 200,
  };
}

/**
 * Every public URL the site has, for builds that render ahead of time (the
 * static host). It reads the same content layer the pages do, so nothing can be
 * listed here that the site cannot actually render.
 */
export async function publicRoutes(): Promise<string[]> {
  const fixed = [
    '/', '/recent', '/featured', '/lekhok', '/pdf', '/forum', '/music',
    '/about-us', '/contact', '/social-activities', '/blog_submission', '/privacy-policy', '/delete-account',
    '/search',
  ];
  const urls = new Set<string>(fixed);

  const db = new Db(readEnv(envSource));
  const front = await home(db).catch(() => null);
  const articles = await listArticles(db, { limit: 200 }).catch(() => null);
  for (const article of articles?.items ?? []) if (article.path) urls.add(article.path);

  const authors = await listAuthors(db).catch(() => null);
  for (const author of authors ?? []) urls.add(`/author/${encodeURIComponent(author.name)}`);

  for (const category of front?.categories ?? []) urls.add(`/category/${encodeURIComponent(category.name)}`);
  for (const tag of new Set((articles?.items ?? []).flatMap((article) => article.tags ?? []))) {
    if (tag) urls.add(`/tag/${encodeURIComponent(tag.replace(/ /g, '_'))}`);
  }

  const books = await listBooks(db).catch(() => null);
  for (const book of books ?? []) urls.add(`/read_pdf/${book.id}`);

  const forum = await listForum(db).catch(() => null);
  for (const discussion of forum?.discussions ?? []) urls.add(`/forum/${discussion.id}`);

  const pages = Math.min(articles?.pages ?? 1, 5);
  for (let page = 2; page <= pages; page += 1) urls.add(`/recent?page=${page}`);

  return [...urls];
}

const HEAD_REGION = /<!--head:start-->[\s\S]*?<!--head:end-->/;

/** Fill the shell: server markup, the page's own head tags, and the state to hydrate from. */
export function document(result: RenderResult): string {
  return template
    .replace(HEAD_REGION, () => `<!--head:start-->\n    ${result.head}\n    <!--head:end-->`)
    .replace('<!--app-html-->', () => result.html)
    .replace('<!--app-state-->', () => result.state);
}

/** Used when a page has no image of its own, so every document shares cleanly. */
const DEFAULT_IMAGE = 'https://surajit-singha-sisir.github.io/NingshingCheNew/NingshingChe-Logo.png';

function headTags(head: Head): string {
  const tags = [
    `<title>${escapeHtml(head.title)}</title>`,
    `<meta name="description" content="${escapeHtml(head.description)}">`,
    `<link rel="canonical" href="${escapeHtml(head.canonical)}">`,
    `<meta property="og:title" content="${escapeHtml(head.title)}">`,
    `<meta property="og:description" content="${escapeHtml(head.description)}">`,
    `<meta property="og:type" content="${head.type}">`,
    `<meta property="og:url" content="${escapeHtml(head.canonical)}">`,
    `<meta property="og:site_name" content="নিংশিং চে">`,
    `<meta property="og:locale" content="bn_BD">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(head.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(head.description)}">`,
    `<meta property="og:image" content="${escapeHtml(head.image || DEFAULT_IMAGE)}">`,
    `<meta name="twitter:image" content="${escapeHtml(head.image || DEFAULT_IMAGE)}">`,
    `<meta name="twitter:image:alt" content="নিংশিং চে">`,
  ];
  if (head.noindex) tags.push('<meta name="robots" content="noindex, nofollow">');
  if (head.publishedTime) {
    tags.push(`<meta property="article:published_time" content="${escapeHtml(head.publishedTime)}">`);
  }
  return tags.join('\n    ');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJson(value: string): string {
  return value.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
