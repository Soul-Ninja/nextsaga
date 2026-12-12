# NEXTSAGA — Project Plan

> **Status:** Planning / pre-implementation. Nothing here asserts that code exists.
> **Version:** 1.3 · 2026-11-16 (merges the former PRD, architecture, design system, roadmap, QA checklist and decision log; architecture simplified per DEC-008)
> **Tagline:** The Anime Anticipation & Live Release Radar
> **Core principle:** We are not building a place to look up anime. We are building a place to look forward to anime.

How to work is in `AGENTS.md`. Data and asset rights are in `docs/DATA_SOURCES.md`.

## 1. Summary
**UX-first directive:** functional completeness, intuitive navigation and accurate release information take precedence over visual effects. Build a minimal, polished interface that works on touch, keyboard and low-end devices; validate it with anime fans; then layer in optional signature motion. The product **must be useful with every animation turned off**. This rule supersedes any conflicting emphasis elsewhere.

Nextsaga is an anticipation-first anime discovery and release platform: an editorial flagship premiere (**Apex**), a timezone-correct daily broadcast console (**Radar**), a navigable future-release timeline (**Horizon**), a personal collection of anticipated titles (**My Universe**) and, once a real audience exists, a first-party anticipation leaderboard (**Pulse**).

**Release center of gravity:** a *release event*, not a catalog record. A title can have a TV broadcast, a streaming debut in a region, a theatrical opening in Japan, a trailer debut or a release-date announcement. Each is a distinct event with its own evidence and precision.

### Core user jobs
1. **Right now:** what's airing today, and at what time in my timezone?
2. **Next:** what anime, sequel or movie is coming soon or later?
3. **Mine:** what changed about the anime I'm waiting for?
4. **Event:** what happens when a major premiere approaches or arrives?

### Audience
- **Weekly watcher:** next Japanese broadcast and known regional streaming release, in local date/time.
- **Season explorer:** what's arriving this/next season; quick filters; trailer and studio information where licensed.
- **Franchise fan:** follow a sequel or movie despite an unconfirmed date; see new announcements.
- **Premiere enthusiast:** a major launch event with countdown, source-backed status and a shareable page.

### Not in the first public release
Rebuilding MAL/AniList libraries, review scores, forums or episode-completion tracking; chat, comments, watch parties or a social network; accounts and cross-device sync; push/email notifications; recommendation engine; native mobile apps; Pulse from first-party metrics; 3D tilt, parallax, particles and elaborate transitions; piracy or unverified streaming links; AI-generated fake posters; fake countdowns, fabricated hype metrics or viewer numbers; any provider, artwork or data without approved rights.

## 2. Scope
| Pillar | User outcome | After initial validation |
|---|---|---|
| **Apex** | Feel the excitement of a marquee premiere | Rotating events, richer atmospheres |
| **Radar** | Find local upcoming episode broadcasts quickly | Regional streaming feeds, opt-in alerts |
| **Horizon** | Navigate upcoming seasons and TBA titles | Milestone exploration, personalized suggestions |
| **My Universe** | Follow titles without friction | Accounts, cross-device sync, notifications |
| **Pulse** | See rising anticipation | Deferred; first-party follows and momentum ranking with abuse controls |

### Requirements
- **R-00 UX-first interaction contract [MVP blocker].**
  - A new user identifies where to check today's airings, upcoming anime and followed titles without a tutorial (target ~3 seconds of orientation; measure, don't assume).
  - Follow/unfollow directly from a card with one action, immediate feedback and browser persistence; no account.
  - Main navigation is obvious on small screens; any core destination is at most two steps from Home; nothing important lives only behind hover.
  - Essential date, episode, source confidence and broadcast-vs-streaming context are visible without an accordion or animation. Secondary filters and metadata sit behind optional controls.
  - A visually finished but functionally incomplete feature **fails** review.
- **R-01 Global navigation [MVP].** Home, Radar, Horizon, My Universe. Pulse hidden or explicitly marked preview until real. Links are bookmarkable, keyboard accessible and retain query filter state where appropriate.
- **R-02 Apex [MVP, lightweight].** Editorially selected flagship release: title, kind of event, official artwork only if authorized, release date precision, source evidence, link to event, follow CTA. Exact countdown only with an exact trusted timestamp. Trailer is an optional verified authorized embed; no auto-playing sound. On TBA show status/milestone instead of a timer.
- **R-03 Radar [MVP critical].** 7-day selector anchored in the viewer's local zone and date; optional next/previous week. Shows episode number, title, channel/region qualifiers where verified, local time, event status and follow action. Sorted chronologically; handles simultaneous releases; separates Japanese broadcast from verified distribution releases. Missing event time is visibly unknown.
- **R-04 Horizon [MVP].** Views: current season, next season, next year, beyond/TBA. Filters: TV/movie/OVA, sequel/new adaptation/original, studio and genre where reliable. Explains source data limitations. Presents `YYYY`, season or TBA accurately. Every card links to a meaningful detail page.
- **R-05 Detail and premiere event [MVP].** Title summary, stage of release, evidence and date precision, authorized images/trailers, milestones/change history, follow CTA and official links. Dedicated premiere view for exact-date major events: Before -> Broadcast window -> Post-broadcast, where `available to stream` is a separate verified status. A clock reaching zero must not imply availability in all regions.
- **R-06 My Universe [MVP].** Follow/unfollow without login; persist locally; list followed items with the next verifiable milestone/event. Empty and reset states. Say plainly that follows live in this browser only; no promise of cross-device sync before accounts exist. Import/export is deferred (section 6).
- **R-07 Release intelligence [basic at first].** Store meaningful metadata changes, especially date changes and delays; show source and time. Surface changes on My Universe. Notification delivery is out of MVP.
- **R-08 Pulse [post-beta].** Aggregate consent-respecting unique follows, compare rolling periods, require a minimum eligible sample, define transparent ranking and privacy rules, implement abuse controls. Editorial picks are clearly labeled until first-party metrics are meaningful.
- **R-09 Source attribution [MVP blocker].** Every publishable time-sensitive claim has a source URL, checked-at timestamp and applicable region, or is labeled uncertain/editorial. On errors show a last-updated indicator without overstating current availability.
- **R-10 Search/SEO [MVP].** Visible title search with no-results state and keyboard access; indexable pages for series and public release events (subject to licensed content), page metadata, canonical pages, structured data where accurate, shareable event URLs, correct Open Graph previews.

### Homepage composition
1. Global navigation: Nextsaga, Radar, Horizon, Pulse (only when live), My Universe.
2. **Apex:** responsive, accessible marquee event with truthful countdown/date display. On mobile it is compact enough that the next airing is reachable immediately.
3. **Today's Radar:** viewer-local schedule and 7-day selector, without excessive scrolling.
4. **Upcoming Horizon:** current season, next season, next year, beyond/TBA.
5. **Discovery:** editorial picks until genuine first-party signals exist.
6. **My Universe preview:** followed events for returning users; a discovery invitation for new users.
7. Footer: methodology, data attribution, content credits, privacy, contact, correction channel.

### User journeys
- **UJ-01 See today's releases.** Home -> Radar -> local day -> title and episode -> event -> follow. Success: next relevant airing identified in under 10 seconds in moderated testing.
- **UJ-02 Follow an upcoming TBA release.** Horizon -> filter by year/TBA/studio -> title -> follow -> My Universe. Success: no invented countdown; title stays followable at `TBA` or year/season precision.
- **UJ-03 Experience a premiere.** Apex -> premiere page -> verified time and context -> optional trailer -> follow -> state transition only when evidence justifies it.
- **UJ-04 Respond to a postponed premiere.** Refresh detects official change -> editorial validation where appropriate -> change log -> updated countdown or `Delayed` -> My Universe change badge. Success: previous date is not silently overwritten.
- **UJ-05 Offline or upstream outage.** Return with browser cache -> see most recent known information and its `last updated` timestamp -> no unsupported live/availability claims -> retry without data loss.

## 3. Vocabulary and copy
- `ANNOUNCED`: officially disclosed, no reliable specific release window.
- `IN_PRODUCTION`: formally in production, possibly still without a date.
- `SCHEDULED`: planned release with a precise or partial window.
- `DELAYED`: prior commitment moved or postponed.
- `BROADCAST_AIRING` / `BROADCAST_AIRED`: TV broadcast timing only.
- `STREAMING_CONFIRMED` / `STREAMING_AVAILABLE`: explicit region/platform-specific verification.
- `RELEASED`: event completed within its defined scope (not necessarily globally accessible).
- `UNKNOWN`: insufficient evidence; never force a confident label.

**Prefer:** `Airs in Japan at 8:00 PM IST`, `Streaming time not yet confirmed`, `Streaming release not confirmed for your region`, `Expected Fall 2027`, `Release date TBA`, `Delayed—new date pending`.
**Avoid:** `Out now everywhere`, `Confirmed` without evidence, `12,480 fans waiting` unless genuinely measured, second-level countdowns to speculative windows.

## 4. Acceptance tests (must pass)
0. A first-time user locates Today's Radar, finds a coming title and follows it on mobile without instruction; friction is observed and documented, not inferred from a screenshot.
1. A user in Asia/Kolkata and a user in America/Los_Angeles see correct local dates for the same UTC event.
2. An event at 00:15 Japan time groups under the viewer's day, even when that is the previous calendar day.
3. `Fall 2027` and `TBA` do not display ticking countdowns.
4. A broadcast event passing its scheduled time does not claim streaming availability.
5. A date postponement updates the display and preserves change history.
6. All key actions work on touch, keyboard, screen reader and `prefers-reduced-motion`.
7. User can follow, refresh, go offline and retain follows; a corrupt stored value does not crash the page.
8. Malformed provider payloads don't crash Home or show fictional fields.
9. Absent art or trailer yields a clean fallback.
10. Pulse doesn't display invented viewers or unsupported growth figures.

### Unassisted usability test
Run without explaining the interface, with at least 5 anime fans on the first prototype and 10–20 before public beta. Record time to completion, taps, wrong paths, confidence and confusion caused by timing labels. Do not prefill successful outcomes. Fix blocking friction before any visual upgrade.
1. "Find the next anime episode airing in your timezone and explain when it becomes watchable."
2. "Find a sequel announced for next year and follow it."
3. "Find a movie announced without an exact date—what does Nextsaga show?"
4. "A followed anime has been delayed. How would you know?"
5. "Return after closing the tab. Is your followed list still here?"

### Targets and metrics
- Next-airing discovery in **under 10 seconds** in observed tasks (a test target, not a guarantee).
- Real-user Core Web Vitals at 75th percentile: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1.
- Zero known wrong timezone/day conversions; no synthetic exact times for vague dates.
- Source-backed schedule accuracy and date-change latency tracked.
- Accurate last-updated indicator on every schedule view; errors and data age monitored.
- First-session follow rate and 7-day return rate: establish baselines rather than inventing growth claims.

## 5. Domain model
The source of truth is code, not this section:
- [`lib/types.ts`](lib/types.ts) — `Anime`, `ReleaseEvent`, `ReleaseWindow`, `SourceEvidence`, `Seed`. `ReleaseWindow` is a union per precision, so the compiler rejects an instant on a vague window.
- [`lib/validate.ts`](lib/validate.ts) — `seedProblems(seed)` checks every rule types cannot: UTC instants and real calendar dates, IANA timezones, ISO region codes, https sources, unique IDs and slugs, references, broadcast statuses only on broadcasts, streaming statuses only with a region and platform, no `SCHEDULED` + `TBA`, and `DELAYED` only with the previous window in `history`.
- [`lib/seed.ts`](lib/seed.ts) — fictional fixtures (`fictional: true`), one per edge case.

Follows are a `string[]` of anime IDs in localStorage (section 6). A distribution event without a region means unknown scope, not worldwide.

## 6. Architecture
**One Next.js app with its data in the repo.** Pages are statically rendered from a typed, hand-curated seed file. There is no database, API layer, ingestion service or admin UI until a trigger in the table at the end of this section is met. The first prototype runs on visibly labeled fixtures in the same shape. Accounts, Pulse and notifications remain post-beta.

- **Stack:** Next.js App Router, TypeScript, React, Tailwind CSS; Vitest + Playwright; lint, typecheck and CI before deployments. CSS transitions first; Motion for React only where it adds value. Installed so far: Next.js, React, TypeScript 6 (typescript-eslint does not support 7 yet), ESLint, Vitest and Playwright; no Tailwind. CI: `.github/workflows/ci.yml`.
- **Data:** one typed seed module holding `Anime`, `ReleaseEvent` and `SourceEvidence` records (section 5). A unit test asserts the invariants over the whole seed. Editing the file and committing is the editorial workflow; a rebuild publishes it. Git records who edited what. A changed date is appended to `ReleaseEvent.history` with its evidence, never overwritten, so the UI can show it.
- **Code layout:** start with one `lib/` folder: types, seed and pure functions (group by local day, precision label, next event for a title). Split into `catalog` / `events` / `provenance` / `personalization` modules when a file becomes hard to navigate, not before.
- **Routes:**
  - `/` — Apex + next release + Horizon entry points.
  - `/radar?date=YYYY-MM-DD` — viewer-local schedule; timezone preference stored separately; shared links explain temporal context.
  - `/horizon?window=next-season&format=movie` — indexable base pages with canonical handling.
  - `/anime/[slug]` — overview, sourced event list, follow button.
  - `/anime/[slug]/premiere/[eventId]` — exact event page, only when warranted.
  - `/my-universe` — browser personalization; no login.
  - `/pulse` — only after metrics are genuine and privacy-reviewed.
  - No `/api` routes: server components import the seed directly.
- **Rendering:** static generation with minimal hydrated controls; never hide schedule content behind JS-only fetching. Every schedule view shows each event's `lastVerifiedAt`, the build time and any known-unverified state.
- **Timezone:** the server cannot know the viewer's zone. Radar is rendered in Japan time, grouped by Japan day and labeled as such; on load the client regroups by the viewer's local day with `Intl.DateTimeFormat` and relabels. The day selector and `?date=` are handled client-side. Acceptance tests 1 and 2 run in Playwright with emulated timezones.
- **Client storage:** follows are a JSON array of anime IDs under one `localStorage` key. Read defensively: an invalid value becomes an empty list, never a crash. Tell users plainly that follows live in this browser only. Limit: only IDs are stored, so offline use (UJ-05) goes no further than what the browser itself has cached.
- **Ingestion pipeline (only once a provider is approved):** `Discover -> License/Permission Gate -> Fetch -> Validate -> Normalize -> Deduplicate -> Compare -> Verify -> Publish -> Monitor`.
  - Gate: if a source is `unknown`, `restricted` or `denied`, no production ingestion.
  - Fetch on the backend only, with bounded concurrency, retries, backoff and conditional requests where permitted.
  - Reject malformed or implausible records; quarantine them for review.
  - Never use an external provider ID as the only canonical identity; ambiguous cross-provider matches go to human review.
  - Record changes and their source rather than overwriting. Official announcements take precedence only after authenticity is checked; low-confidence records are labeled or withheld.
  - Invalidate only affected pages. Monitor source health, ingestion lag, failure count and stale schedules.
- **Security and privacy:** validate client inputs (search, query parameters, stored follows); escape or sanitize HTML; no secrets in the browser bundle; follows never leave the browser without consent. Protected editorial endpoints, cross-origin rules and rate limits apply once a server API exists. Pulse must document signal collection and retention before launch.
- **Reliability:** the failure mode of a static site is stale data, so freshness is always visible and nothing is fabricated when metadata is missing. Retries, per-source health, safe source disabling, migration rollback and feature flags arrive with ingestion and the database.

**Deferred until triggered**

| Piece | Add it when |
|---|---|
| Ingestion jobs and provider adapters | A provider is approved in `docs/DATA_SOURCES.md` |
| PostgreSQL and migrations | An approved feed is too large to hand-merge, or an editor who cannot commit needs to change data |
| `/api/v1/*` | A second client needs the data |
| Admin/editorial UI | A non-developer editor joins |
| IndexedDB and a service worker | My Universe must work offline with cached event data |
| Follow export/import | Users ask for it, or accounts are being planned |

## 7. Design
Cinematic anticipation plus broadcast-console clarity: an elegant dark aesthetic, sharp typographic hierarchy and restrained structural accents, without copying any existing brand. Tokens are proposals, subject to prototype and usability validation.

| Token | Proposed value | Role |
|---|---|---|
| `--bg` | `#09090D` | Obsidian surface |
| `--surface` | `#16161E` | Cards/dialogs |
| `--surface-raised` | `#20202B` | Hover/active layers |
| `--text` | `#F5F5F8` | Primary text |
| `--muted` | `#B6B6C3` | Secondary text |
| `--signal` | `#E83944` | Premiere urgency, selective CTA |
| `--pulse` | `#9675FC` | Anticipation visualizations |
| `--radar` | `#42D7C3` | Broadcast/confirmed signal |

- **Color and contrast:** check every text/background pairing, particularly over artwork. Never rely on color alone to convey release state. New UI reuses tokens and core components.
- **Layout:** small always-legible header; Apex with readable overlay over licensed artwork; Radar above the fold with day switcher, local timezone label and chronological rows; Horizon with uncluttered cards and easily reached filters; My Universe with next events, changed dates, empty and offline states.
- **Responsive:** design first for 360px-class widths and keyboard users. Mobile compresses Apex, stacks actions and avoids full-screen video. Tablet uses two columns where density allows. Respect user font scaling; no fixed-width cards that overflow.
- **Interaction:** follow buttons show an unambiguous active state and accessible name; seven-day navigation supports touch, keyboard and wrapping across weeks; TBA uses a milestone cue rather than a disabled timer; tooltips are supplements; release dates show local time with explicit context, and the original source timezone can be inspected.
- **Accessibility:** semantic links/buttons; visible keyboard focus; descriptive alt text for informative art, decorative art hidden from screen readers; dialogs with correct focus behavior; large tap targets; no autoplay audio; functional without WebGL/Canvas.
- **Motion tiers:**

| Tier | Usage | Rule |
|---|---|---|
| Base | Simple focus/hover/route polish | CSS, low overhead, no layout jank |
| Signature (after usability gate) | Apex reveal, featured card tilt, tasteful depth | Deferred until core flows pass tests; desktop capability gated |
| Atmosphere (post-beta candidate) | Embers/sakura/colors | Not required for MVP; lazy, optional, off for reduced motion and low-power profiles |

  Countdowns update once per second **locally** for exact trusted timestamps, not by API polling. Never animate core content into being invisible for several seconds. Avoid motion that mimics urgent warnings when none exists.
- **Components to build first:** `AppHeader`, `ApexSpotlight`, `EventCountdown`, `ReleasePrecisionLabel`, `WeekDaySelector`, `RadarRow`, `HorizonCard`, `EventSourceLink`, `FollowButton`, `ReleaseChangeBadge`, `StaleDataNotice`, `EmptyState`, `SkeletonCard`.

## 8. Phases and exit gates
Weeks are planning targets, not commitments; provider permission or licensing work can delay delivery. A blocked data license means live ingestion cannot ship; mock-only prototype work continues in parallel.

### Phase 0 — Product and feasibility (week 1)
- [ ] Approve product principles, first-audience definition and feature boundaries.
- [ ] Check product name, domain, brand conflicts and brand assets.
- [ ] Evaluate providers' current licenses, competing-product restrictions, rate limits, caching and commercial usage rights.
- [ ] Establish permission for images, trailer embeds and source attribution.
- [ ] Finalize editorial seed strategy if API access is incomplete.
- [ ] Sign off on the release-event data model and success criteria.

**Exit:** a viable, lawful path to sufficient content is documented; unresolved sources are not described as ready.

### Phase 1 — Functional UX prototype (weeks 2–3)
- [ ] Responsive wireframes: Home, Radar, Horizon, title detail/premiere, My Universe.
- [ ] Design tokens, card system, skeletons, empty/error/stale states.
- [ ] Functional mock-data flows for timezones, follows, countdown, TBA, delay, using visibly labeled mock data.
- [ ] Accessibility, keyboard-only, touch and reduced-motion variants.
- [ ] Global search, obvious navigation and one-click follow on cards.
- [ ] Unassisted tests with at least 5 anime fans; log errors and friction, then revise.

**Exit:** complete responsive prototype with truthful mock examples and validated navigation.

### Phase 2 — Core data and useful product (weeks 4–5)
- [ ] Typed domain entities and a seed file whose invariants are tested.
- [ ] Hand-curated events with source evidence; a provider adapter only if NW-001 approves one.
- [ ] Freshness timestamps, change history and correctness tests over the seed.
- [ ] Radar with local-time day grouping and status labels.
- [ ] Horizon with date precision and filters.
- [ ] Follow/unfollow via localStorage, personal feed.
- [ ] SEO-friendly route rendering with minimal client-side JS.

**Exit:** complete core product operating against approved data or openly labeled editorial seed data.

### Phase 3 — Usability gate and essential premiere experience (week 6)
- [ ] Fix the highest-impact issues from unassisted tests; re-test before cosmetic upgrades.
- [ ] Apex artwork and editorial feature selection, initially a lightweight static layout.
- [ ] Accessible countdowns based on exact verified timestamps.
- [ ] Event detail page with sources, status and official trailer when permitted.
- [ ] Premiere page states, postponement handling, credible share previews.
- [ ] Only basic, non-blocking motion.

**Exit:** release pages are accurate before, at and after a countdown reaches zero.

### Phase 4 — Quality and private alpha (week 7)
- [ ] Timezone, DST, date precision and region cases covered.
- [ ] Keyboard, screen reader, contrast, touch and reduced motion tested.
- [ ] Performance and security review; failure recovery verified.
- [ ] Content rights, SEO, privacy copy and attribution checked.
- [ ] Analytics and observability configured with privacy safeguards.

**Exit:** no critical unresolved correctness, safety, security or accessibility defects.

### Phase 5 — Public beta and iteration (week 8)
- [ ] Recruit 10–20 target users for structured alpha tasks.
- [ ] Measure first-session follow rate, return intent, release-find speed and confusion about broadcast vs streaming.
- [ ] Fix top task blockers; stage deployment and rollback.
- [ ] Open public beta with feedback and correction reporting.

**Exit:** users can repeatedly answer the core questions with trustworthy release information.

### Next up — planned for the week of 2026-11-23 (owner)
- [ ] UI polish pass by the owner (layout, typography, mobile header height), keeping the function-first rules in `AGENTS.md`.
- [ ] Friendly error page (`app/error.tsx`) and a degraded state for when TMDB is unreachable, instead of Next.js's bare "This page couldn't load".
- [ ] Deploy to Vercel: set `TMDB_TOKEN`, `MAL_CLIENT_ID` and `NEXT_PUBLIC_SITE_URL`, check security headers and `robots.txt` on the live site.
- [ ] Add a Vercel firewall rate-limit rule for `/search` and `/anime/*`; the in-code limit (20 searches/minute per visitor) counts per server instance only.
- [x] Store previous release dates (owner decision 2026-11-21: one private Vercel Blob file). `lib/history.ts` + `app/api/history/refresh` record every TMDB date change; Vercel Cron runs it 4x a day (`vercel.json`, Hobby allows once-daily jobs); writes only on change, with `ifMatch` conditional writes; pages read it through a 6-hour cache.
- [ ] At deploy: create a **private** Blob store (access cannot be changed later), connect it to the project, set `CRON_SECRET` (16+ random characters). Check the first cron runs in the Vercel logs.
- [ ] Add the official TMDB logo to the attribution (from themoviedb.org/about/logos-attribution).
- [ ] Waiting on replies: AniList (emailed 2026-11-17) and MyAnimeList (support form, 2026-11-17).

### Phase 6 — Post-beta, gated by evidence
- [ ] First-party Pulse (unique follows, velocity, minimum sample thresholds).
- [ ] Optional accounts and cross-device follow sync.
- [ ] Opt-in reminders with timezone and channel settings.
- [ ] Verified platform/region-specific streaming availability.
- [ ] Expanded editorial coverage and automation.
- [ ] Optional signature motion and atmosphere.

**Gate:** enough real users, data quality, moderation capacity and reliable infrastructure. Do not delay first launch for these.

## 9. Tickets
### NW-017 — Surface upcoming releases in catalog search (implemented; reviewer/fan validation pending, 2026-11-17)
- Outcome: a fan searching a franchise sees upcoming movies/seasons, including in-production titles with no exact date, before older catalog entries.
- Scope: load source-backed release facts for search hits, upcoming filter and ordering, future season premiere dates when the provider lists them, plain status labels, and fewer repeated provider-name messages. Keep footer attribution and per-claim source links. Excludes guessed franchise relationships, inferred episode cadence, new sources and full-catalog ingestion.
- Dependencies: NW-016 and existing owner-approved non-commercial TMDB access.
- Acceptance/checks: undated in-production films display TBA; future seasons remain discoverable without `next_episode_to_air`; older titles remain accessible; incomplete lookups show a warning rather than hiding uncertainty. Regression tests, typecheck, lint, build, browser tests and live Demon Slayer journey at desktop/mobile widths. Reviewer and fan validation remain pending.
- Evidence: reproduced the missing TBA film with a failing adapter assertion before the fix. Live TV ID 85937 reports ended/no next episode; movie IDs 1311034 and 1311035 report in production with no release dates. Both now appear before older matches and in the Upcoming view, with TBA rather than a fabricated countdown. At 1440px and 390px: keyboard filter, two upcoming movie cards, detail navigation and follow passed without page errors or horizontal overflow; screenshot inspected. 87 unit/integration tests and all 11 production-build browser tests passed, including filter links without JavaScript; typecheck/lint passed. Uses existing TMDB approval, no new source/assets. Sorting/filtering applies to each provider results page; does not promise exhaustive discovery or automatic TV-to-movie franchise relationships. Real hardware, fan and independent reviewer checks remain pending; no merge/deploy.

### NW-016 — TMDB catalog search and title lookup (implemented; review/fan validation pending, 2026-11-17)
- Outcome: find anime outside the small upcoming feed, open its details, and retain its identity in local follows after reload.
- Includes: server-side TV/movie search with pagination and Japanese-animation filtering, ID-based detail lookup, honest empty/error states, local title labels alongside existing follow IDs. No new provider, accounts, event cache, artwork or exact-time claims.
- Dependencies: existing owner-approved non-commercial TMDB use (NW-001), NW-003/NW-005/NW-009.
- Acceptance: an older anime absent from the feed is searchable and opens without a build-time slug; failed searches are not reported as no matches; saved titles remain visible without sending the followed list to a server. Existing fixture/no-JavaScript paths remain usable.
- Checks: adapter tests for filtering, pagination, malformed data and failures; follow-label parsing tests; typecheck, app lint, unit tests, production build, desktop/mobile keyboard journey. Fan validation and reviewer sign-off remain pending.
- Evidence: live configured TMDB token returned HTTP 200 for catalog search and discovery; Naruto (TV ID 46260) found outside the upcoming feed and opened by ID. At 1440px and 390px: keyboard search-result navigation, follow, My Universe, reload, offline unfollow passed with no page errors or horizontal overflow. Live search/detail also worked with JavaScript disabled. Fixture production build and 11 Playwright tests passed. Emulation only; real-phone/screen-reader/contrast assessment, independent reviewer, merge and unassisted fan test are pending. Full weekly episode coverage, trustworthy fetch-age retention and sourced date-change tracking remain separate work.
- Automated result: 80 unit/integration tests passed across 9 files; TypeScript and repository ESLint passed. ESLint now excludes local `.agents/` tooling, alongside its existing `.claude/` exclusion. New browser regression confirms a stored out-of-feed title remains named and unfollowable after reload.

NW-002 is implemented and awaits review. NW-004 is implemented on fixtures (`lib/radar.ts`, Radar on `/`; local-day grouping, DST and day-boundary tests pass; checked in a browser on mobile and keyboard) and awaits review and an unassisted fan test. NW-005 and NW-005A are implemented on fixtures (one-click follow on Radar rows, saved in localStorage, My Universe page at `/my-universe`) and await review and a fan test. NW-007 is implemented on fixtures (Horizon at `/horizon`: this season, next season, later, date not announced; format filter) and awaits review; studio, genre and sequel filters and detail-page links were added with NW-009. NW-003 is implemented on fixtures (header navigation to Radar, Horizon and My Universe; title search in the header and at `/search`, working without JavaScript) and awaits a fan test. NW-008 is implemented on fixtures (Apex on `/`: editorial pick in `seed.apexEventId`, countdown only for an exact future time, no availability claim after it passes). NW-009 is implemented on fixtures (title pages at `/anime/[slug]` with every release, sources, check dates, related titles and date-change history). Phase 1 still needs the unassisted test with at least 5 fans (NW-005B). NW-010 is partly done: ESLint, 10 Playwright browser tests (timezone acceptance tests 1–2, follows, corrupt storage, Apex countdown, no-JavaScript Horizon/search/title pages), a GitHub Actions CI workflow, robots rules that block indexing while data is fictional, a sitemap, basic security headers, and an About page with method, data, privacy and corrections; Core Web Vitals, screen-reader and contrast checks on real devices are not done. The rest are NOT STARTED. NW-001: TMDB approved by the owner for non-commercial use (2026-11-17); AniList and MyAnimeList pending their replies. NW-006 is partly done: `lib/tmdb.ts` loads upcoming Japanese animation from TMDB on the server (6-hour cache, paced requests, retries, invalid titles dropped) when `TMDB_TOKEN` is set; TMDB gives dates without times; `lib/mal.ts` adds expected times from MyAnimeList weekly broadcast slots when `MAL_CLIENT_ID` is set (exact title matches only, labelled "expected", never counted down). Confirmed episode times still wait for AniList. Radar rows and title pages show TMDB poster art (hotlinked from TMDB, owner-approved 2026-11-29; see `docs/DATA_SOURCES.md`), genres and a short synopsis; titles without art get a plain tile (implemented 2026-11-29; review and fan test pending). First site-wide visual pass (2026-11-29; review and fan test pending, so it does not count toward the function-first gate): black and white identity with one "dusk" gradient used in three places; Barlow Condensed headings; the home-page hero is data-driven (editor's pick if set, otherwise the most popular upcoming premiere by TMDB's popularity score, preferring titles with art and a date) with a running clock only for an exact announced time, a day count for a date, and the window itself otherwise (`lib/showcase.ts`, unit-tested); poster rails for most anticipated, returning seasons, movies and new series; Radar shows one day at a time through CSS `:target` day chips (works without JavaScript); Explore links into Horizon by season and by genre (new `?genre=` filter); 14 Playwright tests pass. Renamed to Nextsaga on 2026-12-05 (new NEXTSAGA wordmark; follow storage keys deliberately keep the old `nextwatch:` prefix so saved follows survive); My Universe's empty state now offers the most-anticipated rail. Deployed by the owner to Vercel (Hobby plan) at https://nextsaga.vercel.app on 2026-12-05 with live TMDB and MyAnimeList data (checked in a browser: no sample-data banner, robots allows indexing, sitemap uses the live address). Owner-reported on 2026-12-06: a private Blob store is connected for date history (the first cron run wrote `release-history.json`, 20.3 kB, confirmed 2026-12-06), the Vercel project is renamed nextsaga, one Vercel firewall rate-limit rule covers `/search` and `/anime/*` (Hobby allows one custom rule), and MyAnimeList was sent the launch notice. Fan testing (NW-005B) is still not done. Brand and presentation pass (2026-12-06; owner-requested; review and fan test pending, does not count toward the function-first gate): a new mark (two panels opening on a red band of light, `lib/brand.ts`) beside the wordmark, whose red accent moved to the mark; SVG favicon, generated 180 px home-screen icon, web manifest and black theme colour, all drawn from the same points (a unit test keeps `app/icon.svg` in step); the hero countdown now runs live DAYS : HOURS : MINUTES : SECONDS through a reusable `FeaturedCountdown` (`lib/countdown.ts`: an announced time, an expected slot time labelled as such, or the start of a date-only day in the release zone computed through `Intl` with DST, leap-day and half-hour-zone tests; on the day it shows "Release day", afterwards a neutral "reached" state, never "released"); the hero drops its pick reason and source line; Radar rows, Horizon and My Universe cards no longer repeat source, "unverified" and check dates (still on every title page, now worded "not an official announcement · Last checked …"); "Scheduled" goes unsaid on rows while other statuses stay; the Most anticipated ranking note moved to About (#ranking). TMDB attribution in the footer and About page is unchanged, as its terms require. Typecheck, lint, 138 unit tests, production build and 14 Playwright tests pass; checked in a browser at 1366 px and 375 px. Richer title pages and trending (2026-12-06; owner-requested and owner-approved in chat, recorded in `docs/DATA_SOURCES.md` §5; review and fan test pending): `lib/extras.ts` reads, in one TMDB request per title (cached 6 hours), the backdrop banner, the official YouTube trailer (a link out, no embedded player), key staff (director, series composition, original creator, character design, music), voice cast with characters and photos, keywords shown as tags, and anime-only recommendations ("More like this"); the home page gains "Trending this week" (TMDB weekly trending, anime only, up to 15 pages every 6 hours) and title pages show "#N in trending anime this week" when ranked; the header search says "Search 11,000+ anime" from TMDB's real catalog total, rounded down, else "Search titles". Every extra is optional: with fictional data or a TMDB failure the pages render as before. Character art is not shown (not on TMDB; AniList pending). 15 new unit tests (malformed payloads, trailer choice, non-anime filtering, pagination cap, rounding); typecheck, lint, 153 unit tests, production build and 14 Playwright tests pass; checked live at 1366 px and 375 px (no horizontal overflow). Home and list refinement (2026-12-06; owner-requested after a fan suggested a Top 10; review and fan test pending): the Trending rail became a "Top 10 trending" list beside the Radar (ranks 01–10, compact posters, top three emphasised, TMDB's real Today/This week lists; under the Radar in two columns on tablets, after it on phones); the home page now runs hero, Radar with Top 10, Most anticipated, a full-width Explore band (seasons beside genres), then the poster rails, so the Radar starts in the first screen (668 px at 1440×900, was 1,350 px); Radar rows lose the synopsis and become one compact line (time, poster, title, "Episode 10" with genres, "TV in Japan · TV Tokyo", Follow at the end; 8 shown per day before the fold) and Horizon, My Universe and search use the same row; "From My Universe" shows only once something is followed; search and Horizon lose technical caveat copy. Expected times, unknown-time labels, local-zone grouping, week navigation and follows are unchanged. Typecheck, lint, 156 unit tests, production build and 14 Playwright tests pass; checked at 1440, 1280, 768 and 375 px. Top 10, genres and Horizon (2026-12-07; owner-requested; review and fan test pending): the Top 10's "Today" view is replaced by "All time" (anime with the most TMDB ratings, counts never shown); fan genres and tags (Isekai, Mecha, Slice of Life, School... 51 in the vocabulary) are derived from TMDB genres and keywords fetched on the existing detail requests, and Explore, Horizon's genre filter, Radar rows and title pages all use them, listing only genres with at least one upcoming title (41 live on 2026-12-07); Horizon gains a season jump strip, format and genre filters, and framed season sections that group premieres by type (new series, new seasons, movies) as poster grids, with weekly episodes as a list folded after six. Phone tabs on the home page (Radar | Top 10, seven-then-more) shipped 2026-12-06. "Trending" and "most-watched" sections were left out: TMDB popularity is the only trend signal and Nextsaga has no viewing data. Hero slideshow, seasons and footer (2026-12-07; owner-requested; review and fan test pending, does not count toward the function-first gate): the hero shows the top five premieres in turn (`heroSlides` in `lib/showcase.ts`: the existing pick first) every 7 seconds, with quiet previous/next chevrons, one dot per slide and a pause button; it does not rotate under reduced motion, on hover, while focus is inside, or once paused; and "Most anticipated" no longer repeats the slideshow titles. Any title with an upcoming release can be pinned to the hero from the hero or its title page ("Pin to home page"; `lib/heroPin.ts`, localStorage only, corrupt values ignored, follows other tabs) and reset with "Back to the slideshow"; a pinned title with nothing upcoming says so. Horizon and Explore split "Later" into the next two named seasons (Spring and Summer 2027 live), never placing a window that spans seasons in one. Explore shows 16 genres and a "+N more genres" button (all of them without JavaScript). The footer gains brand, two link groups and a plain "Star on GitHub" link, also in the header (an icon on phones); no GitHub script or star count is loaded, and the TMDB credit is unchanged. Typecheck, lint, 168 unit tests, production build and 15 Playwright tests (new: pin from a title page, survive reload, reset; the Apex countdown test now pauses its clock so a slow load cannot fail it) pass; checked live at 1440 px and 375 px. Follow-up (2026-12-07, owner-requested): the hero rotates every 20 seconds and its pause button is gone (pinning, hover, focus and reduced motion still stop it); its arrows and dots are centred under the copy. A designed "Too many requests" screen (`app/RateLimited.tsx`: a skyline of request bars against a red limit line, decorative and still under reduced motion) replaces the plain search-limit message, with a real countdown from the in-app limiter (`retryAfter`, unit-tested), and is also served at `/rate-limited` (noindex, no countdown) for any outside rule that can send visitors there. The Vercel firewall's own 429 page is Vercel's, not this app's, and is unchanged. Firewall-backed rate limit page (2026-12-07; owner-approved in chat, adds the `@vercel/firewall` 1.2.6 package, Apache-2.0): `proxy.ts` checks the Vercel Firewall rule `pages` for `/search` and `/anime/*` (not link prefetches) and, over the limit, rewrites to `/rate-limited` with status 429, keeping the requested address so "Try again" retries it; a missing rule, error or check slower than 400 ms lets the request through. Needs the owner to create the `@vercel/firewall` rule and remove the old path rule (README, "Rate limiting on Vercel"); until then nothing changes in production. Verified locally by forcing the limit (429 with Nextsaga's page on a title and a search; router prefetches skip the proxy); the live firewall check itself is untested until deployed. Announced sequels from MyAnimeList (2026-12-07; owner-approved in chat, recorded in `docs/DATA_SOURCES.md`): titles whose next season TMDB has no date for (e.g. a "Season 2" announced only for 2027) now get it from MAL's upcoming list (`fetchMalUpcoming`, `withUpcomingSeasons` in `lib/mal.ts`; one request per refresh), exactly as precise as MAL lists it (year, season, month or day, never invented), with MyAnimeList named as the source; TMDB's own date for that season always wins. Up to 40 such series missing from TMDB's upcoming feed are looked up on TMDB by exact title (`findTmdbSeries`), so they appear on Horizon and the home page with TMDB posters; ambiguous or unmatched titles are skipped. Unit-tested (precision mapping, past dates, season disagreement, TMDB precedence, ambiguous lookups). Seasons and episodes (2026-12-07; owner-requested; review and fan test pending): TV title pages list every season TMDB has (name, episode count, Japan TV start date; specials last), read from the detail request the page already makes, and each season links to `/anime/[slug]/season/[n]`, which lists its episodes (number, title, Japan TV date, runtime, TMDB summary) from one TMDB request per season (cached 6 hours, rendered on first visit, works without JavaScript), with a season switcher, a note that dates are Japan TV dates and not streaming availability, the TMDB source link and when it was checked; a bad or missing season returns 404 and a TMDB failure shows a retry message. Dates without times are never shifted into another zone (`calendarDate`). Characters with pictures and main/supporting roles are not built: TMDB has no character art or roles, MAL's official API has no characters, and AniList is still pending. Unit-tested (season and episode parsing, malformed payloads, 404, start-date wording). Characters from AniList (2026-12-08; owner-approved in chat on AniList's published terms, recorded in `docs/DATA_SOURCES.md`; review and fan test pending): title pages show up to 12 characters with their AniList picture and a "Main" label (main characters first, then "Supporting"; background characters left out), credited and linked to AniList (`lib/anilist.ts`). One AniList search per title, matched by exact English, romaji or native title and the same kind (series or film), skipped when no or several entries match; cached 6 hours; failures and rate limits show no section and never retry. Not requested during builds (AniList allows 30 requests a minute while degraded), so pages built at deploy time get characters at their next refresh, within 6 hours; pages first opened after a deploy get them at once. Unit-tested (exact matching, film/series, ambiguity, malformed payloads, picture host check, no retry on 429). Seasons from AniList (2026-12-08; owner-approved in chat, recorded in `docs/DATA_SOURCES.md`; review and fan test pending): TMDB sometimes files several seasons as one (Re:Zero: "Season 1, 85 episodes") while MyAnimeList numbers them separately, so a title page could say "Season 5" above a list with only Season 1. When AniList has the series, the Seasons list now follows AniList's sequel chain (`fetchAniList`, `walkSequels` in `lib/anilist.ts`; Re:Zero: Season 1, 2, 2 Part 2, 3, 4 and an announced 5th Season, with AniList's episode counts and dates) and each season page (`/anime/[slug]/season/al-<id>`) lists the TMDB episodes whose Japan air dates fall from that season's start to the next one's, numbered within the season; checked live: every Re:Zero season's episode count matches AniList's. Without an AniList match the TMDB seasons stay as before. Up to 5 AniList requests per title (two nesting levels each), cached 6 hours, none during builds; any AniList failure falls back to TMDB on the title page and shows a retry message on an AniList season page. Seasons over 100 episodes list without summaries. Unit-tested (sequel walking, nesting limit, loops, naming, date split, precision labels, continuation requests). Trailers and official sites from AniList (2026-12-08; owner-approved in chat, recorded in `docs/DATA_SOURCES.md`; review and fan test pending): the AniList requests title pages already make now also read each season's YouTube trailer ID and official website, with no extra requests. The Seasons list links each season's trailer (e.g. Alya Season 2's teaser, which TMDB does not have), "Watch trailer" falls back to AniList when TMDB has none, title pages link the newest season's official site, and AniList season pages offer both. Trailers stay plain YouTube links (nothing from YouTube loads on Nextsaga); official-site addresses must be plain http(s). Unit-tested (ID and address checks, newest site). Announced seasons from AniList (2026-12-08; within the AniList season approval; review and fan test pending): on title pages, a season AniList lists as not yet released becomes a release (`withAnnouncedSeasons` in `lib/anilist.ts`) at AniList's own precision (day, month, year or TBA), sourced to AniList, unless TMDB or MyAnimeList already announce it (same or later season number, or any new-season premiere for a season known only by name); stale dates are skipped and a dateless TMDB entry is replaced. Seasons known by name show it (`seasonName`). No extra requests. Checked live: Frieren gains "October 2027 · Season 3"; Re:Zero and Alya keep their single MyAnimeList entry. Horizon and the home page still need AniList's upcoming list (not approved). Unit-tested (numbering, precision, precedence, stale dates, validation). AniList upcoming sequels on Horizon (2026-12-08; owner-approved in chat with the AniChart competing-service risk noted in `docs/DATA_SOURCES.md`; review and fan test pending): the live schedule now reads AniList's 100 most popular not-yet-released series entries every 6 hours (`fetchAniListUpcoming`, `withUpcomingSequels` in `lib/anilist.ts`; 2 requests) and adds the announced sequels to their TMDB series, like the MyAnimeList ones but including sequels not titled "Season N" (arcs, "Part 2", "Final Season"), at AniList's precision (day, month, broadcast season, year or TBA). The TMDB lookup for series missing from the feed is shared with MyAnimeList (40 each). Fixes found while checking live: sequels are named from English or romaji titles, not "第3期"; "第N期" reads as a season number; a season known by name counts as a new season, not a new series; an AniList season is skipped when TMDB already lists releases from its start date on (MASHLE's arc was otherwise listed twice). Checked live: Horizon gains Frieren (October 2027 · Season 3), MASHLE, Oshi no Ko, Mushoku Tensei, Sakamoto Days, Witch Hat Atelier and more; MASHLE's page keeps one release. Unit-tested (suffixes, parsing, naming, matching, ambiguity, precedence, date overlap). Episode images, ratings and a countdown-only hero (2026-12-09; owner-requested; review and fan test pending): season pages show each episode's TMDB still (300 px, hotlinked like the posters, lazy-loaded; an empty frame when there is none; on phones the summary runs full width under the still); title pages show TMDB's user score ("8.1 / 10, from 539 ratings") only from 20 ratings up, rounded to one decimal, labelled as TMDB's; the hero slideshow now features only premieres with a running countdown (an exact time or a known day), falling back to the rest only when none has one, while an editor's pick and a visitor's pin stay as chosen; a season known by name no longer reads "Season undefined premiere". Unit-tested (still paths, rating threshold, countdown-only hero). One rating and footer credits (2026-12-09; owner-requested, recorded in `docs/DATA_SOURCES.md`; review pending): title pages show a single "Rating" combining TMDB's and AniList's user scores, weighted by how many ratings each has (`combinedRating` in `lib/anilist.ts`; Re:Zero: about 8.1 from roughly 319,000 ratings), shown from 20 ratings in all and explained on the About page (#ratings). Source names leave page lines (seasons, characters, season pages, "View on TMDB") and move to the footer, which now credits TMDB (logo and required notice), AniList and MyAnimeList; release dates keep their source and last-checked line, as AGENTS.md requires. Unit-tested (AniList score parsing, weighting, threshold). Hero from the Top 10 (2026-12-09; owner-requested; review and fan test pending): the hero pool (`heroPool` in `lib/showcase.ts`) now also takes shows already airing that are in this week's TMDB trending list, when their next episode is within a week, alongside premieres, new seasons and dated films; everything in it has a running countdown. Each kind is ordered trending rank first, then TMDB popularity, and the two alternate (live: Black Clover, Sakamoto Days, The Apothecary Diaries, Delicious in Dungeon, Overgeared). Popularity alone was tried first and filled the hero with long-running shows (Doraemon, Detective Conan, Pokémon), so airing shows must be trending. The home page passes the trending IDs to the hero and to the rails that skip hero titles. Unit-tested (trending-only airing shows, week limit, alternation, countdown-only). Release lines without source names (2026-12-09; owner decision, `AGENTS.md` rule amended): release cards now read "Not an official announcement · Last checked …" (or "Official announcement") and date-change history no longer names its source; sources stay in the data and are credited in the footer and on the About page. Wikidata ID matching (2026-12-09; owner-approved, recorded in `docs/DATA_SOURCES.md`; review pending): one Wikidata query a day maps TMDB titles to AniList IDs and official websites (`lib/wikidata.ts`, cached 24 hours, no credit needed under CC0). Title pages fetch AniList by that exact ID when Wikidata gives one, instead of matching titles, and fall back to title matching otherwise (several IDs, no entry, or Wikidata down); the official site falls back to Wikidata's. Checked live: My Ribdiculous Reincarnation by ID with its site; Re:Zero (no AniList ID on Wikidata) unchanged. Unit-tested (parsing, ambiguity, unsafe sites, User-Agent, by-ID fetch). Site basics (2026-12-09; owner-requested; privacy and terms text awaits owner review): `/privacy` and `/terms` pages in plain language, stating only what is true of the code (no accounts, cookies, ads or tracking; what stays in local storage; what Vercel, TMDB's and AniList's image servers, YouTube and GitHub see), linked from the footer and About and listed in the sitemap; a one-time privacy notice (owner decision: inform, not ask, since there is nothing to consent to) that never blocks the page and is remembered only in this browser; Open Graph and Twitter-card defaults; loading skeletons shaped like the coming page (home, Horizon, search, title, season) shown only while moving between pages inside the site, after 150 ms, still under reduced motion. Route-level `loading.tsx` was tried first and dropped: in a production build it put the skeleton first in every page's HTML with the real content hidden until a script ran, so visitors without JavaScript (and two e2e tests) saw only skeletons. 16 Playwright tests (new: privacy notice once, closed after reload) and 217 unit tests pass; checked live at 1440 and 375 px. All-time Top 10 is series only (2026-12-09; owner decision): films reach a much wider general audience on TMDB and filled the list (Spirited Away, Your Name. and three more Ghibli films on top), which is not how anime fans rank; no studio is singled out, the rule is simply series by number of TMDB ratings, stated on the About page. Provider request bursts fixed (2026-12-09): Next's data cache does not merge simultaneous misses, so a build rendering many pages at once sent the same provider request once per page (one failed build made about 72 AniList upcoming requests against its 30-a-minute limit and timed out on MAL; a warm build still fetched the Wikidata table 45 times). `shared` in `lib/http.ts` now lets all pages in a server process share one in-flight request and reuse it for 10 minutes (the schedule for 60 seconds), remembering a failure only briefly; applied to MAL's lists, AniList's upcoming list, Wikidata, the live schedule, trending, all-time and the catalog count. Measured on a cold-cache production build: schedule 2, MAL 5 each, AniList upcoming 2 (4 requests, no 429), Wikidata 6, the rest being one per build worker process. Unit-tested (one request for simultaneous callers, staleness, brief failure memory). Radar page (2026-12-09; owner-requested): the header's Radar now opens `/radar`, the Radar with the Top 10 and follows on a page of its own, instead of scrolling the home page to `#radar`, and is marked current there; the home page keeps its Radar section. Day links, week navigation, phone tabs and no-JavaScript behaviour are the same components. In the sitemap and with its own skeleton. 17 Playwright tests (new: header Radar opens its page, marked current, local-time row) pass; checked at 1440 and 375 px. TestSprite findings fixed (2026-12-10): title pages and search now add AniList's announced sequels as Horizon does (`withSequels` in `lib/data.ts`), so Frieren's page and search list October 2027 · Season 3 even when the page was built at deploy time without its own AniList lookup; dates with a day or an exact time now always show the year ("Fri, Oct 1, 2027 (time not announced)"); weeks ahead on the Radar say that only premieres and each show's next episode are listed, since TMDB gives one next episode per show. Unit test for the shared sequels (fails without the fix); 220 unit and 18 Playwright tests pass; checked on live data locally. Release-day wording (2026-12-10; owner decision): on a date-only release day the hero says what happens, "Airs today" for a TV broadcast, "Streams today" or "In cinemas today", with a small on-air light (steady under reduced motion), never "out" or "released"; the repeated where-line under it is gone. An unknown time is no longer spelled out ("Time not announced" / "(time not announced)"): the date alone is shown, with no time invented; the Radar's time column keeps "Time TBA". About page updated. New e2e test (pinned title on its streaming day); 220 unit and 19 Playwright tests pass. Gaps no longer cached for hours (2026-12-11): title pages are built without AniList (skipped during builds for its 30-a-minute limit) and a refresh turned away by AniList also went without, and either way the page kept TMDB's lumped seasons and no characters for 6 hours (live: Frieren showed "Season 1, 38 episodes" although AniList returns Season 1, Season 2 and 3rd Season with 12 characters). Such pages, and title or season pages that show the TMDB-outage message, now call `retryPageSoon` (`lib/data.ts`), a cached value with a 10-minute life that lowers the page's refresh time, so they retry within 10 minutes; complete pages keep 6 hours. Production build: all 187 pre-built title pages refresh in 600 s (before: 6 hours; 9 of them were TMDB-outage pages from this machine's flaky connection). Unit test (fails without the fix); 221 unit and 19 Playwright tests pass. A background warm-up of AniList data was considered and left out: Vercel Hobby runs cron jobs once a day. My Universe lists (2026-12-11; owner-requested; review and fan test pending): besides Following, a title can be saved to one of three lists, Plan to watch, Watched or Dropped, from an "Add to list" select on its title page (a native select, so keyboard, screen readers and phone pickers work); Following stays separate, so a watched series can still be followed for its next season. My Universe shows Following, Plan to watch, Watched and Dropped as tabs with counts, each list newest first with its poster even after the title leaves the schedule, and the list can be changed from each row. Stored in this browser only (`nextsaga:lists`, `lib/lists.ts`, validated on read so one bad entry cannot lose the rest; poster paths must be TMDB file names). "Save backup" downloads one JSON file with follows and lists; "Restore from a file" adds it to what is here and never removes anything, keeping the current list for titles on both. No scores, reviews or episode progress: Nextsaga stays a release tracker, not a MAL clone. Privacy page lists the new storage and backups. Unit tests (shelving, corrupt storage, ordering, backup merge) and an e2e journey (save from a title page, survive reload, see it in My Universe, remove, back up, restore); 225 unit and 20 Playwright tests pass; checked at 1440 and 375 px. Notifications are not built: browser push needs a server storing visitors' push addresses, a privacy decision left to the owner; a calendar export is the suggested first step. Calendar export (2026-12-11; owner-requested; review and fan test pending): My Universe's Following tab has "Add to calendar", which saves followed titles' upcoming releases as an iCalendar file (`lib/calendar.ts`, RFC 5545: CRLF, 75-byte folding, escaped text) for Google, Apple or Outlook calendars. An announced or expected time becomes a timed event (expected times say so), a day without a time an all-day event on the source's own date, and a month, season, year or TBA is left out and counted, never pinned to an invented day; each event has a reminder (30 minutes before, or 9 AM on the day), a stable UID so a newer file updates it, and a link to the title page. A snapshot made in the browser, not a subscription, since a subscription URL would carry the follow list. Unit tests (dated vs undated, aired, folding, escaping, expected time, reminders) and an e2e download test; 228 unit and 21 Playwright tests pass. My Universe as a library (2026-12-11; owner-requested; review and fan test pending): lists are now Continue watching, Plan to watch, Completed (stored as `watched`, so lists saved before the rename keep their titles) and Dropped; My Universe opens with a one-line summary of what is saved, list tabs underlined in the brand red like the main navigation, and each list as a poster grid showing what comes next for the title (a new season of a completed show shows as "Next: October 2027 · Season 3") with its list picker; Following keeps its release rows and the calendar export. Email and app notifications are not built: both need accounts and a server holding visitors' contact details, an owner decision on privacy, cost and retention. 228 unit and 21 Playwright tests pass; checked at 1440 and 375 px. System-level data quality (2026-12-11; owner rule "fix the system, not the example", now in AGENTS.md; review pending): month, season and year windows get an approximate countdown of whole days to the window's first day, labelled approximate (`windowCountdown` in lib/showcase.ts; TBA gets none; exact and day-only countdowns unchanged); a date that only becomes more precise inside its old window (TBA or a month becoming a day) shows "Date announced" instead of "Date changed" (`narrows`, `dateMoved` in lib/universe.ts); a TMDB refresh with no titles or more than 10% failed throws so the last good schedule stays cached (`assertComplete`), and MAL and AniList lists keep their last good copy for 6 hours when a refresh fails or comes back empty (`lastGood` in lib/data.ts); followed titles now store their poster, and existing follows pick it up the next time their title page is opened (found via New Saga in My Universe showing no poster; it affected every followed title outside the schedule). Still open: a followed title outside the schedule shows no release in My Universe until it joins the schedule; TMDB's "Canceled" status is not mapped. 239 unit and 22 Playwright tests pass; checked in the browser at 1440 and 375 px. Click-to-play trailers (2026-12-12; owner-approved, including the privacy page change; review pending): title pages have a Trailers section that plays TMDB's YouTube trailers and teasers (up to 8, official first) and each AniList season's trailer in YouTube's privacy-enhanced embedded player (`app/TrailerPlayer.tsx`); until play is pressed the frame shows TMDB's banner art and no request goes to YouTube (checked in the browser: zero YouTube requests before play); "Watch trailer" and the season rows' trailer links play in that player and fall back to youtube.com without JavaScript; season pages have the same player. Privacy page, About page and docs/DATA_SOURCES.md updated. 239 unit and 22 Playwright tests pass; checked at 1440 and 375 px. Countdown, FAQ, footer and season chain (2026-12-12; owner-requested; review pending): month, season and year windows now run the full days-hours-minutes-seconds clock to the window's first moment (Japan time for a Japan release), labelled approximate (`approxTarget` in lib/countdown.ts; replaces the days-only count); every title page has an FAQ built only from its own data (`lib/faq.ts`: release date at the source's precision, where it airs without naming streaming services, whether a new season is announced, episode counts, studios and directors); the footer is now brand and tagline beside four link columns (Release dates, Genres, Your universe, Nextsaga) with one bar for copyright and source credits, TMDB logo and notice kept; AniList's season chain now walks through an OVA, special or film placed between seasons (found via Slime showing only Season 1: its Season 1 links to an OVA whose sequel is Season 2; every series linked that way was cut short, and announced sequels after a film were dropped the same way). 247 unit and 22 Playwright tests pass; checked at 1440, 800 and 375 px. Home sidebar "Your next releases" (2026-12-12; owner-requested; review pending): rows now match the Top 10 above them (poster, title, what comes next and where, the date at the source's precision on the right with "in N days" when the day is known, whole row links to the title) and drop the Following buttons; the title page's hero "Watch trailer" button is removed (the Trailers section plays them). Found while checking it: a release dated to a day stayed "upcoming" until that day ended in UTC, up to 9 hours after it ended in Japan, on the Radar, Horizon, My Universe and home; `isUpcoming` now ends a dated release when its day ends in its own zone. 249 unit and 22 Playwright tests pass. Horizon list and Where to watch (2026-12-12; owner-requested and owner-approved data use; review pending): Horizon's premieres are now dated rows (a calendar badge at the source's precision with "in N days" when the day is known, poster, title, studio and synopsis, release kind, region and genres, Follow) instead of a poster grid; title pages show "Where to watch" for the visitor's country from TMDB's watch-provider data (JustWatch; appended to the existing extras request, no extra calls; credited beside the card and in the footer), with the country taken from the device's time zone or language settings and changeable, kept only in the browser; the FAQ's watch answer names those services. Found while checking: film dates had no time zone, so a Japan or India cinema date stayed upcoming until it ended in UTC (now each carries its country's zone; the date-change history ignores a zone being added), and the home hero's blurred backdrop made every page scroll sideways (body now clips horizontal overflow). Privacy, About and docs/DATA_SOURCES.md updated. 252 unit and 22 Playwright tests pass (three full e2e runs); checked in the browser at desktop width. Title page rework (2026-12-12; owner-requested; review pending): "Where to watch in India" replaces the country picker and is shown only when JustWatch lists a service there (availability never decides whether a title appears); trailers are checked with YouTube's oEmbed endpoint before they are listed, and one blocked in the visitor's country is skipped by the player for the next, with the section removed when none plays (`lib/youtube.ts`, `app/TrailerPlayer.tsx`); related anime follow the owner's priority order, up to eight, each labelled with its reason: similar story (two shared TMDB themes and matching genres, rare themes counting more), same original creator, same animation studio (only companies listed in `lib/studios.ts`), then broader themes or genres; one per franchise, never padded (`rankSimilar` in `lib/discovery.ts`); trivia by level from TMDB credits plus source-linked facts for eight series (`lib/triviaFacts.ts`); the FAQ keeps only the two release questions. Checked in the browser on Black Clover at desktop and 375 px width, including a trailer blocked in India. Then checked on New Saga, Slime, Alya, The Apothecary Diaries and Your Name., which led to shared fixes: a title's own recaps are recognised in every language, sensitive tags are never a reason, only series directors count as directing a series, films are compared with films, and a page built while TMDB fails is rebuilt within 10 minutes. 262 unit and 22 Playwright tests pass. Still open: hand-written facts for more series. Missing characters and merged seasons (2026-12-12; owner-reported on Jujutsu Kaisen): the build rendered every title page without AniList (its limit is 30 requests a minute), so after each deploy the first visitor to each page got TMDB's fallback; on the live site 17 of 22 sampled pages were in that state and nearly all were complete on the second request. Title pages are now made on the first visit (`generateStaticParams` returns none), with AniList included. Also: a TV series wins over a web short of the same name, and a TMDB outage throws instead of being cached as the page, so the last good copy stays. Titles AniList does not have, or lists without characters, still show TMDB's seasons and no Characters section. Horizon's season row is a filter (2026-12-12; owner-requested; review pending): choosing a season shows only its titles under the filters instead of jumping down the page, keeps the chosen format and genre, and works without JavaScript; the home page's season links open Horizon the same way. 266 unit and 23 Playwright tests pass. News, personalisation and the My Universe dashboard (2026-12-12; owner-requested, news source owner-approved; review pending): one shared module (`lib/personal.ts`) turns the browser's follows and lists into what is next, news about those titles and suggestions, used by the home page, My Universe and News; nothing is sent to a server. The home page gains "For you" (only for someone who follows titles), "Picked for you" (each pick names the saved title it resembles, at least two shared tags) and "Latest news", and a followed title due within two weeks opens the slideshow; Most anticipated, the Radar and the Top 10 stay the same for everyone. News (`/news`, `lib/news.ts`): Anime News Network headlines (one request an hour), our own stories from release-date changes and new premieres, and hand-written ones (`lib/newsEditorial.ts`, where rumours and predictions need a note on who claims them); status on every story, duplicates merged, categories as links. My Universe is a full-width dashboard: next release with countdown, the ones after it, news on those titles, library, suggestions. Calendar: kept; now also one release at a time through Google Calendar (from My Universe and title pages), only when a day is known, expected times marked; a semicolon in a title no longer breaks the calendar file. Still open: no rumour or prediction has been added, so that section is not shown yet; our own "new premiere" stories start with the first schedule check after the deploy. 282 unit and 24 Playwright tests. More posters in News (2026-12-12; owner-requested): the anime a headline names is looked up on TMDB (one search per new headline, kept a week) and its poster used only when the headline contains that title or the start of it; section fronts show illustrated stories first. Stories about manga or manhwa that never became an anime still have no picture: TMDB does not list them. 286 unit and 24 Playwright tests pass. Do not begin live API integration until rights are cleared.

| Ticket | Priority | Task | Requires | Acceptance |
|---|---|---|---|---|
| NW-001 | P0 | Data-provider approval and rights register | None | Evidence for permission and fallback path |
| NW-002 | P0 | Anime + release event typed contracts and fixtures | None | Tests for exact, season, TBA and region-specific events |
| NW-003 | P0 | Responsive minimal nav, search and homepage shell | None | Unassisted fan can locate core features on mobile/keyboard |
| NW-004 | P0 | Local timezone Radar | NW-002, NW-003 | Week grouping/time tests pass |
| NW-005 | P0 | Local follow flow (localStorage) | NW-002, NW-003 | Follows survive reload/offline; corrupt storage handled |
| NW-005A | P0 | One-click follow UX across cards | NW-003, NW-005 | No account, immediate clear feedback, no extra navigation |
| NW-005B | P0 | Unassisted UX test and iteration | NW-003, NW-004, NW-005A, NW-007 | >=5 fan tests with tracked task success, friction fixes documented |
| NW-006 | P0 | Hand-curated seed data with evidence; provider adapter only if approved | NW-001, NW-002 | Every event traceable to a source; stale state visible |
| NW-007 | P0 | Horizon precision-aware discovery | NW-002, NW-003, data fixtures | No false countdowns; filters work |
| NW-008 | P1 | Lightweight Apex marquee and event countdown | NW-002, NW-003 | Accurate, clear, useful without visual effects |
| NW-009 | P1 | Premiere detail and change history | NW-002, NW-006 | Dates and source evidence visible |
| NW-010 | P0 | Full QA and privacy/performance review | NW-004..009 | Release checklist green |
| NW-011 | P0 | Private alpha and public beta preparation | NW-010 | User-flow results and rollback plan |
| NW-012 | P2 | Hype measurement feasibility | Public beta + privacy review | Real counts, thresholds and transparent methodology |
| NW-013 | P2 | Optional synced accounts | Real demand | Secure migration and account controls |
| NW-014 | P2 | Followed-event notifications | NW-013 or local permission approach | Consent, delivery reliability, timezone and opt-out |
| NW-015 | P2 | Optional 3D tilt, parallax and cinematic effects | NW-005B, public beta, performance review | Usability maintained; reduced-motion and low-power fallback |

### Priorities
- **P0 (non-negotiable):** accurate dates and states; source authorization; fast usable Radar; transparent broadcast vs stream distinction; correct local time; mobile accessibility; follow persistence; error recovery.
- **P1 (signature):** clear, attractive static Apex; understandable premiere pages; Horizon filters; simple interactions; good image handling; useful SEO pages.
- **P2 (growth/polish):** Pulse, accounts, notifications, recommendations, regional distribution integration, 3D effects, particles and advanced atmosphere.

**Scope-change rule:** every new feature must answer (a) which core user job it improves, (b) which metric could validate it, (c) what schedule/rights/performance cost it introduces, (d) what is removed or deferred to make room. Otherwise backlog it.

## 10. Risks
| Risk | Response | Stop/go criterion |
|---|---|---|
| Provider license disallows competing trackers | Obtain written permission or replace provider | No production ingestion until approved |
| Public API discontinued or changes | Adapter abstraction, monitored ingestion, editorial fallback | Core pages remain usable with approved data |
| Japanese airing != stream availability | Model distinct events, platform + region, cautious labels | Never say `Watchable Now` from broadcast alone |
| Dates postponed, uncertain or unknown | Precision enum and sourced change history | No false countdown |
| Copyrighted artwork/trailer usage | Authorized asset inventory, attribution, embed checks | Remove unsupported assets |
| Small community yields fake-looking hype | Editorial curation with explicit labeling until sample adequate | No fabricated metric |
| Animations compromise speed | Feature budgets, lazy enhancement, reduced-motion mode | Core information appears before effects |
| Privacy/abuse with future Pulse | Aggregation, opt-in where needed, bot controls, retention rules | Defer launch until reviewed |

## 11. Release checklist
All unverified until executed.

**Time and data accuracy**
- [ ] 7-day Radar shows the correct viewer-local weekday for UTC and JST events.
- [ ] DST boundaries do not duplicate or omit an event; midnight, month, year and leap-day rollovers work.
- [ ] Mixed precise and partial windows are labeled correctly; `TBA`/`SEASON`/`YEAR` never show timers.
- [ ] Japan broadcast passing does not imply regional streaming availability; platform and country qualifiers appear on every streaming claim.
- [ ] A delayed date updates the countdown and preserves source-backed change history.
- [ ] Stale cache displays freshness and does not claim real-time confirmation.
- [ ] Missing art, trailer and studio metadata degrade gracefully.

**Personalization**
- [ ] Follow/unfollow works consistently on Home, detail, Horizon and Radar.
- [ ] Follows persist across reloads and temporary offline usage.
- [ ] A corrupt or unknown stored follow value is ignored without breaking the page.
- [ ] Clearing browser storage is described honestly; no cloud-sync promises.

**Design and accessibility**
- [ ] Five or more unassisted fan sessions completed and documented (section 4).
- [ ] Main destinations and title search are obvious on a 360px-class screen.
- [ ] Semantic markup, keyboard focus and screen reader labels tested; hover effects have touch/keyboard equivalents.
- [ ] Reduced motion removes parallax and atmosphere but preserves function; no JS/fallback behavior reviewed.
- [ ] Adequate text contrast on every art and gradient variant.
- [ ] No unmuted autoplay; trailers respect explicit user intent.
- [ ] Narrow viewport, zoom/text enlargement and landscape work; loading causes no significant layout shift.
- [ ] Empty, loading and error states are accessible and useful.

**Data, assets and privacy**
- [ ] Every production provider has a current approved usage record.
- [ ] Every image and trailer use is authorized and attributed where required.
- [ ] No third-party data is cached, stored or redistributed outside its conditions.
- [ ] Sources and last-updated timestamps are visible where time-sensitive.
- [ ] No secrets in client bundles, logs, commits or repo history.
- [ ] Tracking, retention, consent and privacy information are accurate; a content correction channel exists.
- [ ] Abuse/rate limits exist for public write or community endpoints.

**Engineering and operations**
- [ ] CI passes: install -> typecheck -> lint -> unit/integration tests -> build -> essential Playwright paths.
- [ ] Core Web Vitals targets checked on representative devices.
- [ ] Robots, sitemap, canonical metadata, OG images and event URLs validated.
- [ ] Oldest `lastVerifiedAt` is visible, so a stale schedule is noticed.
- [ ] Dependency and secret scans completed.
- [ ] If ingestion, a database or an admin UI exist: job health alerts configured, migrations reviewed with rollback, privileges secured.
- [ ] Staging validated for real timezone, attribution, caching and browser fallbacks.
- [ ] Production smoke test after deploy: Home -> Radar -> Horizon -> Follow -> Premiere.
- [ ] Rollback plan ready, including disabling a suspect source or feature by configuration.
- [ ] Known issues and limitations documented.

## 12. Decisions
Proposed and pending project-owner approval, except DEC-008.

| ID | Decision | Tradeoff |
|---|---|---|
| DEC-001 | Release-event-first domain: broadcasts, streaming debuts, theatrical openings, trailers and announcements are explicit events on a series | More domain complexity than a catalog card |
| DEC-002 | One Next.js app; revised by DEC-008 | Shared codebase and deployment until scaling warrants separation |
| DEC-003 | Source authorization gate: no live integration or production media until terms and permissions fit | Source decisions still unresolved |
| DEC-004 | Anonymous local follows; optional sync post-beta; storage revised by DEC-008 | Local data can be lost; explain it |
| DEC-005 | Pulse follows traction: editorial curation in MVP | No community ranking at launch |
| DEC-006 | Visual enhancement budget: accurate content first, selective art and motion with reduced-motion fallback | — |
| DEC-007 | UX-first (2026-11-16): usable Radar, Horizon, search, one-click follow and lightweight Apex before signature motion; five unassisted tests first | First beta has less spectacle |
| DEC-008 | Simplest architecture first (2026-11-16, approved by project owner): static pages from a typed seed file in the repo, follows as IDs in localStorage. Replaces the earlier proposal of PostgreSQL, `/api/v1`, scheduled ingestion, IndexedDB and export/import, each now deferred behind a trigger in section 6 | Data is hand-curated; no offline event cache; follows cannot be exported yet |

### Open questions
- Which data provider(s) authorize this use and supply sufficient release coverage? What minimum data can be consistently and legally acquired to support weekly use?
- Which official artwork sources and trailer embeds can be hosted, proxied or embedded legally?
- Hosting: decided on Vercel (2026-11-17); deployment waits for the project owner's go-ahead. Corrections go to the public GitHub repo's issues.
- How should domestic broadcast vs worldwide streaming appear in the first release?
- What editorial verification capacity exists for curated seed data?
- Primary launch markets and translations? Default: English and viewer-local time.
- Are all movie premieres tracked globally, or Japan-first with transparent territory labels?
- What brand/domain options are actually available?

These must be resolved before claiming global completeness.
