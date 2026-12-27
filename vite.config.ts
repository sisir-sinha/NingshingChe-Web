import { defineConfig, loadEnv, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';

// BASE_PATH is the sub-folder the site is served from:
//   "/"                    → own domain (ningshingche.com) / Vercel — the default
//   "/NingshingChe-Web/"   → GitHub project pages
const base = process.env.BASE_PATH || '/';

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

export default defineConfig(({ mode }) => ({
  base,
  plugins: [vue(), apiPlugin(mode)],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: { target: 'es2020', sourcemap: false },
}));
