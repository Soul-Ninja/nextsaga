import { fold } from './mal';

// AniList (approved with limits by the owner, 2026-12-08; see docs/DATA_SOURCES.md): a title's characters, their
// main/supporting role and picture, one request per title page, cached. Pictures are shown from AniList's own server.
const API = 'https://graphql.anilist.co';
const CHARACTERS_MAX = 12;
// AniList's character pictures only; its "default" placeholder is left out so the page shows its own plain tile.
const IMAGE = /^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/character\/medium\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/;

export interface Character { name: string; role: 'MAIN' | 'SUPPORTING'; image?: string }
export interface TitleCharacters { anilistId: number; characters: Character[] }

const QUERY = `query ($q: String) {
  Page(perPage: 5) {
    media(search: $q, type: ANIME, isAdult: false) {
      id format title { romaji english native }
      characters(sort: [ROLE, RELEVANCE, ID], perPage: 16) { edges { role node { name { full } image { medium } } } }
    }
  }
}`;

type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(row) : []);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/**
 * The characters of the one AniList entry titled exactly like this title (and of the same kind, film or series), or
 * null when none or several match: a wrong title's characters are worse than none. Main characters come first.
 */
export function pickCharacters(data: unknown, titles: string[], format: 'TV' | 'MOVIE'): TitleCharacters | null {
  const wanted = new Set(titles.map(fold).filter(Boolean));
  const media = rows(row(data) && row(data.data) && row(data.data.Page) ? data.data.Page.media : undefined).filter((m) => {
    const t = row(m.title) ? m.title : {};
    return Number.isSafeInteger(m.id) && (m.id as number) > 0 && (format === 'MOVIE') === (m.format === 'MOVIE') &&
      [t.english, t.romaji, t.native].some((x) => text(x) && wanted.has(fold(x)));
  });
  if (media.length !== 1) return null;
  const m = media[0]!;
  const characters = rows(row(m.characters) ? m.characters.edges : undefined).flatMap((e): Character[] => {
    const node = row(e.node) ? e.node : {};
    const name = row(node.name) ? node.name.full : undefined;
    const image = row(node.image) ? node.image.medium : undefined;
    if ((e.role !== 'MAIN' && e.role !== 'SUPPORTING') || !text(name)) return [];
    return [{ name: name.trim(), role: e.role, ...(typeof image === 'string' && IMAGE.test(image) && { image }) }];
  });
  characters.sort((a, b) => (a.role === b.role ? 0 : a.role === 'MAIN' ? -1 : 1)); // stable: AniList's order within each role
  return { anilistId: m.id as number, characters: characters.slice(0, CHARACTERS_MAX) };
}

/** One AniList request. Throws on a failed or rate-limited request (the caller shows no characters); never retries. */
export async function fetchCharacters(titles: string[], format: 'TV' | 'MOVIE', fetchImpl: typeof fetch = fetch): Promise<TitleCharacters | null> {
  const q = titles.find(text)?.slice(0, 100);
  if (!q) return null;
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { q } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`AniList failed: HTTP ${res.status}`);
  return pickCharacters(await res.json(), titles, format);
}
