import type { Anime } from './types';

/** Where a title is first released: Japan, unless it is a Korean or Chinese adaptation of a manhwa (`country`, lib/tmdb.ts). */
export const homeOf = (anime: Pick<Anime, 'country'> | undefined): string => anime?.country ?? 'JP';

/** The zone a home country's dates belong to; a country missing here has no known zone, so its dates are never put on a clock. */
export const HOME_ZONE: Record<string, string> = { JP: 'Asia/Tokyo', KR: 'Asia/Seoul', CN: 'Asia/Shanghai' };

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => regionNames.of(code) ?? code;

/** "Japan TV from Jul 3, 2024" / "Starts on Japan TV …"; elsewhere only the date, as many of those shows are web releases. */
export const firstShown = (date: string, started: boolean, home: string) =>
  home === 'JP' ? `${started ? 'Japan TV from' : 'Starts on Japan TV'} ${date}` : `${started ? 'From' : 'Starts'} ${date}`;
