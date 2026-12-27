# Deploying to Vercel

The site is a Vue 3 + TypeScript app built by Vite and **rendered on the server**:
`api/ssr.ts` answers every page, `api/[...path].ts` answers `/api/*`. Both hold
the Supabase service key; the browser never receives one.

## Server rendering

`npm run build` produces two bundles from one source tree:

| Output | Built by | What it is |
|---|---|---|
| `dist/` | `npm run build:client` | the assets, the crawler pages, the sitemap |
| `ssr-dist/entry-server.mjs` | `npm run build:server` | the render function, Vue included |
| `ssr-dist/template.mjs` | `scripts/ssr-template.mjs` | the shell the render fills |

`vercel.json` rewrites every non-API, non-static path to `api/ssr?__path=/$1`,
and the function ships `ssr-dist/**` with itself (`includeFiles`), so it needs no
filesystem access at runtime.

A rendered page is cached `s-maxage=60, stale-while-revalidate=600`; `/admin` is
`no-store`, because the console is personal. `api/ssr.ts` sets both.

If a render throws, the function logs it and answers a short Bengali error page
with a 500 — never a stack trace.

## 0. What is already done

The project exists on Vercel: **`ningshingche-web`**
(`prj_w8xNVZoxIRT6XaXbZcgqJqOl4ezq`, team `team_5plbhugbgUiDUeDJWevmYdKf`), with
framework `vite`, build command `npm run build`, output `dist`, and these
variables set for Production, Preview and Development:

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://slcpvmpsynkqdozvlsii.supabase.co` |
| `API_ALLOWED_ORIGINS` | `https://ningshingche.com,https://www.ningshingche.com,https://ningshingche-web.vercel.app` |
| `AUTH_TOKEN_TTL_SECONDS` | `900` |

Two steps are left, and both need you rather than an automated token:

1. **Connect the repository.** Linking it failed with
   `You need admin or write access to the repository "NingshingChe-Web"` — the
   Vercel GitHub app is not installed on that repository. Do one of:
   - GitHub → **Settings → Applications → Vercel → Configure → Repository
     access** → allow `sisir-sinha/NingshingChe-Web`, then Vercel → project
     **Settings → Git → Connect Repository**; or
   - `npx vercel link` then `npx vercel --prod` from a clone on your machine.
2. **Add the two secrets** (`SUPABASE_SERVICE_ROLE_KEY`, `AUTH_JWT_SECRET`) — see
   the next section. Until they exist, `/api` answers 503 and every content
   page shows its error state.

## 1. Import the project (if you recreate it instead)

1. Vercel → **Add New → Project** → import `sisir-sinha/NingshingChe-Web`.
2. Framework preset: **Vite** (already in `vercel.json`).
3. Node version: **22.x** (Vercel's default; `package.json` requires `>=22`).

## 2. Set the two secrets

Project → **Settings → Environment Variables**, tick Production, Preview and
Development, and mark both as **Sensitive**:

| Name | Value |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API keys → `service_role` — *public pages render without it; staff sign-in and the console need it* |
| `AUTH_JWT_SECRET` | `openssl rand -base64 48` — a fresh random string, not reused |

Neither is ever read by the browser and neither belongs in git or in a chat
message; `.env.example` carries only empty placeholders.

Then **Deploy**. `GET /api/health` answers `{"ok":true,"configured":true}` when
both secrets are present; when one is missing it answers 503 naming the
variable, which is the fastest way to confirm a fresh deploy.

## 3. Point the domain at Vercel

Vercel → Project → **Settings → Domains** → add `ningshingche.com` and
`www.ningshingche.com`. Change the DNS records as Vercel instructs
(`A 76.76.21.21` for the apex, `CNAME cname.vercel-dns.com` for `www`).

Until the DNS moves, GitHub Pages keeps serving the static build from `main`.
That build has no `/api` behind it — it renders the loading state and then an
error with a retry button. To make the Pages copy work in the meantime, set
`VITE_API_BASE=https://<your-app>.vercel.app` as a build variable in the Pages
workflow and the static copy will call the Vercel API cross-origin (add that
origin to `API_ALLOWED_ORIGINS`).

## 3b. The GitHub Pages copy

Pages cannot run a function, so that workflow renders every public URL at build
time instead (`npm run prerender`) and the client does full page loads there.
Build it with:

```bash
VITE_STATIC_HOST=1 npm run build
npm run prerender      # 247 documents, one per URL, plus dist/404.html
```

Those pages are rendered from the same `ssr-dist/` bundle the Vercel function
imports, and reading uses the publishable key when no service key is present, so
CI needs no secrets.

## 4. What is protected, and how

- `POST /api/auth/login` checks the password with `dashboard_login` (bcrypt,
  lockout after five failures, `last_login_at`), then issues a **JWT bearer**
  signed with `AUTH_JWT_SECRET`, valid for 15 minutes.
- The JWT carries the dashboard **session id**; every privileged call forwards
  it as `x-dashboard-session`, so the database re-checks the session and a
  revoked session stops working immediately.
- `/api/admin/*` needs the `settings` permission from the role.
- Public reads are filtered to `status = Publish` **on the server**. The service
  key bypasses row-level security, so those filters are the security.
- The auth and audit tables are refused by the database itself
  (`dashboard_db_protected_tables`).

## 5. Local development

```bash
npm install
cp .env.example .env.local     # fill in the two secrets
npm run dev                    # http://localhost:5173 — /api is served by Vite
```

The `/api` routes are served during development by the same router production
uses (a Vite middleware, `vite.config.ts`), so there is no second implementation
to drift. `.env.local` is git-ignored.

## 6. Checks before you push

```bash
npm run typecheck        # tsc --noEmit over src, api and the server
npm run test:api         # 17 tests: tokens, guards, draft filters, CORS, caps
npm run test:dashboard   # 37 tests: the Database console and its data tools
npm run build            # sitemap → typecheck → vite → static pages → metadata
```
