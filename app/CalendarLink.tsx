import { googleCalendarUrl } from '../lib/calendar';
import { SITE_URL } from '../lib/site';
import type { Anime, ReleaseEvent } from '../lib/types';
import { titleOf } from '../lib/universe';

/** Adds one release to Google Calendar; nothing for a release with no known day, since there is no day to put it on. */
export function CalendarLink({ anime, event }: { anime: Anime; event: ReleaseEvent }) {
  const href = googleCalendarUrl(event, anime, SITE_URL);
  return href && <a className="calendar-link" href={href} target="_blank" rel="noopener noreferrer">Add to Google Calendar<span className="sr-only"> for {titleOf(anime)} (opens in a new tab)</span></a>;
}
