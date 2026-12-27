/**
 * Render every public URL to HTML ahead of time.
 *
 * Vercel renders per request (api/ssr.ts). The static host cannot run a
 * function, so this build step does the same rendering once, at build time, and
 * writes each page as a document: /forum/ becomes forum/index.html with its
 * content, head tags and hydration state already in it. Every link is then a
 * real page request — no hash routing, no client-side-only rendering.
 *
 * Run with PRERENDER=1 (the GitHub Pages workflow does). Vercel's build skips
 * it, so pages there stay fresh on every request.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const bundle = pathToFileURL(join(process.cwd(), 'ssr-dist', 'entry-server.mjs')).href;
const templatePath = join(process.cwd(), 'ssr-dist', 'template.mjs');
const entry = await import(bundle);
const template = await import(pathToFileURL(templatePath).href);
entry.useTemplate(template.default);

const urls = await entry.publicRoutes();
const written = new Set();
let bytes = 0;

async function write(pageUrl, html) {
  const clean = pageUrl.split('?')[0];
  const target = clean === '/' ? 'dist/index.html' : join('dist', decodeURIComponent(clean).replace(/^\//, ''), 'index.html');
  if (written.has(target)) return;
  // Pages the metadata step marked private (login, search, reader profiles) are
  // deliberate noindex stubs — never replace one with a rendered page.
  const existing = await readFile(target, 'utf8').catch(() => null);
  if (existing && existing.includes('name="robots"') && existing.includes('noindex')) {
    console.log(`prerender: kept noindex stub for ${pageUrl.split('?')[0]}`);
    written.add(target);
    return;
  }
  written.add(target);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html);
  bytes += html.length;
}

for (const url of urls) {
  const result = await entry.render(url);
  if (result.statusCode !== 200) {
    console.warn(`prerender: skipped ${url} (status ${result.statusCode})`);
    continue;
  }
  await write(url, entry.document(result));
}

// The 404 document is what the static host serves for anything not listed.
const missing = await entry.render('/__not_found__');
await mkdir('dist', { recursive: true });
await writeFile('dist/404.html', entry.document(missing));

console.log(`prerender: ${written.size} pages, ${(bytes / 1024).toFixed(0)} kB of HTML`);
