import { DOMParser as ServerDOMParser } from 'linkedom';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory } from 'vue-router';
import App from './App.vue';
import { createAppRouter } from './vue/router';
import { setServerTransport } from './vue/api';
import { beginRender, endRender, resolveHead, type Head } from './vue/ssr-state';
import { handle } from './server/router.js';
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
  const router = createAppRouter(createMemoryHistory());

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

const HEAD_REGION = /<!--head:start-->[\s\S]*?<!--head:end-->/;

/** Fill the shell: server markup, the page's own head tags, and the state to hydrate from. */
export function document(result: RenderResult): string {
  return template
    .replace(HEAD_REGION, () => `<!--head:start-->\n    ${result.head}\n    <!--head:end-->`)
    .replace('<!--app-html-->', () => result.html)
    .replace('<!--app-state-->', () => result.state);
}

function headTags(head: Head): string {
  const tags = [
    `<title>${escapeHtml(head.title)}</title>`,
    `<meta name="description" content="${escapeHtml(head.description)}">`,
    `<link rel="canonical" href="${escapeHtml(head.canonical)}">`,
    `<meta property="og:title" content="${escapeHtml(head.title)}">`,
    `<meta property="og:description" content="${escapeHtml(head.description)}">`,
    `<meta property="og:type" content="${head.type}">`,
    `<meta property="og:url" content="${escapeHtml(head.canonical)}">`,
    `<meta name="twitter:title" content="${escapeHtml(head.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(head.description)}">`,
  ];
  if (head.image) {
    tags.push(`<meta property="og:image" content="${escapeHtml(head.image)}">`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(head.image)}">`);
  }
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
