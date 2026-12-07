import { monthStart, span, type UniverseItem } from './universe';

export type Bucket = 'THIS_SEASON' | 'NEXT_SEASON' | 'SEASON_3' | 'SEASON_4' | 'LATER' | 'TBA';

// The named seasons, in order from the one we are in. Anything beyond the last goes in LATER.
const SEASON_BUCKETS = ['THIS_SEASON', 'NEXT_SEASON', 'SEASON_3', 'SEASON_4'] as const;

const SEASONS = ['Winter', 'Spring', 'Summer', 'Fall'];

/** First day of the anime season (Jan/Apr/Jul/Oct) containing a YYYY-MM-DD date. */
export function seasonStart(date: string): string {
  const [year, month] = date.split('-').map(Number) as [number, number];
  return monthStart(year, month - ((month - 1) % 3));
}

const addSeason = (start: string) => {
  const [year, month] = start.split('-').map(Number) as [number, number];
  return monthStart(year, month + 3);
};

export const seasonName = (start: string) =>
  `${SEASONS[(Number(start.slice(5, 7)) - 1) / 3]} ${start.slice(0, 4)}`;

/**
 * A release goes in a season bucket only if its whole remaining window fits inside that season,
 * so "2027" never lands in "Winter 2027" just because January is its earliest possible date.
 */
export function bucketOf(item: UniverseItem, now: string): Bucket {
  const s = item.next && span(item.next.window);
  if (!s) return 'TBA';
  const today = new Date(now).toISOString().slice(0, 10);
  const starts = [seasonStart(today)];
  while (starts.length <= SEASON_BUCKETS.length) starts.push(addSeason(starts.at(-1)!));
  const startDate = s[0].slice(0, 10) > today ? s[0].slice(0, 10) : today;
  const endDate = s[0] === s[1] // exact instant: its day is the whole window
    ? new Date(Date.parse(`${startDate}T00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    : s[1];
  if (endDate <= starts[1]!) return 'THIS_SEASON';
  const i = SEASON_BUCKETS.findIndex((_, n) => n > 0 && startDate >= starts[n]! && endDate <= starts[n + 1]!);
  return i > 0 ? SEASON_BUCKETS[i]! : 'LATER';
}

export interface HorizonGroup {
  bucket: Bucket;
  /** "This season · Fall 2026", "Spring 2027", "Later": the group's name in one line. */
  heading: string;
  /** "This season", "Spring 2027", "Later": the short name, without the season the first two stand for. */
  label: string;
  /** The season name behind "This season" and "Next season". */
  season?: string;
  items: UniverseItem[];
}

/** Titles with an upcoming release, grouped by when it can happen and sorted by earliest possible date. */
export function horizonGroups(items: UniverseItem[], now: string): HorizonGroup[] {
  let start = seasonStart(new Date(now).toISOString().slice(0, 10));
  const groups: HorizonGroup[] = SEASON_BUCKETS.map((bucket, n) => {
    const season = seasonName(start);
    start = addSeason(start);
    const relative = ['This season', 'Next season'][n];
    return relative
      ? { bucket, heading: `${relative} · ${season}`, label: relative, season, items: [] }
      : { bucket, heading: season, label: season, items: [] };
  });
  groups.push({ bucket: 'LATER', heading: 'Later', label: 'Later', items: [] }, { bucket: 'TBA', heading: 'Date not announced', label: 'Date not announced', items: [] });
  const startOf = (i: UniverseItem) => (i.next && span(i.next.window)?.[0]) || '￿';
  const sorted = [...items].sort((a, b) => startOf(a).localeCompare(startOf(b)));
  for (const item of sorted) groups.find((g) => g.bucket === bucketOf(item, now))!.items.push(item);
  return groups;
}
