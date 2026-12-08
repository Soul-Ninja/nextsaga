import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { aniSeasonFacts, episodesInSeason } from '../../../../../lib/anilist';
import { loadAniList, loadAnimeSeed, loadSeason, loadTitleExtras } from '../../../../../lib/data';
import type { SeasonDetail } from '../../../../../lib/extras';
import { stillUrl } from '../../../../../lib/poster';
import { tmdbIdentity } from '../../../../../lib/tmdb';
import type { Anime } from '../../../../../lib/types';
import { calendarDate, titleOf } from '../../../../../lib/universe';

type Props = { params: Promise<{ slug: string; number: string }> };
type Episode = SeasonDetail['episodes'][number];

// Rendered on first visit, then cached like the title pages (provider data is refreshed every 6 hours).
export const generateStaticParams = async () => [];

// "2" is TMDB's season 2; "al-108632" is that AniList season, used when AniList has the series.
const parseKey = (raw: string): { tmdb: number } | { anilist: number } | null =>
  /^(0|[1-9]\d{0,2})$/.test(raw) ? { tmdb: Number(raw) } : /^al-[1-9]\d{0,8}$/.test(raw) ? { anilist: Number(raw.slice(3)) } : null;
// shortcut: very long seasons (One Piece) list without summaries to keep the page light; split them if fans ask.
const SUMMARY_LIMIT = 100;

interface View {
  name: string;
  facts: string;
  nav: Array<{ href: string; name: string; current: boolean }>;
  overview?: string;
  episodes: Episode[];
  source: React.ReactNode;
  checkedAt: string;
  trailer?: string; // YouTube video ID
  officialSite?: string;
}

async function anime(slug: string): Promise<Anime | null> {
  const seed = await loadAnimeSeed(slug);
  const a = seed?.anime.find((x) => x.slug === slug);
  return a && a.format !== 'MOVIE' ? a : null;
}

/** One TMDB season, as TMDB files it. */
async function tmdbView(a: Anime, n: number, back: string): Promise<View | null> {
  const result = await loadSeason(a.id, n);
  if (!result) return null;
  const { season, checkedAt } = result;
  const seasons = (await loadTitleExtras(a.id))?.seasons ?? [];
  const today = new Date().toISOString().slice(0, 10);
  // The same start date the title page shows; TMDB's season date and first-episode date can differ by a day.
  const started = seasons.find((s) => s.number === n)?.airDate ?? season.episodes[0]?.airDate;
  const tmdbId = tmdbIdentity(a.id)?.id;
  return {
    name: season.name,
    facts: [`${season.episodes.length} ${season.episodes.length === 1 ? 'episode' : 'episodes'}`,
      started && `${started > today ? 'Starts on Japan TV' : 'Japan TV from'} ${calendarDate(started)}`].filter(Boolean).join(' · '),
    nav: seasons.length > 1 ? seasons.map((s) => ({ href: `${back}/season/${s.number}`, name: s.name, current: s.number === n })) : [],
    ...(season.overview && { overview: season.overview }),
    episodes: season.episodes,
    source: <>Episode list from {tmdbId ? <a href={`https://www.themoviedb.org/tv/${tmdbId}/season/${n}`} rel="noopener noreferrer">TMDB</a> : 'TMDB'}</>,
    checkedAt,
  };
}

/** One AniList season, with TMDB's episodes that aired between its start and the next season's. */
async function anilistView(a: Anime, id: number, back: string): Promise<View | null> {
  const al = await loadAniList(a);
  if (!al) throw new Error('AniList unavailable'); // shown as a retry message, never as a missing page
  const index = al.seasons.findIndex((s) => s.anilistId === id);
  const season = al.seasons[index];
  if (!season) return null;
  const tmdbSeasons = ((await loadTitleExtras(a.id))?.seasons ?? []).filter((s) => s.number > 0);
  const loaded = await Promise.all(tmdbSeasons.map((s) => loadSeason(a.id, s.number)));
  const all = loaded.flatMap((r) => r?.season.episodes ?? []).sort((x, y) => (x.airDate ?? '').localeCompare(y.airDate ?? ''));
  // Numbered within this season, in air order: TMDB may count straight through several seasons.
  const episodes = episodesInSeason(al.seasons, index, all).map((e, i) => ({ ...e, number: i + 1 }));
  const checked = loaded.flatMap((r) => (r ? [r.checkedAt] : [])).sort()[0] ?? new Date().toISOString();
  return {
    name: season.name,
    facts: aniSeasonFacts(season),
    nav: al.seasons.length > 1 ? al.seasons.map((s) => ({ href: `${back}/season/al-${s.anilistId}`, name: s.name, current: s.anilistId === id })) : [],
    episodes,
    source: <>Season from <a href={`https://anilist.co/anime/${id}`} rel="noopener noreferrer">AniList</a>; episodes from TMDB, placed in this season by their Japan air date</>,
    checkedAt: checked,
    ...(season.trailer && { trailer: season.trailer }),
    ...(season.officialSite && { officialSite: season.officialSite }),
  };
}

async function load(slug: string, raw: string): Promise<View | null> {
  const key = parseKey(raw);
  const a = key && await anime(slug);
  if (!key || !a) return null;
  const back = `/anime/${slug}`;
  return 'tmdb' in key ? tmdbView(a, key.tmdb, back) : anilistView(a, key.anilist, back);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, number } = await params;
  const [view, a] = await Promise.all([load(slug, number).catch(() => null), anime(slug).catch(() => null)]);
  return { title: view && a ? `${titleOf(a)}: ${view.name} · Nextsaga` : 'Episodes · Nextsaga' };
}

/** One season's episodes: number, title, Japan TV date and TMDB's summary, with the sources and when they were checked. */
export default async function SeasonPage({ params }: Props) {
  const { slug, number } = await params;
  const back = `/anime/${slug}`;
  let view: View | null;
  let a: Anime | null;
  try {
    [view, a] = await Promise.all([load(slug, number), anime(slug)]);
  } catch {
    return <main><h1>Episodes unavailable</h1><p role="alert">The episode list could not be loaded. <Link href={`${back}/season/${number}`}>Try again</Link> or <Link href={back}>go back to the title</Link>.</p></main>;
  }
  if (!view || !a) notFound();
  const today = new Date().toISOString().slice(0, 10);
  const summaries = view.episodes.length <= SUMMARY_LIMIT;

  return (
    <main className="title-page season-page">
      <p className="back-link"><Link href={back}><svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m15 5-7 7 7 7" /></svg>{titleOf(a)}</Link></p>
      <h1>{view.name}</h1>
      {view.facts && <p className="title-facts">{view.facts}</p>}
      {view.nav.length > 0 && (
        <nav aria-label="Seasons">
          <ul className="chips">
            {view.nav.map((s) => <li key={s.href}><Link href={s.href} aria-current={s.current ? 'page' : undefined}>{s.name}</Link></li>)}
          </ul>
        </nav>
      )}
      {view.overview && <p className="title-overview">{view.overview}</p>}
      {(view.trailer || view.officialSite) && (
        <div className="title-actions">
          {view.trailer && (
            <a className="btn" href={`https://www.youtube.com/watch?v=${view.trailer}`} target="_blank" rel="noopener noreferrer">
              Watch trailer <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
              <span className="sr-only"> on YouTube (opens in a new tab)</span>
            </a>
          )}
          {view.officialSite && <a className="btn" href={view.officialSite} rel="noopener noreferrer">Official site</a>}
        </div>
      )}
      <p className="meta">Dates are Japan TV broadcast dates; streaming where you live may be later or not offered.</p>

      {view.episodes.length === 0 ? (
        <p className="empty">No episodes are listed for this season yet.</p>
      ) : (
        <ol className="episodes">
          {view.episodes.map((e) => (
            <li key={e.number}>
              <span className="ep-number" aria-hidden="true">{e.number}</span>
              {e.stillPath
                // eslint-disable-next-line @next/next/no-img-element -- TMDB still, hotlinked unchanged (docs/DATA_SOURCES.md)
                ? <img className="ep-still" src={stillUrl(e.stillPath)} alt="" width={300} height={169} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                : <span className="ep-still ep-still-empty" aria-hidden="true" />}
              <div className="ep-body">
                <h2 className="ep-name"><span className="sr-only">Episode {e.number}: </span>{e.name}</h2>
                <p className="ep-facts">
                  {e.airDate ? <time dateTime={e.airDate}>{e.airDate > today ? 'Airs ' : ''}{calendarDate(e.airDate)}</time> : 'Date not announced'}
                  {e.runtime && ` · ${e.runtime} min`}
                </p>
                {summaries && e.overview && <p className="ep-overview">{e.overview}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="meta title-source">{view.source}{view.episodes.some((e) => e.stillPath) && '; episode images from TMDB'} · Last checked {calendarDate(view.checkedAt.slice(0, 10))}</p>
    </main>
  );
}
