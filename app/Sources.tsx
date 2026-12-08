'use client';

import type { ReleaseEvent } from '../lib/types';
import { useSeed } from './SeedProvider';

const shortDate = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(instant));

/**
 * How sure a release date is and when it was last checked. Sources are credited in the site footer and listed on the
 * About page rather than named on each line (owner decision 2026-12-09); certainty and data age stay here.
 */
export function Sources({ event, zone }: { event: ReleaseEvent; zone: string }) {
  const { evidence } = useSeed();
  const sources = event.evidenceIds.flatMap((id) => evidence.find((e) => e.id === id) ?? []);
  const official = sources.length > 0 && sources.every((s) => s.confidence === 'OFFICIAL');
  return (
    <p className="meta">
      {official ? 'Official announcement' : 'Not an official announcement'}
      {event.lastVerifiedAt && ` · Last checked ${shortDate(event.lastVerifiedAt, zone)}`}
    </p>
  );
}
