import type { Anime, Seed } from './types';
import { TAGS, tagsOf } from './genres';
import { parseFollows, parseFollowTitles, POSTER, type FollowTitles } from './follows';

/**
 * A visitor's own shelves beside Following: what they are watching, plan to watch, have completed or dropped. One shelf per title,
 * kept in this browser only (localStorage), with the label needed to show it later even when the title has left the
 * upcoming schedule. Continue watching and Plan to watch also follow the title (app/ShelfPicker.tsx); Completed and Dropped
 * leave Following as it is, so a watched series can still be followed for its next season.
 */
export const LISTS_KEY = 'nextsaga:lists';
// 'watched' is shown as Completed; the stored value keeps its first name so saved lists survive the rename.
export const SHELVES = ['watching', 'plan', 'watched', 'dropped'] as const;
export type Shelf = (typeof SHELVES)[number];
export const SHELF_LABEL: Record<Shelf, string> = { watching: 'Continue watching', plan: 'Plan to watch', watched: 'Completed', dropped: 'Dropped' };
export interface Saved { shelf: Shelf; title: string; slug: string; posterPath?: string; tags?: string[]; savedAt: string }
export type Lists = Record<string, Saved>;

const ID = /^[a-z0-9-]{1,100}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isShelf = (v: unknown): v is Shelf => typeof v === 'string' && (SHELVES as readonly string[]).includes(v);

function entry(value: unknown): Saved | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!isShelf(v.shelf) || typeof v.title !== 'string' || !v.title.trim() || v.title.length > 500) return null;
  if (typeof v.slug !== 'string' || !SLUG.test(v.slug) || v.slug.length > 150) return null;
  const savedAt = typeof v.savedAt === 'string' && !Number.isNaN(Date.parse(v.savedAt)) ? v.savedAt : new Date(0).toISOString();
  return { shelf: v.shelf, title: v.title, slug: v.slug, ...(typeof v.posterPath === 'string' && POSTER.test(v.posterPath) && { posterPath: v.posterPath }), ...(Array.isArray(v.tags) && { tags: v.tags.filter((t: unknown): t is string => typeof t === 'string' && TAGS.includes(t)) }), savedAt };
}

/** Stored lists -> lists. Anything unreadable is dropped, never an error, so one bad entry cannot lose the rest. */
export function parseLists(raw: string | null): Lists {
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).flatMap(([id, v]) => {
      const saved = ID.test(id) ? entry(v) : null;
      return saved ? [[id, saved]] : [];
    }));
  } catch {
    return {};
  }
}

export type ListedAnime = Pick<Anime, 'id' | 'slug' | 'posterPath' | 'tags' | 'genres'>;

/** Puts a title on a shelf, moves it, or (shelf null) takes it off its shelf. */
export function setShelf(lists: Lists, anime: ListedAnime, title: string, shelf: Shelf | null, now: string): Lists {
  const rest = { ...lists };
  delete rest[anime.id];
  if (!shelf) return rest;
  return { ...rest, [anime.id]: { shelf, title, slug: anime.slug, ...(anime.posterPath && POSTER.test(anime.posterPath) && { posterPath: anime.posterPath }), ...(tagsOf(anime).length > 0 && { tags: tagsOf(anime) }), savedAt: now } };
}

/** The ids on one shelf, most recently saved first. */
export const onShelf = (lists: Lists, shelf: Shelf) =>
  Object.entries(lists).filter(([, s]) => s.shelf === shelf).sort(([, a], [, b]) => b.savedAt.localeCompare(a.savedAt)).map(([id]) => id);

/** Adds saved titles the schedule does not carry (most watched shows), so they can still be listed with their poster. */
export function withSavedTitles(seed: Seed, lists: Lists): Seed {
  const known = new Set(seed.anime.map((a) => a.id));
  return { ...seed, anime: [...seed.anime, ...Object.entries(lists).filter(([id]) => !known.has(id))
    .map(([id, s]) => ({ id, slug: s.slug, titles: { en: s.title }, ...(s.posterPath && { posterPath: s.posterPath }), ...(s.tags && { tags: s.tags }) }))] };
}

// ---- Backup: one file holding follows and lists, since nothing is stored anywhere but this browser.

export interface Backup { follows: string[]; followTitles: FollowTitles; lists: Lists }

export const toBackup = (b: Backup) => JSON.stringify({ app: 'nextsaga', version: 1, ...b }, null, 2);

/** A backup file's text -> its contents, validated like stored data; null when it is not a Nextsaga backup. */
export function parseBackup(text: string): Backup | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || (value as { app?: unknown }).app !== 'nextsaga') return null;
  const v = value as Record<string, unknown>;
  return {
    follows: parseFollows(JSON.stringify(v.follows ?? [])).filter((id) => ID.test(id)),
    followTitles: parseFollowTitles(JSON.stringify(v.followTitles ?? {})),
    lists: parseLists(JSON.stringify(v.lists ?? {})),
  };
}

/** Restoring adds to what is here rather than replacing it, so a restore can never lose anything. */
export function mergeBackup(current: Backup, restored: Backup): Backup {
  return {
    follows: [...new Set([...current.follows, ...restored.follows])],
    followTitles: { ...restored.followTitles, ...current.followTitles },
    lists: { ...restored.lists, ...current.lists }, // a title shelved here keeps its current shelf
  };
}
