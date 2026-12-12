import { genreNames, linkedTitle, type GenredTitle, type LinkedTitle, type Theme, type TitleExtras } from './extras';
import { fold } from './mal';
import { isAnime, tmdbGet, tmdbIdentity } from './tmdb';
import { FACTS } from './triviaFacts';

/**
 * What a title page offers to explore next: anime that share its themes, and trivia. Similarity comes from TMDB
 * keywords, where a rare shared theme counts for more than a common one; trivia from TMDB credits plus hand-checked
 * facts (lib/triviaFacts.ts). Nothing is guessed: a question without data behind it is not asked.
 */
/** `label` says how it relates to the title on the page and `detail` gives the evidence; nothing is listed without both. */
export interface SimilarTitle extends LinkedTitle { label: string; detail: string }
export interface TriviaItem { level: 'Casual' | 'Fan' | 'Deep cut'; q: string; a: string; spoiler?: boolean; source?: string }

/** One keyword's best-known anime and how many anime carry it in all. */
export interface ThemeTitles { name: string; total: number; titles: GenredTitle[] }
/** Someone's other anime work, best known first. */
export interface PersonWork { voiced: Array<{ title: string; character: string }>; directed: string[]; created: LinkedTitle[] }

type Fetch = typeof fetch;
type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(row) : []);
const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

const discover = (kind: 'tv' | 'movie', filter: string) =>
  `/discover/${kind}?language=en-US&with_genres=16&with_original_language=ja&include_adult=false&sort_by=vote_count.desc&${filter}`;

export async function fetchTheme(token: string, kind: 'tv' | 'movie', theme: Theme, fetchImpl: Fetch = fetch): Promise<ThemeTitles> {
  const data = await tmdbGet<unknown>(discover(kind, `with_keywords=${theme.id}`), token, fetchImpl);
  if (!row(data) || !Array.isArray(data.results)) throw new Error('Invalid TMDB keyword response');
  return { name: theme.name, total: Number(data.total_results) || 0, titles: rows(data.results).flatMap((r) => { const t = linkedTitle(r, kind); return t ? [{ ...t, genres: genreNames(r.genre_ids) }] : []; }) };
}

export async function fetchStudioTitles(token: string, kind: 'tv' | 'movie', studioId: number, fetchImpl: Fetch = fetch): Promise<LinkedTitle[]> {
  const data = await tmdbGet<unknown>(discover(kind, `with_companies=${studioId}`), token, fetchImpl);
  return rows(row(data) ? data.results : undefined).flatMap((t) => linkedTitle(t, kind) ?? []);
}

/** Parts too small to be a role worth a question. */
const CROWD = /various|additional|narrat|announcer|self|\/|,/i;
const MIN_EPISODES = 6;
const CREATOR_JOBS = ['Original Story', 'Original Concept', 'Comic Book', 'Novel']; // as lib/extras.ts reads 'Original creator'

export async function fetchPerson(token: string, id: number, fetchImpl: Fetch = fetch): Promise<PersonWork> {
  const data = await tmdbGet<unknown>(`/person/${id}/combined_credits?language=en-US`, token, fetchImpl);
  const known = (v: unknown) => rows(v).filter(isAnime).sort((a, b) => Number(b.vote_count) - Number(a.vote_count));
  const credits = row(data) ? data : {};
  return {
    voiced: known(credits.cast).flatMap((c) => {
      const title = linkedTitle(c)?.title;
      const character = typeof c.character === 'string' ? c.character.replace(/\s*\([^)]*\)/g, '').trim() : '';
      const recurring = c.media_type === 'movie' || Number(c.episode_count) >= MIN_EPISODES;
      return title && character && recurring && !CROWD.test(character) ? [{ title, character }] : [];
    }).slice(0, 20),
    // A TV credit of plain "Director" may be a single episode, so only series directors count there.
    directed: [...new Set(known(credits.crew).filter((c) => c.job === (c.media_type === 'tv' ? 'Series Director' : 'Director')).flatMap((c) => linkedTitle(c)?.title ?? []))].slice(0, 20),
    created: known(credits.crew).filter((c) => CREATOR_JOBS.includes(c.job as string)).flatMap((c) => linkedTitle(c) ?? []).slice(0, 20),
  };
}

/** "Naruto" and "Naruto Shippūden", or "Dragon Ball" and "Dragon Ball Z": one name begins the other. */
const sameFranchise = (a: string, b: string) => {
  const [x, y] = [fold(a), fold(b)].sort((p, q) => p.length - q.length) as [string, string];
  return x === y || (x.length >= 4 && y.startsWith(x));
};
const distinct = (titles: string[], self: string) =>
  titles.reduce<string[]>((out, t) => (sameFranchise(t, self) || out.some((o) => sameFranchise(o, t)) ? out : [...out, t]), []);

const ANIME_ON_TMDB = 5000; // shortcut: rough catalogue size for weighing rarity; only the order of the results depends on it
const RECOMMENDED = 3; // what TMDB's own recommendation adds, about one fairly distinctive theme
const SIMILAR_MAX = 8; // past this, matches get loose
// Keywords as wide as a genre: sharing them alone makes a broad match, not a similar story.
const BROAD = new Set(['action', 'adventure', 'comedy', 'drama', 'fantasy', 'romance', 'supernatural', 'science fiction', 'shounen', 'shoujo', 'seinen', 'josei', 'school', 'slice of life', 'iyashikei']);

export interface SimilarInput {
  self: { id: string; titles: string[]; genres: string[] }; // titles in every language, to spot its own recaps and spin-offs
  themes: ThemeTitles[];
  recommended: GenredTitle[];
  creator?: { name: string; titles: LinkedTitle[] };
  studio?: { name: string; titles: LinkedTitle[] };
}

/**
 * Related anime in the owner's order of priority (2026-12-12): similar stories first (the same kind of show, with at
 * least two shared themes, one of them more specific than a genre), then the same original creator, then the same animation studio, then broader matches
 * on theme or genre. Each later tier is used only while the list is short. One title per franchise, every one with the
 * reason it is there, and a short list stays short rather than being padded with titles nothing connects.
 */
export function rankSimilar({ self, themes, recommended, creator, studio }: SimilarInput): SimilarTitle[] {
  const found = new Map<string, { item: GenredTitle; shared: Array<{ name: string; weight: number }> }>();
  for (const theme of themes) {
    const weight = Math.max(0.1, Math.log(ANIME_ON_TMDB / Math.max(1, theme.total))) * (BROAD.has(theme.name) ? 0.5 : 1);
    for (const item of theme.titles) {
      const entry = found.get(item.id) ?? { item, shared: [] };
      entry.shared.push({ name: theme.name, weight });
      found.set(item.id, entry);
    }
  }
  const recommends = new Set(recommended.map((r) => r.id));
  const ranked = [...found.values()].map(({ item, shared }) => {
    const names = shared.sort((a, b) => b.weight - a.weight).map((s) => s.name);
    return { item, names, specific: names.some((n) => !BROAD.has(n)), score: shared.reduce((sum, s) => sum + s.weight, recommends.has(item.id) ? RECOMMENDED : 0) };
  }).sort((a, b) => b.score - a.score);

  // Loose themes ("rivalry", "friendship") also fit romances and music dramas, so most of the genres must match too.
  const needed = Math.ceil(self.genres.length * 0.6);
  const sameKind = (genres: string[]) => self.genres.filter((g) => genres.includes(g)).length >= needed;
  const isStory = (r: typeof ranked[number]) => r.specific && r.names.length >= 2 && sameKind(r.item.genres);
  const plain = ({ id, title, format, posterPath }: GenredTitle): LinkedTitle => ({ id, title, format, ...(posterPath && { posterPath }) });
  const tagged = (r: typeof ranked[number], label: string): SimilarTitle => ({ ...plain(r.item), label, detail: r.names.slice(0, 3).join(', ') });
  const tiers: SimilarTitle[][] = [
    ranked.filter(isStory).map((r) => tagged(r, 'Similar story')),
    (creator?.titles ?? []).map((t) => ({ ...t, label: 'Same original creator', detail: creator!.name })),
    (studio?.titles ?? []).map((t) => ({ ...t, label: 'Same animation studio', detail: studio!.name })),
    ranked.filter((r) => !isStory(r) && (r.names.length >= 2 || recommends.has(r.item.id))).map((r) => tagged(r, r.names.length > 1 ? 'Related themes' : 'Related theme')),
    recommended.flatMap((t) => {
      const same = t.genres.filter((g) => self.genres.includes(g));
      return same.length >= 2 ? [{ ...plain(t), label: 'Same genres', detail: same.join(', ') }] : [];
    }),
  ];
  const own = self.titles.map(fold).filter((t) => t.length >= 4);
  const isOwn = (item: LinkedTitle) => item.id === self.id || self.titles.some((t) => sameFranchise(item.title, t)) || own.some((t) => fold(item.title).includes(t));
  const out: SimilarTitle[] = [];
  for (const item of tiers.flat()) {
    if (out.length >= SIMILAR_MAX) break;
    if (!isOwn(item) && !out.some((o) => o.id === item.id || sameFranchise(o.title, item.title))) out.push(item);
  }
  return out;
}

/** Everything the questions are built from; a source that failed is simply absent. */
export interface TriviaInput {
  animeId: string; title: string; extras: Pick<TitleExtras, 'leads' | 'director' | 'studio' | 'source' | 'crew'>;
  people: Map<number, PersonWork>; studioTitles: string[];
}

const LEVELS: TriviaItem['level'][] = ['Casual', 'Fan', 'Deep cut'];

export function titleTrivia({ animeId, title, extras, people, studioTitles }: TriviaInput): TriviaItem[] {
  const items: TriviaItem[] = [...(FACTS[animeId] ?? [])];
  const { leads, director, studio, source } = extras;

  const creators = extras.crew.find((c) => c.role === 'Original creator')?.names ?? [];
  if (source) items.push({ level: 'Casual', q: `Is ${title} an original story or an adaptation?`, a: `An adaptation: it is based on a ${source}${creators.length > 0 ? `, with ${list(creators)} credited for the original work` : ''}.` });

  for (const lead of leads) {
    const roles = (people.get(lead.id)?.voiced ?? []).filter((v) => !sameFranchise(v.title, title) && fold(v.character) !== fold(lead.character)); // a cameo is the same role
    const picked = distinct(roles.map((r) => r.title), title).slice(0, 3).map((t) => roles.find((r) => r.title === t)!);
    if (picked.length > 0) items.push({ level: 'Fan', q: `Where else have you heard the voice of ${lead.character}?`, a: `${lead.name} voices ${lead.character}, and is also credited as ${list(picked.map((r) => `${r.character} in ${r.title}`))}.` });
  }

  const other = distinct(studioTitles, title).slice(0, 4);
  if (studio && other.length > 0) items.push({ level: 'Fan', q: `Which other well-known anime did ${studio.name} work on?`, a: `${list(other)}.` });

  const directed = director ? distinct(people.get(director.id)?.directed ?? [], title).slice(0, 3) : [];
  if (director && directed.length > 0) items.push({ level: 'Deep cut', q: `What else has ${title} director ${director.name} directed?`, a: `${list(directed)}.` });

  return items.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
}

export const kindOf = (animeId: string) => tmdbIdentity(animeId)?.kind;
