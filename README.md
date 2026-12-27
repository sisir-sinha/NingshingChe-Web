# নিংশিং চে

Vue 3 + TypeScript site for ningshingche.com. Pages are **server-rendered** on
Vercel, the database sits behind an API, and the browser never holds a key.

- **Framework:** Vue 3 (`<script setup>`, TypeScript) + Vue Router, single file components.
- **Rendering:** one app, two entries — `src/entry-server.ts` renders HTML per request, `src/entry-client.ts` hydrates it. Same components, no second implementation.
- **Icons:** Font Awesome via CDN (`index.html`).
- **Carousels:** Swiper.
- **Typeface:** Mekholi, loaded from the Mekholi-Fonts project (`@font-face` in `src/styles/base.css`).
- **Shell:** the content column is 80% of the window (88% on a tablet, full width with a gutter on a phone).
- **Build tool:** Vite.

## Run

```bash
npm install
cp .env.example .env.local    # then fill in the two secrets
npm run dev                   # http://localhost:5173 — SSR, /api and HMR
npm run build                 # typecheck → client build → SSR bundle → static pages → metadata
```

`npm run dev` renders on the server exactly as production does — the middleware in
`vite.config.ts` loads the same render module the Vercel function imports.

## How a page is produced

1. The function (`api/ssr.ts`) receives the request, calls `render(path)`.
2. `render()` creates a router, awaits every page's data through `useAsync`'s
   `onServerPrefetch`, and calls `renderToString`.
3. Reads go through the API router **in-process** (`setServerTransport`) — only
   `/api/public/*` is reachable from a render, so no page can touch a staff route.
4. The responses are serialised into `window.__NC_STATE__`; the browser replays
   them instead of refetching, which is what lets the first client render match
   the markup already on screen.
5. `useMeta` fills the `<head>` for the page — title, description, canonical, OG —
   resolved *after* rendering, so an article's own title is what a crawler reads.

While a page waits on new data (a navigation, a page of results) it shows a
skeleton shaped like that page — hero, card grid, article prose, book covers —
not a generic spinner. See `src/vue/components/Skeleton.vue` and the `variant`
prop on `AsyncState`.

## Routes

| URL | Page |
| --- | --- |
| `/` | Home (hero, categories, latest, featured, special, authors, books) |
| `/2026/12/slug.kehem` | Article |
| `/recent`, `/featured` (also `/ফিচার্ড`) | Listings |
| `/category/:name`, `/tag/:name`, `/author/:name`, `/search?q=` | Listings |
| `/lekhok` | All authors |
| `/pdf`, `/read_pdf/:id` | Book shelf and reader |
| `/forum`, `/forum/:id` | Forum and topic |
| `/music` | Music |
| `/about-us`, `/contact`, `/social-activities`, `/blog_submission`, `/privacy-policy`, `/delete-account` | Static pages |
| `/admin` | Staff console (bearer token, client-only) |
| anything else | 404 page, answered with a 404 status |

## Checks

```bash
npm run typecheck        # tsc --noEmit over src, api and the server
npm run test:api         # 17 tests: tokens, guards, draft filters, CORS, caps
npm run test:ssr         # 6 tests: rendering, per-page head, 404 status, no secrets in HTML
npm run test:dashboard   # 37 tests: the Database console and its data tools
npm run build            # everything above must pass before this finishes
```

## Two hosts, two ways of rendering the same pages

| Host | How a page arrives |
| --- | --- |
| **Vercel** (the domain) | rendered per request by `api/ssr.ts`, cached 60s at the edge — always current |
| **GitHub Pages** (fallback) | rendered at build time by `npm run prerender` into 247 documents, one per URL |

Neither uses hash routing: every URL is a real path (`/forum`, `/2026/12/slug.kehem`),
there is no `#/` anywhere, and the router uses the History API. On Vercel, links are
client-side navigations; on the static host every link is an ordinary page request,
because there is no API behind it to fetch from.

## Deploying

Vercel is the deployment: static assets from `dist/`, `api/[...path].ts` for the
API, `api/ssr.ts` for every page. See `DEPLOY.md`.

GitHub Pages still builds the same sources and serves the static copy (the app
mounts in the browser, since Pages cannot run functions). Deep links work through
the generated `404.html`.
