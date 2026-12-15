'use client';

import Link from 'next/link';
import { useState } from 'react';
import { calendarFor } from '../../lib/calendar';
import type { NewsItem } from '../../lib/news';
import { releaseLabel } from '../../lib/showcase';
import { SITE_URL } from '../../lib/site';
import { shortWhere, titleOf, type UniverseItem } from '../../lib/universe';
import { CalendarLink } from '../CalendarLink';
import { FeaturedCountdown } from '../Countdown';
import { NewsCard } from '../NewsCard';
import { NextRow } from '../Personal';
import { Poster } from '../Poster';
import { useSeed } from '../SeedProvider';
import { useMine } from '../useMine';
import { useViewer } from '../useViewer';
import { saveFile } from './saveFile';

/**
 * Every dated follow as one calendar file for Apple, Outlook or Google calendars, which then do the reminding. A
 * snapshot, not a subscription: a subscription address would have to carry the follow list in its URL.
 */
function CalendarExport({ ids }: { ids: string[] }) {
  const seed = useSeed();
  const [status, setStatus] = useState('');
  const download = () => {
    const { ics, events, undated } = calendarFor(seed, ids, new Date().toISOString(), SITE_URL);
    saveFile(ics, 'text/calendar', 'nextsaga-follows.ics');
    setStatus(`Saved ${events} ${events === 1 ? 'release' : 'releases'} to a calendar file. Open it to add them to your calendar.${undated ? ` ${undated} without a release day yet ${undated === 1 ? 'was' : 'were'} left out.` : ''}`);
  };
  return (
    <div className="calendar-export">
      <button type="button" className="btn" onClick={download}>Download all as a calendar file</button>
      <p className="calendar-note">For Apple, Outlook or Google calendars, with reminders. Only releases with a known day are included, and the file does not update itself when a date moves.</p>
      <p className="backup-status" role="status">{status}</p>
    </div>
  );
}

const hasDay = (i: UniverseItem) => i.next?.window.precision === 'EXACT' || i.next?.window.precision === 'DAY';
const UPCOMING = 6;

/** The top of My Universe: the next followed release counting down, the ones after it, and what is new about any of them. */
export function Dashboard({ news }: { news: NewsItem[] }) {
  const view = useViewer(''); // rendered in the browser only, where the real clock is used
  const mine = useMine(view.now);
  const items = mine.next().filter((i) => i.next);
  const stories = mine.news(news).slice(0, 5);
  const [first, ...rest] = items;
  return (
    <div className="mine-top">
      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">Upcoming for you</h2>
        {first?.next ? (
          <>
            <div className="mine-next">
              <Poster anime={first.anime} size="w342" title={titleOf(first.anime)} />
              <div>
                <h3><Link prefetch={false} href={`/anime/${first.anime.slug}`}>{titleOf(first.anime)}</Link></h3>
                <p className="meta">{releaseLabel({ ...first, next: first.next })} · {shortWhere(first.next)}</p>
                <FeaturedCountdown event={first.next} zone={view.zone} local={view.local} now={view.now} />
                <CalendarLink anime={first.anime} event={first.next} />
              </div>
            </div>
            <ul className="preview-list">
              {rest.slice(0, UPCOMING).map((i) => <NextRow key={i.anime.id} item={i} zone={view.zone} now={view.now} action={<CalendarLink anime={i.anime} event={i.next!} />} />)}
            </ul>
            {items.some(hasDay) && <CalendarExport ids={mine.ids} />}
          </>
        ) : <p className="empty">Nothing is announced for the titles you follow right now. New dates show up here on their own.</p>}
      </section>
      <section aria-labelledby="updates-heading">
        <div className="section-head">
          <h2 id="updates-heading">News on your titles</h2>
          <Link className="section-more" href="/news">All news</Link>
        </div>
        {stories.length > 0
          ? <ul className="news-list">{stories.map((n) => <li key={n.id}><NewsCard item={n} zone={view.zone} /></li>)}</ul>
          : <p className="empty">No stories about your titles in the last few days. Date changes and announcements appear here.</p>}
      </section>
    </div>
  );
}
