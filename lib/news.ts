import type { Anime, ReleaseEvent, Seed } from './types';
import { narrows, titleOf, windowLabel } from './universe';

/**
 * News: one shape for every story, whoever it comes from. `status` says how sure it is and is always shown:
 * CONFIRMED (the official source is cited), REPORTED (a publication or database reports it), RUMOUR (unconfirmed) and
 * PREDICTION (analysis). The last two must carry a `note` on where they come from and how likely they are.
 */
export type NewsCategory = 'ANIME' | 'MANGA' | 'MANHWA' | 'INDUSTRY';
interface Story {
  id: string;
  category: NewsCategory;
  title: string;
  url: string; // the source's article, or a page here
  source: string;
  publishedAt: string; // UTC instant
  animeIds?: string[]; // titles here that it is about (linkNews)
  posterPath?: string; // theirs
}
export type NewsItem = Story & ({ status: 'CONFIRMED' | 'REPORTED'; note?: string } | { status: 'RUMOUR' | 'PREDICTION'; note: string });
export const STATUS: Record<NewsItem['status'], string> = { CONFIRMED: 'Confirmed', REPORTED: 'Reported', RUMOUR: 'Rumour', PREDICTION: 'Prediction' };
export const isSpeculation = (n: NewsItem) => n.status === 'RUMOUR' || n.status === 'PREDICTION';

// ---- Anime News Network's public newsfeed (owner-approved 2026-12-12, see docs/DATA_SOURCES.md): headline and link only.
const FEED = 'https://www.animenewsnetwork.com/all/rss.xml?ann-edition=w';
const SECTIONS = /^\/(news|interest|interview|feature)\//; // not reviews, previews, contests or press releases
const CATEGORY: Record<string, NewsCategory> = { Anime: 'ANIME', Manga: 'MANGA', Novels: 'MANGA', Korean: 'MANHWA', Industry: 'INDUSTRY', People: 'INDUSTRY' };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => (dec || hex ? String.fromCodePoint(parseInt(dec ?? hex, dec ? 10 : 16)) : ENTITIES[name] ?? all));
const field = (item: string, tag: string) => decode((item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').trim());

/** The feed's stories that belong here. Anything without a headline, date, known category or link to ANN is dropped. */
export function parseAnn(xml: string): NewsItem[] {
  return (xml.match(/<item>[\s\S]*?<\/item>/g) ?? []).flatMap((item): NewsItem[] => {
    const title = field(item, 'title').replace(/<[^>]+>/g, '').slice(0, 300);
    const category = CATEGORY[field(item, 'category')];
    const published = Date.parse(field(item, 'pubDate'));
    let url: URL;
    try { url = new URL(field(item, 'link')); } catch { return []; }
    if (!title || !category || Number.isNaN(published) || url.origin !== 'https://www.animenewsnetwork.com' || !SECTIONS.test(url.pathname)) return [];
    return [{ id: `ann-${url.pathname.split('.').pop()}`, status: 'REPORTED', category, title, url: url.href, source: 'Anime News Network', publishedAt: new Date(published).toISOString() }];
  });
}

export async function fetchAnn(fetchImpl: typeof fetch = fetch): Promise<NewsItem[]> {
  const res = await fetchImpl(FEED, { headers: { 'User-Agent': 'Nextsaga/1.0 (https://github.com/Soul-Ninja/nextsaga)' }, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
  if (!res.ok) throw new Error(`Anime News Network failed: HTTP ${res.status}`);
  return parseAnn(await res.text());
}

// ---- Our own stories: what changed in the release data.

const subject = (a: Anime, e: ReleaseEvent) => {
  const part = e.seasonName ?? (e.season !== undefined && e.season > 1 ? `Season ${e.season}` : '');
  return [titleOf(a), part, e.episode !== undefined && e.episode > 1 && `episode ${e.episode}`].filter(Boolean).join(' ');
};

/** Date changes, and premieres new to the schedule, as stories. Weekly episodes count only when their date moves. */
export function releaseNews(seed: Seed): NewsItem[] {
  const anime = new Map(seed.anime.map((a) => [a.id, a]));
  const evidence = new Map(seed.evidence.map((e) => [e.id, e]));
  const label = (w: ReleaseEvent['window']) => windowLabel(w, 'Asia/Tokyo');
  return seed.events.flatMap((e): NewsItem[] => {
    const a = anime.get(e.animeId);
    const proof = evidence.get(e.evidenceIds[0] ?? '');
    if (!a || !proof) return [];
    const base: Omit<Story, 'id' | 'title' | 'publishedAt'> & { status: 'CONFIRMED' | 'REPORTED' } = {
      category: 'ANIME', url: `/anime/${a.slug}`, source: `Nextsaga, from ${proof.sourceName} data`, animeIds: [a.id],
      ...(a.posterPath && { posterPath: a.posterPath }), status: proof.confidence === 'OFFICIAL' ? 'CONFIRMED' : 'REPORTED',
    };
    const last = e.history?.at(-1);
    if (last) {
      const title = narrows(last.previous, e.window) ? `${subject(a, e)} now has a date: ${label(e.window)}`
        : e.window.precision === 'TBA' ? `${subject(a, e)} no longer has a release date (was ${label(last.previous)})`
        : `${subject(a, e)} moves from ${label(last.previous)} to ${label(e.window)}`;
      return [{ ...base, id: `date-${e.id}-${last.changedAt}`, title, publishedAt: last.changedAt }];
    }
    if (!e.firstSeen || (e.episode !== undefined && e.episode > 1)) return [];
    const when = e.window.precision === 'TBA' ? 'date to be announced' : label(e.window);
    return [{ ...base, id: `new-${e.id}`, title: `${subject(a, e)} joins the release calendar: ${when}`, publishedAt: e.firstSeen }];
  });
}

// ---- Which titles a headline is about.

const words = (s: string) => ` ${s.normalize('NFKC').toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** A title and its short form before a colon or dash ("Frieren"). One short word ("Given") would match ordinary sentences, so it is skipped. */
const aliases = (title: string) => [title, title.split(/:\s|\s[-–—]/)[0]!].map(words).filter((w) => w.trim().length >= (w.trim().includes(' ') ? 5 : 6));

export const mentions = (headline: string, title: string) => { const h = words(headline); return aliases(title).some((a) => h.includes(a)); };

// Where the title ends in "Dead Account Manga Enters Hiatus" or "Blue Box Season 2 Adds Cast".
const AFTER_TITLE = /\s(?:(?:TV|Short|Original|Mini-)\s?Anime|Anime|Manga|Manhwa|Webtoon|(?:Light )?Novels?|Films?|Movie|Stage|Live-Action|Spinoff|Side Story|Stop-Motion|CG|\d+(?:st|nd|rd|th) Season|Season|Series|Creator|Author|Gets?|Reveals?|Unveils?|Adds?|Ends?|Enters?|Delayed|Debuts?|Premieres?|Screens|Streams?|Launches|Casts?|Joins|Returns)\b/i;

/** What a headline's title might be, to look it up: the words before the news itself, then without "Author's" in front. */
export function titleGuesses(headline: string): string[] {
  const start = headline.replace(/^(?:(?:\d{4}|New|Live-Action|Web Novel,?|Webtoon|Manga)\s+)+/i, '');
  const guess = start.split(AFTER_TITLE)[0]!.replace(/^['"‘“]|['"’”]$|['’]s$/g, '').trim();
  if (guess === headline || guess.length < 3) return []; // no news word found: the headline is not about one title
  const afterAuthor = guess.match(/^\S+ \S+['’]s (.{5,})$/)?.[1];
  return afterAuthor ? [guess, afterAuthor] : [guess];
}

/** The titles at the front of a section: from its newest stories, those with art first. */
export const frontPage = (items: NewsItem[], size: number) =>
  items.slice(0, size * 2).sort((a, b) => Number(Boolean(b.posterPath)) - Number(Boolean(a.posterPath))).slice(0, size);

/** Whether a looked-up title is the one meant: the headline contains it, or it is the long form of a name of three words or more. */
export const isMeant = (headline: string, guess: string, title: string) =>
  mentions(headline, title) || (words(guess).trim().split(' ').length >= 3 && words(title).startsWith(words(guess)));

/** Ties each story to the anime in its headline, and borrows that title's poster. */
export function linkNews(items: NewsItem[], anime: Anime[]): NewsItem[] {
  return items.map((n) => {
    if (n.animeIds) return n;
    const about = anime.filter((a) => Object.values(a.titles).some((t) => mentions(n.title, t)))
      .sort((a, b) => titleOf(b).length - titleOf(a).length); // the fullest match first
    const poster = about.find((a) => a.posterPath)?.posterPath;
    return about.length > 0 ? { ...n, animeIds: about.map((a) => a.id), ...(poster && { posterPath: poster }) } : n;
  });
}

const DAY = 86_400_000;
const ABOUT_A_DATE = /\b(debuts?|premieres?|delay(s|ed)?|postpone[sd]?|release|opens|dates?|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

/** Newest first, each story once: no repeated headline, and no date story of ours that a publication already covers. */
export function mergeNews(...lists: NewsItem[][]): NewsItem[] {
  const all = lists.flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const seen = new Set<string>();
  return all.filter((n) => {
    const key = words(n.title);
    if (seen.has(key)) return false;
    seen.add(key);
    return !(n.url.startsWith('/') && all.some((o) => !o.url.startsWith('/') && !isSpeculation(o) && ABOUT_A_DATE.test(o.title) &&
      o.animeIds?.some((id) => n.animeIds?.includes(id)) && Math.abs(Date.parse(o.publishedAt) - Date.parse(n.publishedAt)) < 3 * DAY));
  });
}

/** The lead story: from the last three days, about the most popular title, with art. Never a rumour or a prediction. */
export function leadStory(items: NewsItem[], anime: Anime[]): NewsItem | undefined {
  const fame = new Map(anime.map((a) => [a.id, a.popularity ?? 0]));
  const score = (n: NewsItem) => Math.max(0, ...(n.animeIds ?? []).map((id) => fame.get(id) ?? 0));
  const newest = Date.parse(items[0]?.publishedAt ?? '');
  return items.filter((n) => n.posterPath && !isSpeculation(n) && newest - Date.parse(n.publishedAt) < 3 * DAY).sort((a, b) => score(b) - score(a))[0];
}
