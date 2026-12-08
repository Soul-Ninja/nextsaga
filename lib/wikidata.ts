// Wikidata (CC0; owner-approved 2026-12-09, see docs/DATA_SOURCES.md): which AniList entry and official website belong
// to a TMDB title, so title pages fetch AniList by ID instead of matching titles. One query a day.
const ENDPOINT = 'https://query.wikidata.org/sparql';
// Wikimedia requires a descriptive User-Agent with contact details; the public repository, never personal data.
const USER_AGENT = 'Nextsaga/1.0 (https://github.com/Soul-Ninja/nextsaga)';
// Anime only (items with an AniList, MyAnimeList or Anime News Network ID) that have a TMDB TV or film ID.
const QUERY = `SELECT ?tv ?movie ?anilist ?site WHERE {
  { ?i wdt:P8729 ?x } UNION { ?i wdt:P4086 ?y } UNION { ?i wdt:P1985 ?z }
  OPTIONAL { ?i wdt:P4983 ?tv } OPTIONAL { ?i wdt:P4947 ?movie } FILTER(BOUND(?tv) || BOUND(?movie))
  OPTIONAL { ?i wdt:P8729 ?anilist } OPTIONAL { ?i wdt:P856 ?site }
}`;

/** What Wikidata links to one TMDB title (keyed like our anime IDs, e.g. "tmdb-tv-65942"). */
export interface WikidataLink { anilistId?: number; officialSite?: string }
export type WikidataLinks = Record<string, WikidataLink>;

type Binding = Record<string, { value?: unknown } | undefined>;
const value = (b: Binding, k: string) => (typeof b[k]?.value === 'string' ? b[k]!.value as string : undefined);
const ID = /^[1-9]\d{0,9}$/;

function plainSite(raw: string | undefined): string | undefined {
  if (!raw || raw.length > 300) return undefined;
  try {
    const u = new URL(raw);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/**
 * SPARQL JSON results -> links per TMDB title. An AniList ID is kept only when Wikidata gives exactly one for the
 * title (several mean the item covers several AniList entries, so title matching decides instead).
 */
export function parseWikidata(data: unknown): WikidataLinks {
  const rows = (data as { results?: { bindings?: unknown } })?.results?.bindings;
  const anilist = new Map<string, Set<number>>();
  const sites = new Map<string, string>();
  for (const b of Array.isArray(rows) ? rows as Binding[] : []) {
    const tv = value(b, 'tv');
    const movie = value(b, 'movie');
    const key = tv && ID.test(tv) ? `tmdb-tv-${tv}` : movie && ID.test(movie) ? `tmdb-movie-${movie}` : null;
    if (!key) continue;
    const a = value(b, 'anilist');
    if (a && ID.test(a)) anilist.set(key, (anilist.get(key) ?? new Set()).add(Number(a)));
    const site = plainSite(value(b, 'site'));
    if (site && !sites.has(key)) sites.set(key, site);
  }
  const links: WikidataLinks = {};
  for (const key of new Set([...anilist.keys(), ...sites.keys()])) {
    const ids = anilist.get(key);
    const link: WikidataLink = { ...(ids?.size === 1 && { anilistId: [...ids][0]! }), ...(sites.has(key) && { officialSite: sites.get(key)! }) };
    if (link.anilistId || link.officialSite) links[key] = link;
  }
  return links;
}

/** The whole table in one request (about 17,000 rows, a few seconds). Not stored by fetch: the caller caches the result. */
export async function fetchWikidataLinks(fetchImpl: typeof fetch = fetch): Promise<WikidataLinks> {
  const res = await fetchImpl(`${ENDPOINT}?${new URLSearchParams({ query: QUERY })}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Wikidata failed: HTTP ${res.status}`);
  return parseWikidata(await res.json());
}
