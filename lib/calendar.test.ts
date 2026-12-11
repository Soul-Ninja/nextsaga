import { describe, expect, it } from 'vitest';
import { calendarFor } from './calendar';
import { seed } from './seed';

const NOW = '2026-11-16T03:00:00Z';
const SITE = 'https://nextsaga.example';
const unfold = (ics: string) => ics.replace(/\r\n /g, '');

describe('calendarFor', () => {
  it('turns followed releases with a known day into events, never inventing a day or time', () => {
    const { ics, events, undated } = calendarFor(seed, ['a-starfall', 'a-lantern'], NOW, SITE);
    const text = unfold(ics);
    expect(events).toBe(2); // episode 5 in Japan (exact time) and in India (date only); episode 4 has already aired
    expect(undated).toBe(1); // Lantern Tide: January 2027 has no day, so it is left out
    expect(text).toContain('UID:e-starfall-ep5-jp@nextsaga\r\nDTSTAMP:20261116T030000Z\r\nDTSTART:20261120T151500Z\r\n');
    expect(text).toContain('DTSTART;VALUE=DATE:20261121\r\nDTEND;VALUE=DATE:20261122\r\n'); // all day, on India's own date
    expect(text).toContain('Date only\\, no time announced (date in Asia/Kolkata).');
    expect(text).not.toContain('e-starfall-ep4-jp');
    expect(text).not.toContain('e-lantern');
    expect(text).toContain(`URL:${SITE}/anime/starfall-courier`);
    expect(text.match(/TRIGGER:-PT30M/g)).toHaveLength(1); // timed: 30 minutes before
    expect(text.match(/TRIGGER:PT9H/g)).toHaveLength(1); // date only: 9 AM on the day
  });

  it('is a valid iCalendar shape: CRLF lines, folded at 75 bytes, escaped text, only followed titles', () => {
    const { ics } = calendarFor(seed, ['a-starfall'], NOW, SITE);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.split('BEGIN:VEVENT').length - 1).toBe(2);
    expect(calendarFor(seed, [], NOW, SITE).events).toBe(0);
  });

  it('marks a time taken from a weekly slot as expected', () => {
    const expected = { ...seed, events: seed.events.map((e) => (e.id === 'e-starfall-ep5-jp' ? { ...e, expectedTime: true } : e)) };
    expect(unfold(calendarFor(expected, ['a-starfall'], NOW, SITE).ics)).toContain('Expected time from the weekly broadcast slot\\, not yet confirmed.');
  });
});
