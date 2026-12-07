/** The one title a viewer chose to keep in the home-page hero, stored in this browser only (localStorage). */
export const HERO_PIN_KEY = 'nextsaga:hero-pin';

/** Stored value -> anime id, or null. Anything unreadable or odd-looking is treated as "nothing pinned". */
export function parseHeroPin(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'string' && /^[a-z0-9-]{1,100}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}
