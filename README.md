# Nextsaga

**The Anime Anticipation & Live Release Radar**

> **Non-commercial prototype — live TMDB, MyAnimeList, and AniList integrations with clearly labelled fictional sample data when no `TMDB_TOKEN` is configured.**

Nextsaga is an event-driven anime discovery and upcoming-release tracker built around **release events** rather than static catalog pages. Every date keeps its true precision (`EXACT`, `DAY`, `MONTH`, `SEASON`, `YEAR`, or `TBA`), separates Japanese TV broadcasts from regional streaming availability, and converts exact times into the viewer's local timezone.

Live deployment: https://nextsaga.vercel.app

---

## Core Features

- **Apex (`/`):** Editorial hero slider featuring top upcoming premieres with live countdowns (only when an `EXACT` UTC timestamp is known). Auto-rotates while respecting `prefers-reduced-motion`, and lets visitors pin any upcoming title to the hero in `localStorage`.
- **Radar (`/radar` and `/`):** Viewer-local 7-day release schedule grouped by the visitor's browser timezone (`Intl.DateTimeFormat`), distinguishing Japanese TV broadcasts from verified streaming/theatrical releases, paired with **Top 10 anime** (`This week` and `All time` from TMDB).
- **Horizon (`/horizon`):** Upcoming releases grouped into `This season`, `Next season`, `Later`, and `Date not announced` (`TBA`), with a season-jump strip, format filters (`TV`, `Movies`, `OVA`, `ONA`, `Specials`), and genre/tag filters—implemented with plain links so filtering works without JavaScript.
- **Title Pages (`/anime/[slug]`):** Release timeline with source evidence and date-change history, AniList season structure with TMDB episodes placed by Japan air date, characters and cast, staff, recommendations, and official YouTube trailer link-outs.
- **Search (`/search`):** Direct search across TMDB Japanese-language animation (TV and film) with an `Upcoming` filter, pagination, and in-app rate limiting (`20/min`).
- **My Universe (`/my-universe`):** One-click follow/unfollow persisted in `localStorage`—no accounts or cookies. Surfaces upcoming milestones and date changes for followed titles.
- **Date-Change History (`/api/history/refresh`):** Cron job (`vercel.json`, every 6 hours) that snapshots release windows to a private Vercel Blob store so postponements and date changes are preserved rather than silently overwritten.

---

## Data Sources & Attribution

Nextsaga enforces a strict provenance and licensing gate documented in [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md):

| Source | Role | Notes |
|---|---|---|
| **TMDB** (`TMDB_TOKEN`) | Catalog, upcoming feed, search, trending (`This week` / `All time`), backdrops, cast/crew, YouTube trailer keys, hotlinked `image.tmdb.org` artwork | Non-commercial use only; attribution required. Without `TMDB_TOKEN`, the app falls back to clearly labelled fictional fixtures (`lib/seed.ts`). |
| **MyAnimeList API v2** (`MAL_CLIENT_ID`) | Expected weekly Japan broadcast slots and announced TV seasons, new series and films, with the list counts that rank them (`/anime/ranking?ranking_type=upcoming`) | Optional. Matched to TMDB titles; no MAL images are used. |
| **AniList GraphQL** (`lib/anilist.ts`) | Title-page characters (hotlinked `s4.anilist.co` pictures) and season/sequel structure | Cached 6 hours; never called during builds; rate-limited to respect AniList's degraded 30 req/min limit. |

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20.19`
- **npm**

### Local Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/Soul-Ninja/nextsaga.git
   cd nextsaga
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   - `TMDB_TOKEN`: TMDB API Read Access Token (non-commercial). Leave blank to run with labelled fictional sample data.
   - `MAL_CLIENT_ID`: *(Optional)* MyAnimeList Client ID (server-side only) for weekly broadcast times and announced `"Season N"` sequels.
   - `NEXT_PUBLIC_SITE_URL`: Public URL used for `sitemap.ts` and metadata (defaults to `http://localhost:3000`).
   - `CRON_SECRET` / `BLOB_READ_WRITE_TOKEN`: *(Optional, production/Blob only)* Enables date-change history snapshots via `/api/history/refresh`.

3. Start the development server:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

---

## Scripts & Checks

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run typecheck` | Run TypeScript type checking (`tsc`) |
| `npm run lint` | Run ESLint (`eslint .`) |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run e2e` | Run Playwright end-to-end tests (install Chromium first with `npx playwright install chromium`) |

---

## Project Structure

- `app/` — Next.js App Router pages and UI components (`/`, `/radar`, `/horizon`, `/my-universe`, `/search`, `/anime/[slug]`, `/about`, `/privacy`, `/terms`, `/rate-limited`, `/api/history/refresh`).
- `lib/` — Domain types (`types.ts`), validation (`validate.ts`), data loaders (`data.ts`), provider clients (`tmdb.ts`, `mal.ts`, `anilist.ts`, `extras.ts`), scheduling & formatting (`radar.ts`, `horizon.ts`, `showcase.ts`, `countdown.ts`, `universe.ts`), and history/rate-limit helpers (`history.ts`, `historyStore.ts`, `rateLimit.ts`, `firewallLimit.ts`).
- `e2e/` — Playwright user-journey tests.
- `docs/` — Data source register and asset policy (`docs/DATA_SOURCES.md`).
- `proxy.ts` — Vercel Firewall request check for `/search` and `/anime/*`.

---

## Rate Limiting on Vercel

Search and title pages are rate-limited per visitor IP using Vercel Firewall (`proxy.ts` + `lib/firewallLimit.ts`, `RATE_LIMIT_ID = 'pages'`). Over the limit, visitors are rewritten to Nextsaga's `/rate-limited` page (HTTP `429`) while keeping their requested URL in the address bar.

1. Vercel dashboard → your project → **Firewall** → **Rules** → **+ New Rule**.
2. **If** `@vercel/firewall` · Rate limit ID `pages` (must match `RATE_LIMIT_ID` in `lib/firewallLimit.ts`).
3. **Then** Rate Limit: fixed window (e.g. 60 seconds, 100 requests, keyed by IP), keeping the default `429` action.
4. Save and **Publish**.

On Vercel Hobby (one rate-limit rule per project), replace any older path-based rule on `/search` or `/anime/*` so Vercel does not intercept with its generic 429 page first. Link prefetches (`next-router-prefetch`) are excluded, and if the firewall check fails or exceeds 400 ms, pages load normally. Search also enforces an in-app limit of 20 requests per minute.

---

## Governing Documents

1. [`AGENTS.md`](AGENTS.md) — Engineering rules, time/release-state invariants, checks, and sign-off boundaries.
2. [`PROJECT_PLAN.md`](PROJECT_PLAN.md) — Product requirements, acceptance tests, domain model, architecture, and decisions.
3. [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) — Provider evaluation register, provenance hierarchy, and asset/copyright rules.
