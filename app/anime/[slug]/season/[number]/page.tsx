import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadAnimeSeed, loadSeason, loadTitleExtras } from '../../../../../lib/data';
import { tmdbIdentity } from '../../../../../lib/tmdb';
import { calendarDate, titleOf } from '../../../../../lib/universe';

type Props = { params: Promise<{ slug: string; number: string }> };

// Rendered on first visit, then cached like the title pages (TMDB data is refreshed every 6 hours).
export const generateStaticParams = async () => [];

const seasonNumber = (raw: string) => (/^(0|[1-9]\d{0,2})$/.test(raw) ? Number(raw) : null);

async function load(slug: string, raw: string) {
  const n = seasonNumber(raw);
  const seed = n === null ? null : await loadAnimeSeed(slug);
  const anime = seed?.anime.find((a) => a.slug === slug);
  return n === null || !anime || anime.format === 'MOVIE' ? null : { anime, n };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, number } = await params;
  const found = await load(slug, number).catch(() => null);
  return { title: found ? `${titleOf(found.anime)}: ${found.n === 0 ? 'Specials' : `Season ${found.n}`} · Nextsaga` : 'Not found · Nextsaga' };
}

/** One season's episodes: number, title, Japan TV date and TMDB's summary, with the source and when it was checked. */
export default async function SeasonPage({ params }: Props) {
  const { slug, number } = await params;
  const found = await load(slug, number).catch(() => undefined);
  if (found === null) notFound();
  const back = `/anime/${slug}`;
  let result;
  try {
    if (!found) throw new Error('title unavailable');
    result = await loadSeason(found.anime.id, found.n);
  } catch {
    return <main><h1>Episodes unavailable</h1><p role="alert">The episode list could not be loaded. <Link href={`${back}/season/${number}`}>Try again</Link> or <Link href={back}>go back to the title</Link>.</p></main>;
  }
  if (!result) notFound();
  const { anime } = found!;
  const { season, checkedAt } = result;
  const title = titleOf(anime);
  const seasons = (await loadTitleExtras(anime.id))?.seasons ?? [];
  const today = new Date().toISOString().slice(0, 10);
  // The same start date the title page shows; TMDB's season date and first-episode date can differ by a day.
  const started = seasons.find((s) => s.number === season.number)?.airDate ?? season.episodes[0]?.airDate;
  const tmdbId = tmdbIdentity(anime.id)?.id;

  return (
    <main className="title-page season-page">
      <p className="back-link"><Link href={back}><svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m15 5-7 7 7 7" /></svg>{title}</Link></p>
      <h1>{season.name}</h1>
      <p className="title-facts">
        {season.episodes.length} {season.episodes.length === 1 ? 'episode' : 'episodes'}
        {started && ` · ${started > today ? 'Starts on Japan TV' : 'Japan TV from'} ${calendarDate(started)}`}
      </p>
      {seasons.length > 1 && (
        <nav aria-label="Seasons">
          <ul className="chips">
            {seasons.map((s) => (
              <li key={s.number}>
                <Link href={`${back}/season/${s.number}`} aria-current={s.number === season.number ? 'page' : undefined}>{s.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {season.overview && <p className="title-overview">{season.overview}</p>}
      <p className="meta">Dates are Japan TV broadcast dates; streaming where you live may be later or not offered.</p>

      {season.episodes.length === 0 ? (
        <p className="empty">TMDB lists no episodes for this season yet.</p>
      ) : (
        <ol className="episodes">
          {season.episodes.map((e) => (
            <li key={e.number}>
              <span className="ep-number" aria-hidden="true">{e.number}</span>
              <div className="ep-body">
                <h2 className="ep-name"><span className="sr-only">Episode {e.number}: </span>{e.name}</h2>
                <p className="ep-facts">
                  {e.airDate ? <time dateTime={e.airDate}>{e.airDate > today ? 'Airs ' : ''}{calendarDate(e.airDate)}</time> : 'Date not announced'}
                  {e.runtime && ` · ${e.runtime} min`}
                </p>
                {e.overview && <p className="ep-overview">{e.overview}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="meta title-source">
        Episode list from {tmdbId ? <a href={`https://www.themoviedb.org/tv/${tmdbId}/season/${season.number}`} rel="noopener noreferrer">TMDB</a> : 'TMDB'}
        {' '}· Last checked {calendarDate(checkedAt.slice(0, 10))}
      </p>
    </main>
  );
}
