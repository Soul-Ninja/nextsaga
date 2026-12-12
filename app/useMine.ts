'use client';

import type { NewsItem } from '../lib/news';
import { followedNext, newsFor, suggest, tastesOf } from '../lib/personal';
import { upcomingHighlights } from '../lib/showcase';
import { useSeed } from './SeedProvider';
import { useFollows } from './useFollows';
import { useLists } from './useLists';

/** The visitor's side of the site, worked out in the browser from their follows and lists (lib/personal.ts). */
export function useMine(now: string) {
  const seed = useSeed();
  const { ids, titles, ready } = useFollows();
  const { lists, ready: listsReady } = useLists();
  return {
    ready: ready && listsReady, // false on the server: personal sections then render nothing rather than a wrong state
    ids,
    next: () => followedNext(seed, ids, titles, now),
    news: (all: NewsItem[]) => newsFor(all, seed, ids, titles),
    picks: (limit: number) => suggest(upcomingHighlights(seed, now), tastesOf(seed, ids, titles, lists), new Set([...ids, ...Object.keys(lists)]), limit),
  };
}
