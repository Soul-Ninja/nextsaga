'use client';

import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { episodeLabel, titleOf, upcomingFor, whenLabel, type UniverseItem } from '../../lib/universe';
import { withFollowTitles } from '../../lib/follows';
import { mergeBackup, onShelf, parseBackup, SHELF_LABEL, SHELVES, toBackup, withSavedTitles, type Shelf } from '../../lib/lists';
import type { NewsItem } from '../../lib/news';
import { AnticipatedRail } from '../Discover';
import { FollowButton } from '../FollowButton';
import { PickedForYou } from '../Personal';
import { Poster } from '../Poster';
import { useSeed } from '../SeedProvider';
import { ShelfPicker } from '../ShelfPicker';
import { useFollows } from '../useFollows';
import { useLists } from '../useLists';
import { Dashboard } from './Dashboard';
import { saveFile } from './saveFile';

type Tab = 'following' | Shelf;

// Only rendered in the browser (both stores are ready only there), so the viewer's zone and clock are safe to read.
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function Following() {
  const seed = useSeed();
  const { ids, titles } = useFollows();
  const items = upcomingFor(withFollowTitles(seed, titles), ids, new Date().toISOString());
  if (items.length === 0) {
    // An empty list is the first visit for most people, so offer titles to follow right here instead of a dead end.
    return (
      <>
        <p className="empty">
          You’re not following anything yet. Follow a title and its next release, with any date change, shows up here.
          {' '}Start with the picks below, or <Link href="/radar">browse this week’s Radar</Link>.
        </p>
        <AnticipatedRail builtAt={new Date().toISOString()} />
      </>
    );
  }
  return (
    <>
      <h2 className="sr-only">Titles you follow</h2>
      <ul className="poster-grid shelf-grid">
        {items.map((item) => {
          const title = titleOf(item.anime);
          return <UniverseTile key={item.anime.id} item={item} title={title} emptyWhen="Nothing new announced" action={<FollowButton animeId={item.anime.id} title={title} />} />;
        })}
      </ul>
    </>
  );
}

// What a shelf is for, said where it is empty, so the first visit shows how to fill it.
const EMPTY: Record<Shelf, string> = {
  watching: 'Series you are in the middle of. Open a title and choose “Continue watching”.',
  plan: 'Anime you want to start. Open a title and choose “Plan to watch”.',
  watched: 'Anime you have finished. Open a title and choose “Completed”; new seasons still show here.',
  dropped: 'Anime you stopped. Open a title and choose “Dropped”.',
};

/** One saved title in the library: poster, title, what comes next for it (a new season shows here), and its action. */
function UniverseTile({ item, title, emptyWhen, action }: { item: UniverseItem; title: string; emptyWhen: string; action: ReactNode }) {
  const { next, dateChanged } = item;
  return (
    <li className="tile shelf-tile">
      <Link href={`/anime/${item.anime.slug}`} className="tile-link">
        <Poster anime={item.anime} size="w342" title={title} />
        <span className="tile-title">{title}</span>
      </Link>
      <p className={next ? 'tile-when' : 'meta tile-meta'}>
        {next ? (
          <>
            {['Next: ' + whenLabel(next, zone()), episodeLabel(next)].filter(Boolean).join(' · ')}
            {dateChanged && <span className="badge">Date changed</span>}
          </>
        ) : emptyWhen}
      </p>
      {action}
    </li>
  );
}

function ShelfList({ shelf }: { shelf: Shelf }) {
  const seed = useSeed();
  const { lists } = useLists();
  const items = upcomingFor(withSavedTitles(seed, lists), onShelf(lists, shelf), new Date().toISOString());
  if (items.length === 0) return <p className="empty shelf-empty">{EMPTY[shelf]}</p>;
  return (
    <>
      <h2 className="sr-only">{SHELF_LABEL[shelf]}</h2>
      <ul className="poster-grid shelf-grid">
        {items.map((item) => {
          const title = lists[item.anime.id]?.title ?? titleOf(item.anime);
          return <UniverseTile key={item.anime.id} item={item} title={title} emptyWhen="Nothing new announced" action={<ShelfPicker anime={item.anime} title={title} />} />;
        })}
      </ul>
    </>
  );
}

/** Save everything to a file and bring it back: the only copy lives in this browser, so this is how it moves or survives. */
function Backup() {
  const { ids, titles, restore } = useFollows();
  const { lists, replace } = useLists();
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const download = () => {
    saveFile(toBackup({ follows: ids, followTitles: titles, lists }), 'application/json', `nextsaga-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setStatus('Backup saved to your downloads.');
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    const restored = file.size <= 1_000_000 ? parseBackup(await file.text()) : null; // a real backup is a few kilobytes
    if (input.current) input.current.value = '';
    if (!restored) { setStatus('That file is not a Nextsaga backup. Nothing was changed.'); return; }
    const merged = mergeBackup({ follows: ids, followTitles: titles, lists }, restored);
    restore(merged.follows, merged.followTitles);
    replace(merged.lists);
    setStatus(`Restored: ${merged.follows.length} followed, ${Object.keys(merged.lists).length} in your lists. Anything already here was kept.`);
  };

  return (
    <section className="backup" aria-labelledby="backup-heading">
      <h2 id="backup-heading">Back up your lists</h2>
      <p>Your follows and lists are saved only in this browser. Save a backup file to keep them safe or move them to another device.</p>
      <div className="backup-actions">
        <button type="button" className="btn" onClick={download}>Save backup</button>
        <input ref={input} id="restore-file" type="file" accept="application/json,.json" onChange={(e) => upload(e.target.files?.[0])} />
        <label htmlFor="restore-file" className="btn">Restore from a file</label>
      </div>
      <p className="backup-status" role="status">{status}</p>
    </section>
  );
}

function Universe({ news }: { news: NewsItem[] }) {
  const follows = useFollows();
  const { lists, ready } = useLists();
  const [tab, setTab] = useState<Tab>('following');
  if (!follows.ready || !ready) return <p className="empty">Loading your lists…</p>;

  const counts: Record<Tab, number> = { following: follows.ids.length, watching: 0, plan: 0, watched: 0, dropped: 0 };
  for (const s of Object.values(lists)) counts[s.shelf]++;
  const tabs: Array<[Tab, string]> = [['following', 'Following'], ...SHELVES.map((s): [Tab, string] => [s, SHELF_LABEL[s]])];
  const total = new Set([...follows.ids, ...Object.keys(lists)]).size;

  return (
    <>
      <p className="universe-summary">
        {total === 0 ? 'Nothing saved yet.' : `${total} ${total === 1 ? 'title' : 'titles'} in your universe · ${counts.following} followed · ${counts.watched} completed`}
        <span className="universe-local"> Saved in this browser only.</span>
      </p>
      {counts.following > 0 && <Dashboard news={news} />}
      <h2 className="mine-library">Your library</h2>
      <div className="universe-tabs" role="group" aria-label="Your lists">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}<span className="tab-count">{counts[id]}</span>
          </button>
        ))}
      </div>
      {tab === 'following' ? <Following /> : <ShelfList shelf={tab} />}
      <PickedForYou builtAt="" />
      <Backup />
    </>
  );
}

export function MyUniverse({ news }: { news: NewsItem[] }) {
  return (
    <section aria-labelledby="universe-heading">
      <h1 id="universe-heading">My Universe</h1>
      <Universe news={news} />
    </section>
  );
}
