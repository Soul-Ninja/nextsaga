// TMDB poster art is loaded straight from TMDB's image server: never downloaded, rehosted or resized by us
// (docs/DATA_SOURCES.md, approved 2026-11-29). Only plain relative file paths are accepted, so data can never
// point an <img> at another host.
export const POSTER_PATH = /^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/;

export const isPosterPath = (value: unknown): value is string => typeof value === 'string' && POSTER_PATH.test(value);

/** TMDB's own pre-made sizes; w154 suits list rows, w342 rails and title pages, w780 the home-page hero. */
export type PosterSize = 'w154' | 'w342' | 'w780';
export const posterUrl = (path: string, size: PosterSize) => `https://image.tmdb.org/t/p/${size}${path}`;

// Backdrops (the wide banner) and cast photos follow the same rules as posters (owner-approved 2026-12-06):
// TMDB's own sizes, hotlinked, never rehosted. They use the same path check.
export type BackdropSize = 'w780' | 'w1280';
export const backdropUrl = (path: string, size: BackdropSize) => `https://image.tmdb.org/t/p/${size}${path}`;
// Streaming service logos from TMDB's watch-provider data (JustWatch), at TMDB's 92 px logo size.
export const logoUrl = (path: string) => `https://image.tmdb.org/t/p/w92${path}`;
export const profileUrl = (path: string) => `https://image.tmdb.org/t/p/w185${path}`;
// Episode stills too (owner-requested 2026-12-09), at TMDB's 300 px still size.
export const stillUrl = (path: string) => `https://image.tmdb.org/t/p/w300${path}`;
