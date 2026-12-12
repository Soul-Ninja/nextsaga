import type { AniUpcoming } from './anilist';
import { fold, type MalUpcoming } from './mal';
import type { Anime, Seed } from './types';

/**
 * How awaited an unreleased title is: how many fans have it on their MyAnimeList and AniList lists before it is out
 * (owner-approved 2026-12-12, docs/DATA_SOURCES.md). The result only orders titles; it is never shown as a number.
 */
type Entry = { titles: string[]; kind: 'SEQUEL' | 'NEW' | 'MOVIE'; score: number; manhwa?: boolean };

/**
 * How many MAL users there are per AniList user, as the median over the titles on both lists: the sites differ in size,
 * so adding their counts up would let the bigger one decide. 1 when no title is on both.
 */
export function siteRatio(mal: MalUpcoming[], anilist: AniUpcoming[]): number {
  const byId = new Map(mal.map((m) => [m.id, m.fans]));
  const ratios = anilist.flatMap((a) => { const m = a.malId && byId.get(a.malId); return m && a.fans ? [m / a.fans] : []; }).sort((a, b) => a - b);
  const mid = ratios.length >> 1;
  return ratios.length === 0 ? 1 : ratios.length % 2 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2;
}

/** The two lists as one: an entry on both scores the average of MAL's count and AniList's scaled to MAL's size, else the one it has. */
function entries(mal: MalUpcoming[], anilist: AniUpcoming[]): Entry[] {
  const ratio = siteRatio(mal, anilist);
  const byId = new Map(mal.map((m) => [m.id, m]));
  const joined = anilist.map((a): Entry => {
    const m = a.malId ? byId.get(a.malId) : undefined;
    if (m) byId.delete(m.id);
    const counts = [m?.fans, a.fans && a.fans * ratio].filter((n): n is number => !!n);
    // AniList links sequels explicitly, so it decides what is one: MAL's "… Golden Land Arc" looks like a new series.
    return { titles: [...a.seriesTitles, ...(m?.titles ?? [])], kind: a.isFilm ? 'MOVIE' : a.isNew ? 'NEW' : 'SEQUEL', manhwa: a.manhwa,
      score: counts.reduce((sum, n) => sum + n, 0) / (counts.length || 1) };
  });
  const malOnly = [...byId.values()].filter((m) => m.season > 0).map((m): Entry => ({ titles: m.titles, kind: m.format === 'MOVIE' ? 'MOVIE' : m.season > 1 ? 'SEQUEL' : 'NEW', score: m.fans ?? 0 }));
  return [...joined, ...malOnly];
}

const fits = (a: Anime, kind: Entry['kind']) => (kind === 'MOVIE') === (a.format === 'MOVIE') && !(kind === 'NEW' && a.aired);

/** Marks each title with how awaited its upcoming release is, and whether AniList links it to a manhwa. Exact titles only; an entry fitting two titles is skipped. */
export function withAnticipation(seed: Seed, mal: MalUpcoming[], anilist: AniUpcoming[]): Seed {
  const byTitle = new Map<string, Set<Anime>>();
  for (const a of seed.anime) for (const t of Object.values(a.titles).map(fold).filter(Boolean)) byTitle.set(t, (byTitle.get(t) ?? new Set()).add(a));
  const facts = new Map<string, Pick<Anime, 'anticipation' | 'manhwa'>>();
  for (const e of entries(mal, anilist)) {
    const hits = new Set(e.titles.flatMap((t) => [...(byTitle.get(fold(t)) ?? [])]).filter((a) => fits(a, e.kind)));
    if (hits.size !== 1) continue;
    const [anime] = hits;
    const old = facts.get(anime!.id);
    facts.set(anime!.id, {
      ...old, ...(e.manhwa && { manhwa: true }),
      ...(e.score > 0 && { anticipation: Math.max(Math.round(e.score), old?.anticipation ?? 0) }), // two announced seasons: the more awaited one
    });
  }
  return { ...seed, anime: seed.anime.map((a) => ({ ...a, ...facts.get(a.id) })) };
}
