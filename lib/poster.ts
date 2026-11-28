// TMDB poster art is loaded straight from TMDB's image server: never downloaded, rehosted or resized by us
// (docs/DATA_SOURCES.md, approved 2026-11-29). Only plain relative file paths are accepted, so data can never
// point an <img> at another host.
export const POSTER_PATH = /^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/;

export const isPosterPath = (value: unknown): value is string => typeof value === 'string' && POSTER_PATH.test(value);

/** TMDB's own pre-made sizes; w154 suits list rows, w342 a title page. */
export const posterUrl = (path: string, size: 'w154' | 'w342') => `https://image.tmdb.org/t/p/${size}${path}`;
