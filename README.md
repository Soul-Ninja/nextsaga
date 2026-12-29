<div align="center">

<img src="app/icon.svg" alt="" width="72" height="72">

# Nextsaga

**Know when the anime you're waiting for comes out, in your own timezone.**

[Open the site](https://nextsaga.vercel.app) · [Run it locally](#run-it-locally) · [Report a wrong date](https://github.com/Soul-Ninja/nextsaga/issues/new)

[![CI](https://github.com/Soul-Ninja/nextsaga/actions/workflows/ci.yml/badge.svg)](https://github.com/Soul-Ninja/nextsaga/actions/workflows/ci.yml)

</div>

![Nextsaga home page: Black Clover's next episode in 4 days, with its Japan date and the time still to be announced](docs/screenshots/home.jpg)

Most anime sites are catalogues. Nextsaga is built around the release itself: what is coming, when, and how sure anyone is about that date. If only "October 2027" has been announced, it says October 2027. It never makes up a day to fill the gap.

It is free and non-commercial, with no accounts, cookies or ads. What you follow stays in your browser.

## What you can do

### Find what everyone is waiting for

The home page ranks upcoming series, seasons and films by how many fans already have them on their MyAnimeList and AniList lists. Follow any of them with one click.

![Most anticipated row with posters and release dates for Dan Da Dan, Frieren, Delicious in Dungeon and more](docs/screenshots/anticipated.jpg)

### See this week in your own time

**Radar** groups the week's releases by your calendar day, not Japan's. Shows you follow are highlighted, and "My shows only" hides the rest. The Top 10 beside it lists what is trending this week, or the most-rated series of all time.

![Radar for Monday, January 4 in India Standard Time, with two followed shows highlighted and the Top 10 beside it](docs/screenshots/radar.jpg)

### Look further ahead

**Horizon** lists everything upcoming by season, through to titles with no date yet. Filter by format or genre; the filters are plain links, so they work without JavaScript.

![Horizon on Winter 2027, with season, format and genre filters above the new series](docs/screenshots/horizon.jpg)

### Get the full picture on a title

**Title pages** list every known release and when it was last checked, along with past date changes, seasons and episodes, characters, cast, trailers, similar anime and where to watch in India.

![Title page for Frieren: Beyond Journey's End with its Season 3 release window and where to watch](docs/screenshots/title.jpg)

### Keep track of what you follow

**My Universe** shows your next releases and news about your titles. Sort titles into Continue watching, Plan to watch, Completed and Dropped, add dates to your calendar, and save a backup file to restore later or in another browser.

![My Universe with the next followed release, later ones below it and news about followed titles](docs/screenshots/my-universe.jpg)

### And the rest

- **Home:** five upcoming releases in turn, adaptations from manhwa, and picks based on what you follow. Pin any upcoming title to the top.
- **News:** headlines labelled Confirmed, Reported, Rumour or Prediction, each linked to its source.
- **Search:** Japanese animated series and films, plus Korean and Chinese manhwa adaptations.

## On your phone

| Home | My Universe | Title page |
|:---:|:---:|:---:|
| <img src="docs/screenshots/phone-home.jpg" alt="Home page on a phone with a followed release at the top" width="250"> | <img src="docs/screenshots/phone-my-universe.jpg" alt="My Universe on a phone listing the next followed releases" width="250"> | <img src="docs/screenshots/phone-title.jpg" alt="Frieren title page on a phone" width="250"> |

<sub>Screenshots taken December 29, 2026. Posters and artwork belong to their respective rights holders and appear only to show the site in use.</sub>

## How dates work

A date is only ever as precise as its source, and the countdown follows it:

| What was announced | What you see |
|---|---|
| Exact time | Days, hours, minutes and seconds, in your timezone |
| Day only | Whole days left, such as "In 4 days · Japan date · time TBA" |
| Month, season or year | A countdown to the start of that window, marked approximate |
| Nothing yet | "Release date TBA", with no countdown |

- **"Expected" means inferred.** When only the day is known, the time can come from the show's usual weekly slot, and it is labelled that way.
- **Airing in Japan is not the same as streaming near you.** TV broadcasts, streaming releases and cinema openings are kept as separate events.
- **Changed dates are not quietly overwritten.** The old date stays on the title page.

The [About page](app/about/page.tsx) explains how titles are ranked and picked.

## Where the data comes from

| Source | Used for |
|---|---|
| [TMDB](https://www.themoviedb.org) | Titles, release dates, search, trending, artwork, cast, trailers; where to watch comes through it from JustWatch |
| [MyAnimeList](https://myanimelist.net) | Weekly broadcast times, announced seasons and new titles, and how many fans list a title |
| [AniList](https://anilist.co) | Characters, season structure, trailers, announced titles, and how many fans list a title |
| [Anime News Network](https://www.animenewsnetwork.com) | News headlines, linked to the original article |
| [Wikidata](https://www.wikidata.org) | Matching the same title across sites |

This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. On the site, artwork loads straight from TMDB and AniList. The terms checked for each source are in [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

## Run it locally

You need [Node.js](https://nodejs.org) 20.19 or newer. No API keys are required: without them the site runs on made-up titles, clearly labelled as sample data.

```bash
git clone https://github.com/Soul-Ninja/nextsaga.git
cd nextsaga
npm install
npm run dev
```

Then open http://localhost:3000.

For real data, copy `.env.example` to `.env.local` and fill in what you need:

| Variable | What it does |
|---|---|
| `TMDB_TOKEN` | Turns on real data. Use a TMDB "API Read Access Token" (free for non-commercial use). |
| `MAL_CLIENT_ID` | Optional. Adds MyAnimeList's broadcast times and announced titles. |
| `NEXT_PUBLIC_SITE_URL` | The site's public address, for the sitemap and links. |
| `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN` | Optional. Record date changes over time. |

Keep `.env.local` private; Git already ignores it.

## Working on the code

Built with Next.js 16, React 19 and TypeScript, hosted on Vercel.

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build`, then `npm start` | Build and serve the production version |
| `npm run typecheck` | Check types |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests |
| `npm run e2e` | Build, then run the browser tests (first time: `npx playwright install chromium`) |

```text
app/     Pages and components
lib/     Data sources, dates, ranking and their unit tests
e2e/     Browser tests of the main journeys
docs/    Data source rules and README screenshots
proxy.ts Rate limiting for search and title pages
```

Read [AGENTS.md](AGENTS.md) before making changes: it holds the rules on dates, sources and testing. [PROJECT_PLAN.md](PROJECT_PLAN.md) covers what is planned and why.

<details>
<summary><strong>Setting up rate limiting on Vercel</strong></summary>

Search and title pages are rate-limited per visitor IP using Vercel Firewall (`proxy.ts` + `lib/firewallLimit.ts`, `RATE_LIMIT_ID = 'pages'`). Over the limit, visitors are rewritten to Nextsaga's `/rate-limited` page (HTTP `429`) while keeping their requested URL in the address bar.

1. Vercel dashboard → your project → **Firewall** → **Rules** → **+ New Rule**.
2. **If** `@vercel/firewall` · Rate limit ID `pages` (must match `RATE_LIMIT_ID` in `lib/firewallLimit.ts`).
3. **Then** Rate Limit: fixed window (e.g. 60 seconds, 100 requests, keyed by IP), keeping the default `429` action.
4. Save and **Publish**.

On Vercel Hobby (one rate-limit rule per project), replace any older path-based rule on `/search` or `/anime/*` so Vercel does not intercept with its generic 429 page first. Link prefetches (`next-router-prefetch`) are excluded, and if the firewall check fails or exceeds 400 ms, pages load normally. Search also enforces an in-app limit of 20 requests per minute.

</details>
