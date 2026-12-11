'use client';

import { useSyncExternalStore } from 'react';

// The visitor's country for "Where to watch", kept only in this browser (see the privacy page).
export const REGION_KEY = 'nextsaga:region';
const COUNTRY = /^[A-Z]{2}$/;

// shortcut: common single-country time zones only (the platform has no zone -> country table); add zones as fans ask.
const ZONE_COUNTRY: Record<string, string> = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Taipei': 'TW', 'Asia/Hong_Kong': 'HK',
  'Asia/Manila': 'PH', 'Asia/Jakarta': 'ID', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Bangkok': 'TH', 'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Warsaw': 'PL', 'Europe/Istanbul': 'TR',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR', 'America/Argentina/Buenos_Aires': 'AR',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU', 'Pacific/Auckland': 'NZ',
};

/**
 * A chosen country; else the one the device's time zone points to (Asia/Kolkata -> India), a better guide than the
 * language list, which often says en-US anywhere; else the region in the language settings ("en-IN" -> "IN"); else null.
 */
function read(): string | null {
  try {
    const saved = localStorage.getItem(REGION_KEY);
    if (saved && COUNTRY.test(saved)) return saved;
  } catch {
    // storage blocked: fall back to the time zone and language settings
  }
  const byZone = ZONE_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone];
  if (byZone) return byZone;
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = tag.split('-').find((part, i) => i > 0 && COUNTRY.test(part));
    if (region) return region;
  }
  return null;
}

let region: string | null | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getSnapshot = () => (region === undefined ? (region = read()) : region);

function setRegion(next: string) {
  if (!COUNTRY.test(next)) return;
  try {
    localStorage.setItem(REGION_KEY, next);
  } catch {
    // storage blocked: the choice still applies for this visit
  }
  region = next;
  listeners.forEach((l) => l());
}

/** The visitor's country (null on the server and when the browser gives none) and a way to change it. */
export function useRegion(): { region: string | null; setRegion: (country: string) => void } {
  return { region: useSyncExternalStore(subscribe, getSnapshot, () => null), setRegion };
}
