import type { Anime, ReleaseEvent, ReleaseWindow } from './types';

/** Where a title is first released: Japan, unless it is a Korean or Chinese adaptation of a manhwa (`country`, lib/tmdb.ts). */
export const homeOf = (anime: Pick<Anime, 'country'> | undefined): string => anime?.country ?? 'JP';

/** The zone a home country's dates belong to; a country missing here has no known zone, so its dates are never put on a clock. */
export const HOME_ZONE: Record<string, string> = { JP: 'Asia/Tokyo', KR: 'Asia/Seoul', CN: 'Asia/Shanghai' };

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => regionNames.of(code) ?? code;

/** "Japan TV from Jul 3, 2024" / "Starts on Japan TV …"; elsewhere only the date, as many of those shows are web releases. */
export const firstShown = (date: string, started: boolean, home: string) =>
  home === 'JP' ? `${started ? 'Japan TV from' : 'Starts on Japan TV'} ${date}` : `${started ? 'From' : 'Starts'} ${date}`;

/**
 * The listed weekly episode that is really a new season's first. TMDB often counts straight through seasons, so a season
 * MAL or AniList starts on January 10 is TMDB's "episode 25" that day. A late-night slot can be filed a day apart;
 * weekly episodes are a week apart, so one day cannot pick the wrong one.
 */
export function seasonOpener(own: ReleaseEvent[], start: ReleaseWindow, home: string): ReleaseEvent | undefined {
  if (start.precision !== 'DAY') return undefined;
  const dayOf = (w: ReleaseWindow) => w.precision === 'DAY' ? w.localDate
    : w.precision === 'EXACT' ? new Intl.DateTimeFormat('en-CA', { timeZone: HOME_ZONE[home] ?? 'UTC' }).format(new Date(w.instantUtc)) : null;
  return own.find((e) => {
    const day = e.kind === 'TV_BROADCAST' && (e.episode ?? 0) > 1 ? dayOf(e.window) : null;
    return day !== null && Math.abs(Date.parse(day) - Date.parse(start.localDate)) <= 86_400_000;
  });
}

/** That episode as the season's premiere: its own date, ID and sources, plus the source that says a season starts there. */
export const asOpener = (e: ReleaseEvent, season: Pick<ReleaseEvent, 'season' | 'seasonName'>, evidenceId: string): ReleaseEvent =>
  ({ ...e, season: undefined, ...season, episode: 1, evidenceIds: [...e.evidenceIds, evidenceId] });
