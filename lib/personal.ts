import type { FollowTitles } from './follows';
import { tagsOf } from './genres';
import type { Lists } from './lists';
import { mentions, type NewsItem } from './news';
import { withFollowTitles } from './follows';
import type { Highlight } from './showcase';
import type { Seed } from './types';
import { span, titleOf, upcomingFor, type UniverseItem } from './universe';

/**
 * Personalisation, from the follows and lists in the visitor's browser. Every page that adapts to the visitor (home, My
 * Universe, News) asks these functions, so a title gets the same treatment everywhere and nothing is sent to a server.
 */

/** Followed titles with what comes next for each, soonest first; titles with nothing announced last. */
export function followedNext(seed: Seed, ids: string[], titles: FollowTitles, now: string): UniverseItem[] {
  const start = (i: UniverseItem) => (i.next && span(i.next.window)?.[0]) || '\uffff';
  return upcomingFor(withFollowTitles(seed, titles), ids, now).sort((a, b) => Number(!a.next) - Number(!b.next) || start(a).localeCompare(start(b)));
}

/** Stories about followed titles, matched by title too, since a followed title may not be in the schedule. */
export function newsFor(news: NewsItem[], seed: Seed, ids: string[], titles: FollowTitles): NewsItem[] {
  const wanted = new Set(ids);
  const names = withFollowTitles(seed, titles).anime.filter((a) => wanted.has(a.id)).flatMap((a) => Object.values(a.titles));
  return news.filter((n) => n.animeIds?.some((id) => wanted.has(id)) || names.some((t) => mentions(n.title, t)));
}

export interface Taste { id: string; title: string; tags: string[] }

/** What the visitor likes: followed titles first, then their lists. Dropped titles say the opposite and are left out. */
export function tastesOf(seed: Seed, ids: string[], titles: FollowTitles, lists: Lists): Taste[] {
  const anime = new Map(seed.anime.map((a) => [a.id, a]));
  const all = [...ids, ...Object.keys(lists).filter((id) => lists[id]!.shelf !== 'dropped' && !ids.includes(id))];
  return all.flatMap((id) => {
    const a = anime.get(id);
    const tags = a ? tagsOf(a) : titles[id]?.tags ?? lists[id]?.tags ?? [];
    const title = a ? titleOf(a) : titles[id]?.title ?? lists[id]?.title;
    return title && tags.length > 0 ? [{ id, title, tags }] : [];
  });
}

export interface Pick { item: Highlight; because: string; shared: string[] }
const PER_TASTE = 3; // one favourite must not fill the whole row

/**
 * Upcoming titles like the ones the visitor saved: at least two shared genres or tags, rarer ones counting more, each
 * naming the saved title it resembles. Nothing is suggested without that link.
 */
export function suggest(items: Highlight[], tastes: Taste[], skip: Set<string>, limit: number): Pick[] {
  const count = new Map<string, number>();
  for (const i of items) for (const t of tagsOf(i.anime)) count.set(t, (count.get(t) ?? 0) + 1);
  const weight = (t: string) => Math.log(1 + items.length / (count.get(t) ?? 1));
  const used = new Map<string, number>();
  return items.filter((i) => !skip.has(i.anime.id)).flatMap((item) => {
    const tags = new Set(tagsOf(item.anime));
    const best = tastes.map((t) => {
      const shared = t.tags.filter((x) => tags.has(x)).sort((a, b) => weight(b) - weight(a));
      return { t, shared, score: shared.reduce((n, x) => n + weight(x), 0) };
    }).filter((m) => m.shared.length >= 2).sort((a, b) => b.score - a.score)[0];
    return best ? [{ item, because: best.t.title, shared: best.shared.slice(0, 3), score: best.score }] : [];
  }).sort((a, b) => b.score - a.score || (b.item.anime.popularity ?? 0) - (a.item.anime.popularity ?? 0))
    .filter((p) => { const n = used.get(p.because) ?? 0; used.set(p.because, n + 1); return n < PER_TASTE; })
    .slice(0, limit).map(({ item, because, shared }) => ({ item, because, shared }));
}
