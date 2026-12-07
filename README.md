# Nextsaga
**The Anime Anticipation & Live Release Radar**

> **Functional prototype — live TMDB integration, with labelled fictional samples when no token is configured. Not approved for public launch.**

Nextsaga is an event-driven anime discovery and upcoming-release experience: **Apex** (flagship premiere), **Radar** (daily local-time airing schedule), **Horizon** (future releases), **My Universe** (personal follows) and **Pulse** (post-MVP community anticipation).

## Documents
1. [`AGENTS.md`](AGENTS.md) — how to work: hard rules, time and release-state rules, checks, sign-off boundaries.
2. [`PROJECT_PLAN.md`](PROJECT_PLAN.md) — what to build: requirements, acceptance tests, domain model, architecture, design, phases, tickets, release checklist, decisions.
3. [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) — provider evaluation, provenance and copyright gate.

## Current status
- Data: **TMDB** (approved for non-commercial use). Copy `.env.example` to `.env.local` and set `TMDB_TOKEN` to load live data; without it the site shows labelled fictional samples. Set `MAL_CLIENT_ID` as well to add expected weekly broadcast times from **MyAnimeList** (allowed within its guidelines). AniList is pending a reply. On Vercel, a private Blob store plus `CRON_SECRET` turn on date-change history (see `.env.example`).
- Data model, validator and fictional fixtures: in `lib/` (NW-002).
- Checks: `npm run typecheck`, `npm run lint`, `npm test` (unit), `npm run e2e` (browser tests; first run `npx playwright install chromium`). CI runs all of them on every push.
- Radar (this week in your local time) on `/`, using fictional data. Run `npm run dev` and open http://localhost:3000.
- One-click follows (saved in this browser) and My Universe at `/my-universe`.
- Horizon at `/horizon`: upcoming titles by season, filterable by format.
- Featured premiere (Apex) with countdown on `/`, title pages at `/anime/[slug]`, title search at `/search`, and an About page at `/about`.
- With `TMDB_TOKEN`, search queries TMDB TV and movies directly, including Japanese-language animation outside the upcoming feed. Release details are loaded in batches of four: upcoming dates and TBA production entries appear first, with an Upcoming filter. Future season premiere dates are read even when no next episode is listed. Pagination preserves the query/filter; partial detail failures show a warning. Search results open `/anime/tmdb-tv-ID` or `/anime/tmdb-movie-ID` on demand. A TV record and its movies remain separate titles, with a link to search matching upcoming titles instead of guessing franchise relationships.
- Follows still store IDs locally, with public title labels in a separate localStorage key so out-of-feed titles remain visible after reload. No episode facts are cached in browser storage; open the title to load its release details.
- The weekly feed is still a limited discovery selection and reads only the next episode per series. Exact airing times, full weekly coverage and date-change retention need further work. No database or deployment is included.
- First milestone: **NW-001** (data rights and coverage), in parallel with mock-only prototype work.

## Rate limiting on Vercel

Search and title pages are rate-limited by the Vercel Firewall, counted per visitor IP. `proxy.ts` asks the firewall on each request and, over the limit, shows Nextsaga's own "Too many requests" page (`/rate-limited`, status 429) instead of Vercel's. One dashboard rule drives it:

1. Vercel dashboard → the project → **Firewall** → **Rules** → **+ New Rule**.
2. **If** `@vercel/firewall` · Rate limit ID `pages` (must match `RATE_LIMIT_ID` in `lib/firewallLimit.ts`).
3. **Then** Rate Limit: fixed window, for example 60 seconds and 100 requests, keyed by IP. Keep the follow-up action as the default 429.
4. Save, then **Publish**.

Hobby allows one rate-limit rule per project, so this replaces a path-based rule (for example one on `/search` and `/anime/*`). Delete or disable the old rule, or it will keep answering with Vercel's own 429 page first. If the rule is missing or the check fails or takes over 400 ms, the page loads normally. Link prefetches are not counted. Search also keeps its own in-app limit (20 per minute) with a countdown.
