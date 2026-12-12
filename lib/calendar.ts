import type { Anime, ReleaseEvent, Seed } from './types';
import { episodeLabel, isUpcoming, titleOf, whereLabel } from './universe';

/**
 * Followed titles' upcoming releases as an iCalendar file (RFC 5545) to add to Google, Apple or Outlook calendars.
 * Only releases with a known day become events: an announced or expected time is a timed event, a day without a time
 * is an all-day event on the source's own date (for Japanese TV, Japan's date), and a month, season, year or TBA is
 * left out rather than pinned to an invented day. Each event keeps a stable UID, so importing a newer file updates it.
 */
export interface CalendarExport { ics: string; events: number; undated: number }

// Text values escape backslash, semicolon, comma and newlines (RFC 5545 §3.3.11).
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines longer than 75 octets continue on the next line after a space (§3.1); counted in UTF-8 bytes, never splitting a character.
function fold(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (bytes + size > (out.length === 0 ? 75 : 74)) { out.push(current); current = ''; bytes = 0; }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+/, ''); // 2026-11-20T15:15:00Z -> 20261120T151500Z

function when(event: ReleaseEvent): string[] | null {
  const w = event.window;
  if (w.precision === 'EXACT') return [`DTSTART:${stamp(new Date(w.instantUtc).toISOString())}`];
  if (w.precision === 'DAY') {
    const next = new Date(Date.parse(`${w.localDate}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    return [`DTSTART;VALUE=DATE:${w.localDate.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${next.replace(/-/g, '')}`];
  }
  return null;
}

/** What the event is called and says. A time taken from the weekly slot is marked in the name, where every calendar shows it. */
function describe(event: ReleaseEvent, a: Anime, siteUrl: string): { summary: string; details: string } {
  const w = event.window;
  const timeNote = w.precision === 'EXACT'
    ? (event.expectedTime ? 'Expected time from the weekly broadcast slot, not yet confirmed.' : '')
    : `Date only, no time announced${w.precision === 'DAY' && w.timezone ? ` (date in ${w.timezone.replace(/_/g, ' ')})` : ''}.`;
  return {
    summary: `${[titleOf(a), episodeLabel(event)].filter(Boolean).join(' · ')}${event.expectedTime ? ' (expected time)' : ''}`,
    details: [whereLabel(event), timeNote, 'Dates can change: check the page before you rely on it.', `${siteUrl}/anime/${a.slug}`].filter(Boolean).join('\n'),
  };
}

/** Google Calendar's "new event" page filled in with one release, or null when no day is known (never an invented one). */
export function googleCalendarUrl(event: ReleaseEvent, a: Anime, siteUrl: string): string | null {
  const dates = when(event)?.map((l) => l.slice(l.indexOf(':') + 1));
  if (!dates) return null;
  const { summary, details } = describe(event, a, siteUrl);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: summary, dates: `${dates[0]}/${dates[1] ?? dates[0]}`, details })}`;
}

export function calendarFor(seed: Seed, animeIds: string[], now: string, siteUrl: string): CalendarExport {
  const wanted = new Set(animeIds);
  const anime = new Map(seed.anime.map((a) => [a.id, a]));
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nextsaga//Followed releases//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Nextsaga follows'];
  let events = 0;
  let undated = 0;
  for (const event of seed.events) {
    const a = anime.get(event.animeId);
    if (!a || !wanted.has(event.animeId) || !isUpcoming(event, now)) continue;
    const dates = when(event);
    if (!dates) { undated++; continue; }
    const { summary, details } = describe(event, a, siteUrl);
    lines.push('BEGIN:VEVENT', `UID:${event.id}@nextsaga`, `DTSTAMP:${stamp(new Date(now).toISOString())}`, ...dates,
      `SUMMARY:${esc(summary)}`, `DESCRIPTION:${esc(details)}`, `URL:${siteUrl}/anime/${a.slug}`,
      'TRANSP:TRANSPARENT', // a release never shows the viewer as busy
      // A reminder 30 minutes before a timed release, or at 9 AM on a date-only day; calendars that ignore imported reminders use their own.
      'BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${event.window.precision === 'EXACT' ? '-PT30M' : 'PT9H'}`, `DESCRIPTION:${esc(titleOf(a))}`, 'END:VALARM',
      'END:VEVENT');
    events++;
  }
  lines.push('END:VCALENDAR');
  return { ics: lines.map(fold).join('\r\n') + '\r\n', events, undated };
}
