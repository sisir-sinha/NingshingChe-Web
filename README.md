# নিংশিং চে — redesign

Vanilla TypeScript single-page app (no framework) for ningshingche.com.

- **Routing:** History API (`pushState` / `popstate`) — clean URLs, no `#`. See `src/router.ts`.
- **Sliders:** Swiper (hero, featured, videos, authors, PDF shelf).
- **Icons:** Font Awesome via CDN (`index.html`).
- **Typeface:** Mekholi, loaded from the Mekholi-Fonts GitHub Pages site (`@font-face` rules in `src/styles/base.css`).
- **Build tool:** Vite. Light/dark theme, mobile-first layout.

## Run

```bash
npm install
npm run dev        # development server  → http://localhost:5173
npm run build      # type-check + production build into dist/
npm start          # serve dist/ with SPA fallback → http://localhost:4173
```

## Routes

| URL | Page |
| --- | --- |
| `/` (`?page=2`) | Home |
| `/2025/06/slug.kehem` | Article (same URLs as the current site) |
| `/category/:name`, `/tag/:name` | Listings |
| `/featured` (also `/ফিচার্ড`), `/recent` | Listings |
| `/author/:name`, `/lekhok` | Author profile, all authors |
| `/pdf`, `/read_pdf/:id` | PDF shelf, reader |
| `/search?q=` | Search |
| `/about-us`, `/blog_submission`, `/social-activities` | Static pages |
| anything else | 404 page |

## Deploying (important for History API routing)

The server must return `index.html` for every path that is not a real file,
otherwise refreshing a deep link gives a 404.

- **GitHub Pages:** `.github/workflows/deploy-pages.yml` builds and publishes on every push to `main`.
  It sets `BASE_PATH` automatically (`/NingshingChe-Web/` on github.io, `/` with a custom domain)
  and copies `index.html` to `404.html` so deep links load. Note that GitHub Pages answers those
  deep links with HTTP status 404, which search engines and link previews may not like.
- **Sub-folder hosting elsewhere:** `BASE_PATH=/folder/ npm run build`.
- **Node:** `npm start` (`server.mjs`, no dependencies).
- **Apache:** `public/.htaccess` is copied into `dist/` automatically.
- **Netlify / Cloudflare Pages:** `public/_redirects` is included.
- **Nginx:** `location / { try_files $uri /index.html; }`
- **Django (current backend):** add a catch-all URL pattern that renders `dist/index.html`.

## Project layout

```
index.html              shell, fonts, Font Awesome CDN
server.mjs              production static server with SPA fallback
public/data/            content snapshot (JSON) taken from the live site
src/main.ts             route table + bootstrap
src/router.ts           History API router
src/api.ts              data layer — the only file to change for a real API
src/strings.ts          all interface text in one place
src/sliders.ts          Swiper setup
src/components/         header, footer, cards, sidebar widgets
src/pages/              one module per page
src/styles/             base / layout / components / pages CSS
```

## Connecting the backend

`public/data` is a static snapshot (50 articles, 27 authors, 6 PDFs).
Swap the functions in `src/api.ts` for real endpoints and keep the shapes in `src/types.ts`.

The comment form and the article-submission form validate input but do **not**
send anything yet: `submitComment()` and `submitArticle()` in `src/api.ts`
are stubs that need your POST endpoints (and CSRF token).

## Accounts, forum, music

All three use Supabase — see “Supabase (live data)” at the end of this file. Code: `src/auth.ts`, `src/forum.ts`, `src/player.ts`.

## Navigation

Main menu items are in `NAV` (shown as a row under the logo) and the categories listed under "আরাকউ" in `CATEGORIES`, both at the top of `src/components/header.ts`.

## Account deletion (`/delete-account`)

The text is in `src/content/delete-account.md` (same format as the privacy policy). Linked from the footer and the privacy policy. Use `https://ningshingche.com/delete-account` as the account deletion URL in Google Play.

## Privacy policy (`/privacy-policy`)

The text is in `src/content/privacy.md` (headings, bullets, numbered lists, **bold** and links are supported). Linked from the footer and the register page.

## Custom domain

The site is served from **https://ningshingche.com** (GitHub Pages custom domain, set in *Settings → Pages*; `public/CNAME` records it). The workflow reads the base path from GitHub on every run, so the same build works on the domain root and on `github.io/<repo>/` — but a new run is needed after the domain is added or removed (push a commit or use *Run workflow*). `npm run build` also writes `sitemap.xml` and `robots.txt` (`scripts/sitemap.mjs`, address from `SITE_URL`).

## Supabase (live data)

The site reads and writes everything through Supabase; there are no content files in this repository any more.

| What | Where in Supabase |
|---|---|
| Articles, categories, authors | `blogs` (status `Publish`), `categories`, `authors` |
| Home slider / featured / special picks | `blogs.is_slider`, `is_feature`, `is_special_article` |
| PDF books, videos, sidebar banner | `pdf_books`, `videos`, `settings.ad_image_url` / `ad_link_url` |
| Music | `music_tracks` |
| Comments | `comments` (sent as `Unpublish`, shown once published in the dashboard) |
| Article submissions | `submitted_blogs` (sent as `Pending`) |
| Forum | `forum_*` tables through the `forum_*` database functions |
| Accounts | Supabase Auth (e-mail + password, Google) and `profiles`; pictures are uploaded to ImgBB (`IMGBB_KEY` in `src/config.ts`) |
| View counts | `content_view_record()` |

- Connection settings: `src/config.ts` (project URL and **publishable** key — both public by design). Never add the database password or a secret key to this project.
- Access rules live in the database (row-level security). `src/sanitize.ts` cleans all HTML that comes from the database before it is shown.
- Changes made in the dashboard appear on the site on the next page load. The sitemap is rebuilt from the database on every deploy and once a day by the scheduled workflow.
- SQL that was applied for the website is kept in `supabase/`.
- In Supabase → Authentication → URL Configuration, set **Site URL** to `https://ningshingche.com` and add `https://ningshingche.com/**` to **Redirect URLs**.

### Social previews and crawler metadata

The build creates crawler-readable HTML with Open Graph and Twitter Card tags for published articles, authors, categories, tags, forum discussions, PDF books and public static pages. Facebook, Messenger, WhatsApp and other services read Open Graph; X reads Twitter Card tags. The SPA also updates tags when navigating in the browser. The sitemap and these static previews are refreshed on each deployment and by the daily GitHub Pages workflow. New or changed Supabase content may need the next build before a social crawler sees its updated preview. Social platforms can also cache older previews. Login, registration, profile and search pages are marked `noindex`.

Run `npm run test:metadata` after building to verify generated tags. A metadata-fetch failure stops the build instead of silently publishing incomplete previews.

### Editorial dashboard

The editorial dashboard from [`sisir-sinha/ningshingche`](https://github.com/sisir-sinha/ningshingche/tree/main/backend) is available at `/dashboard/`. It uses the existing Supabase-backed dashboard accounts, session validation, roles and row-level policies; reader accounts are separate. Its original internal hash navigation is retained inside the standalone dashboard. No service-role or database credentials are shipped. The dashboard uses external CDNs for its editor, icons and charts.

The existing production schema was checked without altering it: all 19 dashboard table endpoints and their setup-probe columns respond, and all 35 public tables have row-level security enabled. This is not a substitute for an authenticated permissions or write test. The report queue is deliberately disabled: production's report policy currently excludes dashboard-token sessions and its `dashboard_moderate_report` RPC/audit table are missing. An empty RLS result must not be presented as “no reports.” Reader-book submissions are now available in the PDF Books panel through protected review RPCs. The missing report APIs have not been installed; review their upstream migrations before deploying them. Review and test those migrations before deployment. Never apply the old seed migration to an existing installation without reviewing it.

### Reader dashboard

Signed-in readers can open `/my-dashboard/` from the account menu. It is separate from the editorial administration dashboard. It shows contributor and view totals, a 30-day Chart.js graph, submitted articles, uploaded songs, comments, forum activity, notifications, and editor messages. Readers can mark notifications/messages read, send a text message to editors, refresh, and open profile editing or article submission. Reads are scoped to the signed-in user's ID and rely on Supabase RLS; no service key is used. Lists currently show the latest 200 items (forum activity: 50). Unavailable data is shown as an error rather than as zero.

The reader dashboard provides separate article, music and book submission forms. Articles go to `submitted_blogs` with Pending status; songs are published immediately by the existing `music_tracks` policy; books go to `reader_book_submissions` and are published only after an editor with Books permission approves them. Audio and PDF files go directly to Satoru (`https://upload.satoru.click/user/api.php`, Catbox-compatible multipart); text and metadata go to Supabase, and optional song cover images go to ImgBB. Satoru files are public to anyone with their URL, even before review, and are limited in the web form to 200 MB. Users must have publishing rights for their content. Images are never placed in Supabase Storage by these forms. A successful external upload cannot currently be deleted by the site; failed database saves can be retried in the same form without reuploading.

The connected database has an existing UGC guard requiring acceptance of the current Terms. Its missing acceptance infrastructure was installed as Supabase migrations `reader_terms_gate`, `reader_book_submissions`, and `book_upload_host_compatibility`; those recorded SQL statements are in `supabase_migrations.schema_migrations`. The Terms prompt fetches the server-owned version and URL and records acceptance only after the reader chooses to agree. The book RPC also checks publishing restrictions and a complete profile before uploading. The new tables use RLS; submitting requires a reader session and book review requires a valid editorial dashboard session and Books permission. These changes also let the existing comment and forum guards verify acceptance instead of calling a missing function.

Not yet full Android parity: message attachments, article editing and the contributor leaderboard remain unimplemented on the web.

### Reader profile fields

The profile editor reflects the production `profiles` columns: display name, account email (read-only), first and last names, picture (ImgBB), about, phone, address, Facebook ID, designation, location, website and notification preference. ID, timestamps and the ImgBB deletion URL are managed by the system rather than entered manually. `profile_completed` is calculated on save from first and last names, picture, email, about, phone, address and designation; the remaining fields are optional. All profile values are saved together in one Supabase operation under the reader's own RLS policy.

### Public reader profiles and messages

Editorial users with Registered Users permission can open a conversation directly from the Users list or a reader's detail view. Messages use the existing private `admin_messages` thread in the reader dashboard. Readers may opt in from their profile to publish their display name, photo, designation and biography; email, telephone and address are not public. Public profiles are off by default. Opting out immediately stops the profile API returning those details. Public profile pages are noindex and use generic static social metadata to avoid retaining personal information after opt-out. GitHub Pages static paths are created at build time, so a newly enabled profile link may not work on a direct visit until the next (daily) build. Existing published paths show a not-found page once disabled.

### Blog editor

Other tags are chips: comma, Enter or Tab adds a tag, and Backspace removes the last chip when the input is empty. The blog editor preserves supported inline styles across HTML and visual modes. Select an image and use the resize button to set its pixel or percentage width. The Ω button opens the symbol picker. For safety, scripts, style blocks, external CSS and unsupported CSS properties are removed; use safe inline styles for formatting. Existing unsafe or unsupported markup may not round-trip unchanged, so review a preview before saving. The blog editor refuses to load if its HTML sanitizer is unavailable rather than risk silently overwriting markup.
