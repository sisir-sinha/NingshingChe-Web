import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import vue from '@vitejs/plugin-vue';

// BASE_PATH is the sub-folder the site is served from:
//   "/"                    → own domain (ningshingche.com) / Vercel — the default
//   "/NingshingChe-Web/"   → GitHub project pages
const base = process.env.BASE_PATH || '/';

// `npm run build:server` sets this: the same sources, rendered for Node.
const ssrBuild = Boolean(process.env.SSR_BUILD);

/**
 * `/api/*` during `npm run dev`.
 *
 * Vercel serves those routes from api/[...path].ts in production. Here the same
 * router is loaded through Vite's own module runner, so local development uses
 * the real code — no second implementation to drift, and no `vercel dev`
 * needed. Server-only variables come from .env.local (never VITE_-prefixed, so
 * they are not inlined into the browser bundle).
 */
function apiPlugin(mode: string): Plugin {
  return {
    name: 'ningshingche-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '');
      server.middlewares.use('/api', async (req, res, next) => {
        try {
          const [{ handle }, { readEnv }] = await Promise.all([
            server.ssrLoadModule('/src/server/router.ts'),
            server.ssrLoadModule('/src/server/env.ts'),
          ]);
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(Buffer.from(chunk));
          const raw = Buffer.concat(chunks).toString('utf8');
          let body: unknown;
          try {
            body = raw ? JSON.parse(raw) : undefined;
          } catch {
            body = raw;
          }
          const url = new URL(req.originalUrl || req.url || '/api', 'http://localhost');
          const result = await handle(
            {
              method: (req.method || 'GET').toUpperCase(),
              path: url.pathname,
              query: Object.fromEntries(url.searchParams.entries()),
              body,
              headers: req.headers as Record<string, string | undefined>,
              ip: req.socket.remoteAddress || '',
            },
            readEnv(env as NodeJS.ProcessEnv)
          );
          res.statusCode = result.status;
          for (const [key, value] of Object.entries(result.headers || {})) res.setHeader(key, value);
          res.end(result.body === null ? '' : JSON.stringify(result.body));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

/**
 * Server-side rendering during `npm run dev`, through the exact module the
 * Vercel function loads. Returning a function from `configureServer` installs
 * this after Vite's own middlewares, so assets, HMR and `public/` are already
 * dealt with and only page requests arrive here.
 */
function devSsrPlugin(mode: string): Plugin {
  return {
    name: 'ningshingche-ssr-dev',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const env = loadEnv(mode, process.cwd(), '');
      return () => {
        server.middlewares.use(async (req, res, next) => {
          const url = req.originalUrl || req.url || '/';
          if ((req.method || 'GET') !== 'GET' && (req.method || '') !== 'HEAD') return next();
          if (url.startsWith('/api/')) return next();
          try {
            const template = await server.transformIndexHtml(url, readFileSync(resolve('index.html'), 'utf8'));
            const entry = await server.ssrLoadModule('/src/entry-server.ts');
            entry.useTemplate(template);
            entry.useEnv(env);
            const result = await entry.render(url);
            res.statusCode = result.statusCode;
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.setHeader('cache-control', 'no-store');
            res.end(entry.document(result));
          } catch (error) {
            server.ssrFixStacktrace(error as Error);
            next(error);
          }
        });
      };
    },
  };
}

export default defineConfig(({ mode }) => ({
  base,
  plugins: [vue(), apiPlugin(mode), devSsrPlugin(mode)],
  // public/ belongs to the browser build; copying PDFs and the old dashboard
  // into the function bundle would be pure weight.
  publicDir: ssrBuild ? false : 'public',
  // `custom` hands HTML requests to the SSR middleware below instead of Vite's
  // own single-page fallback — assets and modules are still served by Vite.
  appType: 'custom',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  ssr: {
    // The production render bundle carries everything it needs — Vue, the
    // router, the DOM shim, the Supabase client — so the deploy does not depend
    // on node_modules being traced correctly. In development the DOM shim stays
    // external, since Vite's module runner cannot execute its CommonJS build.
    noExternal: ssrBuild ? true : undefined,
    external: ssrBuild ? [] : ['linkedom'],
  },
  build: ssrBuild
    ? {
        ssr: 'src/entry-server.ts',
        outDir: 'ssr-dist',
        emptyOutDir: false,
        target: 'node22',
        minify: false,
        rollupOptions: {
          output: {
            format: 'es',
            entryFileNames: 'entry-server.mjs',
            chunkFileNames: 'chunks/[name]-[hash].mjs',
          },
        },
      }
    : { target: 'es2020', sourcemap: false },
}));
