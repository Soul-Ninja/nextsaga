# Nextsaga — Data Sources, Provenance and Asset Policy

> The project was called Nextwatch until 2026-12-05. Approvals recorded below under that period apply to the same project; the MyAnimeList API client was renamed to Nextsaga on 2026-12-06; the TMDB API key holds no site-specific details (owner, 2026-12-06), so nothing there needs renaming; the AniList enquiry (2026-11-17) still uses the old name.

**Status:** REQUIRED PRE-IMPLEMENTATION RESEARCH. No provider is automatically approved by inclusion below.

## 1. Non-negotiable source gate
Before importing or redistributing third-party data, record **current** terms, authorization for this particular product, commercial-use rules, attribution, caching/storage restrictions, rate limits, redistribution, asset rights, and contact/approval evidence. Free-to-query does **not** mean free-to-republish or commercially reuse. A third-party API's uptime does not imply perpetual availability.

### Provider evaluation register
Terms read 2026-11-17 from the providers' own pages. Not legal advice; nothing below is an approval.

| Candidate | Intended use | What the current terms say | Status |
|---|---|---|---|
| AniList GraphQL | Exact Japan airing times (`airingSchedule`), seasons, titles, `idMal` link | Free for non-commercial use; commercial use free under $150/month revenue, a licence above that. **Prohibits** "competing, non-complementary services of the same nature" (names list/tracker services, applies to media data too), using the API "as a backup or data storage service", and "hoarding or mass collection". Rate limit 90/min, **currently degraded to 30/min**, plus a burst limiter; a 429 means a 1-minute timeout with `Retry-After`; limit raises not accepted now. ([terms](https://docs.anilist.co/guide/terms-of-use), [rate limits](https://docs.anilist.co/guide/rate-limiting)) | **APPROVED WITH LIMITS by the project owner (2026-12-08), on AniList's published terms (no reply to the 2026-11-17 email yet; a follow-up is advised):** a title's characters (name, MAIN or SUPPORTING role, picture) on its title page only; one search request per title, cached 6 hours, never during a build (30 requests per minute while degraded); matched to the TMDB title by exact title and kind, skipped when ambiguous; pictures shown from AniList's own server (`s4.anilist.co`, character `medium` size), never downloaded, rehosted or resized, credited "Characters and pictures from AniList" with a link; character art belongs to its rights holders, remove on request. **Widened by the owner (2026-12-08):** a series' season structure too: each season or part AniList lists as a sequel (name, episode count, status, start date at AniList's own precision), followed with up to 5 requests per title (AniList nests two levels per request), cached 6 hours, never during a build; used to show seasons as AniList separates them, to place TMDB's episodes in them by Japan air date, and (2026-12-08) to list a season AniList shows as not yet released among that title's releases on its title page, labelled with AniList as the source, when TMDB and MyAnimeList do not already announce it. **Widened again by the owner (2026-12-08):** each season's YouTube trailer ID (linked out to YouTube as a plain link, never embedded, like TMDB's) and its "Official Site" link (http/https only), read in the same requests, no extra calls. **Upcoming list approved by the owner (2026-12-08):** AniList's 100 most popular not-yet-released TV, TV-short and ONA entries (`status: NOT_YET_RELEASED`, by popularity; 2 requests per 6-hour refresh, including during builds) supply announced sequels (entries with a series PREQUEL) for Horizon and the home page: start date or broadcast season at AniList's precision, sourced to AniList; each is tied to a TMDB series by exact title (its own or its prequels' titles with "Season N"/"Part N" removed), skipped when ambiguous; up to 40 series missing from TMDB's feed are looked up on TMDB; TMDB and MyAnimeList keep precedence. Known risk: AniList runs AniChart, and its terms prohibit "competing, non-complementary" services; the owner accepted this pending AniList's reply. New series and films that exist only on AniList are not added. Still no user data, lists, tracking or per-episode airing times from AniList; anything more needs a new owner decision. Earlier: owner emailed AniList (2026-11-17). Re-read 2026-12-07 for character data (characters with pictures and MAIN/SUPPORTING roles): terms unchanged; still degraded to 30 requests per minute, rate-limit raises still not accepted; images (character or cover art) are not addressed, so treat them like TMDB art (belongs to the rights holders) and decide separately. |
| MyAnimeList API v2 | Cross-check broadcast day/time and dates | Agreement last modified 2019-08-08. Must notify MAL before release (and before adding ads); MAL may review and disapprove. Subscriptions, paid tiers or donation quotas need written authorisation; non-disruptive ads are tolerated in non-commercial apps. **No combining the API with services not authorised in writing**, no derivative works of MAL content, no imitating MAL. No server-side storage of MAL user data; remove content within 24 hours on request. Client ID must stay secret. No rate limit published; MAL may limit at will. Images not addressed: treat as not permitted. ([agreement](https://myanimelist.net/static/apiagreement.html)) | **APPROVED WITH LIMITS by the project owner (2026-11-18).** Notice sent to MAL support 2026-11-17 (section 4(b)); MAL support replied 2026-11-18 that it cannot give individual permission but "please feel free to use it within the guidelines", and that excessive requests may lead to restricted access. Limits: weekly broadcast slot and dates only, used as a cross-check and labelled "Expected"; no MAL images; at most a few requests per refresh; Client ID kept server-side in `MAL_CLIENT_ID`; notify MAL before adding ads. **Launch notice sent 2026-12-06** (owner's reply in the same MAL support email thread) with the new name and live address https://nextsaga.vercel.app, restating the limits above; no reply recorded yet. **Widened by the project owner (2026-12-07):** MAL's upcoming list (`/anime/ranking?ranking_type=upcoming`, one more request per refresh) supplies the announced start of TV sequels titled "Season N" (year, season, month or day, exactly as precise as MAL lists it, labelled with MyAnimeList as the source). Each is attached only to a TMDB title with the same name; up to 40 such series missing from TMDB's upcoming feed are looked up on TMDB (posters and synopses stay TMDB's). Still no MAL images, synopses or scores, and no titles that exist only on MAL. Updates: [MAL API Club](https://myanimelist.net/clubs.php?cid=13727), [apiconfig](https://myanimelist.net/apiconfig). |
| Jikan | MAL-derived data/trailers | Not reviewed; unofficial scraper of MAL, so it inherits MAL's terms problem. | **Do not use** |
| Kitsu | Supplemental identity/metadata; considered 2026-12-07 for characters | Live terms page still behind a Cloudflare check (2026-12-07). The terms text in Kitsu's own public web repository (`hummingbird-me/kitsu-web`, `markdown/terms.md`, "Version 1.0, December 1, 2016"; may be older than the live page) says Kitsu Content (text, images, data compilations) may not be displayed or pasted "to any other website or web page" without prior written consent (§1.3), that API use is "subject to a separate set of terms available upon request", and forbids scraping without express written consent. Whether its API gives characters a main/supporting role was not confirmed. | **Not usable without Kitsu's written permission** |
| TMDB | Anime films' per-country release dates; possibly streaming availability | Free licence is **non-commercial only**; ads count as commercial and need a paid agreement (price not published). Cache at most 6 months; purge on termination. Attribution required with an approved logo and "uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB". Rate limit about 40 requests per **second**, may change; respect 429. Watch-provider (JustWatch) rules not covered by these pages. ([terms](https://www.themoviedb.org/api-terms-of-use), [rate limits](https://developer.themoviedb.org/docs/rate-limiting)) | **APPROVED WITH LIMITS by the project owner (2026-11-17): non-commercial use only, with TMDB attribution; adding ads first requires a TMDB commercial agreement**. **Poster art APPROVED WITH LIMITS by the project owner (2026-11-29):** shown from TMDB's own image server (`image.tmdb.org`, TMDB's pre-made sizes) with TMDB credit; never downloaded, rehosted, resized or cached by Nextsaga (so no Next.js image optimizer); non-commercial only, same as above. TMDB does not own the art (it is user-uploaded and belongs to the rights holders); remove any image on a rights holder's request. |
| Official studio/distributor websites | Event announcements, official trailers | Rights to copy/host metadata, images and videos; automation rules | **Case-by-case verification** |
| Editorial curated entries | Early seed catalog and corrections | Human verification, original source attribution, accuracy and upkeep | **Permitted only with lawful source material** |

This list is a research queue, **not** permission to connect or scrape these services. Re-check provider terms at integration and periodically afterward.

## 2. Approval record template
```md
## Provider: ...
- URL and API owner:
- Intended use / product context:
- Terms URL and date checked:
- Commercial use permitted? Evidence:
- Competing app restriction? Evidence:
- Allowed fields / redistribution / caching TTL:
- Image and trailer ownership / embedding rights:
- Rate limiting / auth requirements:
- Outage and retirement policy:
- Attribution wording:
- Reviewer / approver / date:
- Decision: APPROVED | APPROVED WITH LIMITS | PENDING | REJECTED
```

## 3. Fact hierarchy and provenance
Store source links and verification times per claim. Prefer official studio, production committee, distributor or platform announcements for exact releases; flag secondary database entries as secondary evidence. Editorial correction is a documented override, not a silent truth rewrite. Maintain old/new changes and their sources, particularly postponements and changes in precision.

## 4. Date-precision and distribution policy
- **EXACT:** a confirmed timestamp and timezone; countdown to this event only.
- **DAY:** confirmed calendar day without dependable time; show date only.
- **MONTH:** show month/year.
- **SEASON:** show winter/spring/summer/fall + year; anime season convention may need explicit definition.
- **YEAR:** show year only.
- **TBA:** show `Release date unannounced`.
- TV broadcasts, international streaming, local cinema releases, sub/dub releases and trailer events must not share a fake global `releaseAt`.
- `Broadcast aired in Japan` does not mean `available to stream in India` or any other region.
- A changed/retracted date invalidates previous countdown and generates an audit record.

## 5. Images, trailers, typography
- Title-page extras (owner-approved 2026-12-06, in chat): TMDB backdrops (banner art) and cast profile photos on the same terms as poster art (hotlinked from `image.tmdb.org` in TMDB's own sizes, TMDB credit, non-commercial, never rehosted or transformed; `lib/poster.ts`). Voice cast, key crew, keywords and recommendations are TMDB data under the existing approval. Character artwork is **not** used: TMDB has none, and AniList (which has it) is still pending.
- Trailers (owner decision 2026-12-06): a link to the official YouTube video from TMDB's video list (`site: YouTube`, 11-character key checked), opened on youtube.com. No embedded player, so no YouTube scripts or cookies load on Nextsaga and the privacy section stays true. Embedding would need a privacy update first.
- TMDB trending (owner-approved 2026-12-06): `/trending/all/week`, filtered to anime, used for the home Top 10's "This week" view and a title's "#N in trending anime this week". The daily list ("Today") was removed on 2026-12-07 at the owner's request.
- All-time list (owner request 2026-12-07): `/discover/{tv,movie}` sorted by `vote_count.desc` (Japanese-language animation), merged by TMDB's rating count, for the Top 10's "All time" view. The counts only order the list and are never displayed. Two requests, cached 24 hours.
- Genres and tags (2026-12-07): canonical fan genres (`lib/genres.ts`) derived only from each title's TMDB genres and keywords. Keywords come on the existing detail requests (`append_to_response=keywords`), so no extra calls. A title is tagged only when TMDB lists a matching genre or keyword; adult tags are not mapped. Shown as TMDB's attention ranking (explained on the About page), never as a count of viewers. Weekly list read at most every 6 hours, up to 15 pages (usually 3–8).
- Catalog size (2026-12-06): the search box shows TMDB's `total_results` for Japanese-language animation (TV + film), rounded down to the thousand, refreshed daily; plain "Search titles" when unavailable.
- TMDB popularity score (2026-11-29): used only to order premieres and choose the home-page hero, labelled as TMDB's score and never shown as a count of people. It is part of the already-approved TMDB data.
- Asset inventory: TMDB poster art (see the TMDB row above), hotlinked from `image.tmdb.org`; owner: the title's rights holders; limits: non-commercial, no rehosting or transformation. Only plain TMDB file paths are accepted (`lib/poster.ts`).
- Maintain an inventory of assets: source, creator/owner, license or authorization, attribution, format and expiry/limits.
- Prefer authorized official poster/key art URLs or licensed assets; do not assume any API image can be downloaded, rehosted, transformed or redistributed.
- Embed official trailer videos where the host and owner permit embedding; use platform controls; respect privacy and autoplay policies.
- Use original, commissioned or properly licensed art for general branding and atmospheric backgrounds.
- Never ship artist images scraped from search results as production assets without permissions.
- Do not distribute proprietary fonts without license.

## 6. Ingestion quality and corrections
Every ingestion batch logs source status, fetch timestamp, normalization version, rejected rows, changed records and current freshness. Keep low-confidence/ambiguous matches out of public definitive claims. Provide a user-facing correction/report link; document manual fixes with verification evidence.

## 7. Immediate feasibility checkpoint
The app is **not ready for live-source implementation** until at least one adequate source or curated publishing workflow has approved rights to supply a useful catalog and release-event information. Mock fixtures are safe for development when clearly identified as fictional examples; they are not license substitutes at public launch.
