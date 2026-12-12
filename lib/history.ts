import type { ReleaseEvent, ReleaseWindow, Seed } from './types';

/** What the history file keeps per release: its last seen window and every earlier one. */
export interface HistoryEntry {
  window: ReleaseWindow;
  lastSeen: string;
  firstSeen?: string; // unknown for releases already there when recording began
  history: NonNullable<ReleaseEvent['history']>;
}

export interface HistorySnapshot {
  version: 1;
  events: Record<string, HistoryEntry>;
}

export const emptySnapshot = (): HistorySnapshot => ({ version: 1, events: {} });

const KEEP_DAYS = 30; // drop releases not seen for a month so the file stays small

// Key order differs between sources, so compare windows field by field rather than by JSON text. The zone a date is
// read in is not part of the date: gaining one (as film dates did on 2026-12-12) must not log a date change.
const sameWindow = (a: ReleaseWindow, b: ReleaseWindow) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => k !== 'timezone'));
  return [...keys].every((k) => (a as Record<string, unknown>)[k] === (b as Record<string, unknown>)[k]);
};

/** Reject anything that is not a snapshot we wrote; a bad file is treated as empty, never trusted. */
export function parseSnapshot(raw: unknown): HistorySnapshot {
  if (!raw || typeof raw !== 'object' || (raw as HistorySnapshot).version !== 1) return emptySnapshot();
  const events = (raw as HistorySnapshot).events;
  if (!events || typeof events !== 'object' || Array.isArray(events)) return emptySnapshot();
  const ok = Object.entries(events).filter(([, e]) =>
    e && typeof e === 'object' && e.window && typeof e.window === 'object' && typeof e.lastSeen === 'string' && Array.isArray(e.history));
  return { version: 1, events: Object.fromEntries(ok) };
}

/**
 * Compares freshly fetched TMDB windows (before MAL times are added) with the stored ones. A changed window keeps
 * the old one in history; nothing is ever overwritten silently. Safe to run twice: an unchanged feed changes nothing
 * except lastSeen.
 */
export function updateSnapshot(snapshot: HistorySnapshot, seed: Seed, now: string): { snapshot: HistorySnapshot; changes: number } {
  const events: Record<string, HistoryEntry> = {};
  let changes = 0;
  const recording = Object.keys(snapshot.events).length > 0; // in the very first snapshot everything would look new
  for (const e of seed.events) {
    const old = snapshot.events[e.id];
    if (!old) {
      events[e.id] = { window: e.window, lastSeen: now, ...(recording && { firstSeen: now }), history: [] };
    } else if (sameWindow(old.window, e.window)) {
      events[e.id] = { ...old, lastSeen: now };
    } else {
      changes += 1;
      events[e.id] = {
        ...old, window: e.window, lastSeen: now,
        history: [...old.history, { changedAt: now, previous: old.window, evidenceId: e.evidenceIds[0]! }],
      };
    }
  }
  // Releases missing from this fetch (aired, or briefly absent upstream) are kept for a month.
  const cutoff = Date.parse(now) - KEEP_DAYS * 86_400_000;
  for (const [id, entry] of Object.entries(snapshot.events)) {
    if (!events[id] && Date.parse(entry.lastSeen) >= cutoff) events[id] = entry;
  }
  return { snapshot: { version: 1, events }, changes };
}

/** True when two snapshots hold the same releases, windows and history (lastSeen alone is not worth a write). */
export function sameEntries(a: HistorySnapshot, b: HistorySnapshot): boolean {
  const ids = Object.keys(b.events);
  return ids.length === Object.keys(a.events).length && ids.every((id) => {
    const x = a.events[id], y = b.events[id]!;
    return x !== undefined && sameWindow(x.window, y.window) && x.history.length === y.history.length;
  });
}

/** Attaches stored date changes to the schedule so pages show "Date changed" and the earlier dates. */
export function withHistory(seed: Seed, snapshot: HistorySnapshot): Seed {
  const evidenceIds = new Set(seed.evidence.map((e) => e.id));
  return {
    ...seed,
    events: seed.events.map((e) => {
      const stored = snapshot.events[e.id]?.history.filter((h) => evidenceIds.has(h.evidenceId)) ?? [];
      const firstSeen = snapshot.events[e.id]?.firstSeen;
      return { ...e, ...(firstSeen && { firstSeen }), ...(stored.length > 0 && { history: [...(e.history ?? []), ...stored] }) };
    }),
  };
}
