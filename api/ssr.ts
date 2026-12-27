import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Server-side rendering for every page.
 *
 * `vercel.json` sends all non-API, non-static paths here, which renders the app
 * with real data and returns finished HTML. The bundle it imports is produced by
 * `npm run build:server` and travels with the function, so the render code is
 * the same one the dev server and the tests exercise.
 *
 * The imports are dynamic with computed paths on purpose: they are generated at
 * build time, so there is nothing to type them from at author time.
 */
type Renderer = {
  useTemplate: (html: string) => void;
  render: (url: string) => Promise<{ html: string; head: string; state: string; statusCode: number }>;
  document: (result: { html: string; head: string; state: string; statusCode: number }) => string;
};

let ready: Promise<Renderer> | null = null;

function load(): Promise<Renderer> {
  ready ??= (async () => {
    const url = (path: string) => pathToFileURL(join(process.cwd(), path)).href;
    const entry = (await import(/* @vite-ignore */ url('ssr-dist/entry-server.mjs'))) as Renderer;
    const template = (await import(/* @vite-ignore */ url('ssr-dist/template.mjs'))) as { default: string };
    entry.useTemplate(template.default);
    return entry;
  })();
  return ready;
}

function pathOf(req: IncomingMessage): string {
  const raw = req.url || '/';
  const query = new URL(raw, 'http://placeholder').searchParams.get('__path');
  if (query) return query;
  return raw === '/api/ssr' ? '/' : raw.replace(/^\/api\/ssr\/?/, '/');
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const path = pathOf(req);
  try {
    const renderer = await load();
    const result = await renderer.render(path);
    const body = renderer.document(result);

    res.statusCode = result.statusCode;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader(
      'cache-control',
      path.startsWith('/admin')
        ? 'no-store'
        : 'public, max-age=0, s-maxage=60, stale-while-revalidate=600'
    );
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    // Never leak a stack trace to a visitor; log it for the deployment logs.
    console.error('ssr render failed', path, error);
    res.statusCode = 500;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(
      '<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>ত্রুটি</title></head>' +
        '<body style="font-family:system-ui;padding:2rem;text-align:center">' +
        '<p>পাতাটি এখন তৈরি করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।</p>' +
        '<p><a href="/">প্রথম পাতা</a></p></body></html>'
    );
  }
}
