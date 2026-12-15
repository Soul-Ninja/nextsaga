'use client';

import Link from 'next/link';
import { aniSeasonFacts, combinedRating, officialSite, type AniListTitle } from '../../../lib/anilist';
import type { Discovery } from '../../../lib/data';
import type { TitleExtras, Trailer } from '../../../lib/extras';
import { titleFaq } from '../../../lib/faq';
import { tagsOf } from '../../../lib/genres';
import { backdropUrl, profileUrl } from '../../../lib/poster';
import type { Anime } from '../../../lib/types';
import { homeOf } from '../../../lib/home';
import { dateMoved, seasonFacts, span, STATUS_LABEL, titleOf, upcomingFor, whenLabel, whereLabel, windowLabel } from '../../../lib/universe';
import { CalendarLink } from '../../CalendarLink';
import { FollowButton } from '../../FollowButton';
import { ShelfPicker } from '../../ShelfPicker';
import { HeroPinButton } from '../../HeroPinButton';
import { Poster } from '../../Poster';
import { useSeed } from '../../SeedProvider';
import { Sources } from '../../Sources';
import { SimilarAnime } from '../../SimilarAnime';
import { TrailerLink, TrailerPlayer } from '../../TrailerPlayer';
import { useViewer } from '../../useViewer';
import { WhereToWatch } from '../../WhereToWatch';

const RELATION: Record<NonNullable<Anime['relations']>[number]['type'], [to: string, from: string]> = {
  SEQUEL: ['Sequel to', 'Has a sequel:'],
  PREQUEL: ['Prequel to', 'Has a prequel:'],
  ADAPTATION: ['Adaptation of', 'Adapted as'],
  OTHER: ['Related to', 'Related to'],
};
const shortDate = (instant: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(instant));

/** "Opens in a new tab" icon, for links that leave Nextsaga. */
const External = () => (
  <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);

/**
 * A title page: banner, poster and the essentials up top; releases, voice cast and similar anime in the main column;
 * staff, studio, genres and tags beside it. Every section beyond the release facts is optional (`extras` is null with
 * fictional data or when TMDB is unavailable) and simply does not render without data.
 */
export function AnimeDetail({ animeId, builtAt, extras, discovery, characters, officialSite: wikiSite, trendingRank }: {
  animeId: string; builtAt: string; extras: TitleExtras | null; discovery: Discovery; characters: AniListTitle | null; officialSite?: string; trendingRank: number | null;
}) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const animeById = new Map(seed.anime.map((a) => [a.id, a]));
  const anime = animeById.get(animeId);
  if (!anime) return null;
  const title = titleOf(anime);
  const facts = [anime.format === 'MOVIE' ? 'Movie' : anime.format === 'TV' ? 'TV series' : anime.format, ...(anime.studios ?? []).slice(0, 2)].filter(Boolean).join(' · ');
  const staff = extras?.crew ?? [];
  // TMDB's trailers first, then each AniList season's, once each.
  const trailers = [...(extras?.trailers ?? []), ...(characters?.seasons ?? []).flatMap((s): Trailer[] => (s.trailer ? [{ youtubeKey: s.trailer, name: `${s.name} trailer` }] : []))]
    .filter((t, i, all) => all.findIndex((o) => o.youtubeKey === t.youtubeKey) === i);
  const site = (characters && officialSite(characters.seasons)) || wikiSite; // AniList's newest season first, else Wikidata's
  // One score from TMDB's and AniList's ratings, weighted by how many each has (method on the About page).
  const rating = combinedRating(extras?.rating, characters?.rating);
  const tags = tagsOf(anime);
  const otherKeywords = (extras?.keywords ?? []).filter((k) => !tags.some((t) => t.toLowerCase() === k)); // no repeats of a genre chip

  // Both directions, so a prequel's page also points at its sequel.
  const relations = [
    ...(anime.relations ?? []).map((r) => [RELATION[r.type][0], animeById.get(r.animeId)] as const),
    ...seed.anime.flatMap((other) =>
      (other.relations ?? []).filter((r) => r.animeId === anime.id).map((r) => [RELATION[r.type][1], other] as const)),
  ].filter((r): r is readonly [string, Anime] => r[1] !== undefined);

  // Answers come only from what this page already shows (lib/faq.ts), in the viewer's own time zone.
  const faq = titleFaq({ anime, title, zone: view.zone, next: upcomingFor(seed, [anime.id], view.now)[0]?.next });

  const startOf = (w: Parameters<typeof span>[0]) => span(w)?.[0] ?? '\uffff';
  const events = seed.events
    .filter((e) => e.animeId === anime.id)
    .sort((a, b) => startOf(a.window).localeCompare(startOf(b.window)));

  return (
    <article aria-labelledby="anime-heading" className={extras?.backdropPath ? 'title has-banner' : 'title'}>
      {extras?.backdropPath && (
        <div className="title-banner" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- TMDB art is hotlinked unchanged, never optimised (docs/DATA_SOURCES.md) */}
          <img src={backdropUrl(extras.backdropPath, 'w1280')} srcSet={`${backdropUrl(extras.backdropPath, 'w780')} 780w, ${backdropUrl(extras.backdropPath, 'w1280')} 1280w`}
            sizes="(max-width: 76rem) 100vw, 76rem" alt="" width={1280} height={720} fetchPriority="high" decoding="async" referrerPolicy="no-referrer" />
        </div>
      )}
      <div className="detail-head">
        <Poster anime={anime} size="w342" title={title} eager />
        <div>
          <h1 id="anime-heading">{title}</h1>
          {facts && <p className="title-facts">{facts}</p>}
          {trendingRank !== null && (
            <p className="title-trend"><Link href="/#trending">#{trendingRank} in trending anime this week</Link></p>
          )}
          {anime.overview && <p className="title-overview">{anime.overview}</p>}
          <div className="title-actions">
            <FollowButton animeId={anime.id} title={title} primary />
            <ShelfPicker anime={anime} title={title} />
            {upcomingFor(seed, [anime.id], view.now)[0]?.next && <HeroPinButton animeId={anime.id} title={title} />}
          </div>
        </div>
      </div>

      <div className="title-body">
        <div className="title-main">
          <section aria-labelledby="releases-heading" className="day">
            <h2 id="releases-heading">Releases</h2>
            {!view.local && <p className="meta">Exact times are in Japan time until the page finishes loading.</p>}
            {events.length === 0 ? (
              <p className="empty">{anime.format === 'TV' ? 'No upcoming TV episode is listed in this record. Movies and other releases may have separate pages.' : 'No upcoming release date is listed in this record. This does not mean no announcement exists.'}</p>
            ) : (
              <ul className="cards">
                {events.map((e) => (
                  <li key={e.id} className="card">
                    <h3>
                      {whenLabel(e, view.zone)}
                      {e.season !== undefined ? ` · Season ${e.season}` : e.seasonName && ` · ${e.seasonName}`}
                      {e.episode !== undefined && ` · Episode ${e.episode}`}
                    </h3>
                    <p>{whereLabel(e)} · {STATUS_LABEL[e.status]}</p>
                    <Sources event={e} zone={view.zone} />
                    <CalendarLink anime={anime} event={e} />
                    {e.history && e.history.length > 0 && (
                      <div>
                        <p className="badge-line"><span className="badge">{dateMoved(e) ? 'Date changed' : 'Date announced'}</span></p>
                        <ul className="history">
                          {e.history.map((h) => (
                            <li key={h.changedAt}>
                              Previously {windowLabel(h.previous, view.zone)}, changed {shortDate(h.changedAt, view.zone)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <TrailerPlayer trailers={trailers} title={title} backdropPath={extras?.backdropPath} />

          {/* AniList's seasons when it has this series (each season and part separately); otherwise TMDB's, which may
              file several seasons as one. */}
          {characters && characters.seasons.length > 0 ? (
            <section aria-labelledby="seasons-heading" className="title-section">
              <h2 id="seasons-heading">Seasons</h2>
              <ul className="seasons">
                {characters.seasons.map((s) => (
                  <li key={s.anilistId}>
                    <Link prefetch={false} href={`/anime/${anime.slug}/season/al-${s.anilistId}`}>{s.name}</Link>
                    <span className="season-facts">{aniSeasonFacts(s, homeOf(anime))}</span>
                    {s.trailer && (
                      <TrailerLink className="season-trailer" youtubeKey={s.trailer}>
                        Trailer<span className="sr-only"> for {s.name}</span>
                      </TrailerLink>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : extras && extras.seasons.length > 0 && (
            <section aria-labelledby="seasons-heading" className="title-section">
              <h2 id="seasons-heading">Seasons</h2>
              <ul className="seasons">
                {extras.seasons.map((s) => (
                  <li key={s.number}>
                    <Link prefetch={false} href={`/anime/${anime.slug}/season/${s.number}`}>{s.name}</Link>
                    <span className="season-facts">{seasonFacts(s, view.now, homeOf(anime))}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {characters && characters.characters.length > 0 && (
            <section aria-labelledby="characters-heading" className="title-section">
              <h2 id="characters-heading">Characters</h2>
              <ul className="cast">
                {characters.characters.map((c, i) => (
                  <li key={`${c.name}-${i}`} className="cast-member">
                    {c.image
                      // eslint-disable-next-line @next/next/no-img-element -- AniList picture, hotlinked unchanged (docs/DATA_SOURCES.md)
                      ? <img className="cast-photo" src={c.image} alt="" width={100} height={150} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                      : <span className="cast-photo cast-photo-empty" aria-hidden="true">{c.name.charAt(0)}</span>}
                    <span className="cast-text">
                      <span className="cast-character">{c.name}</span>
                      {c.role === 'MAIN' ? <span className="role-main">Main</span> : <span className="cast-actor">Supporting</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {extras && extras.cast.length > 0 && (
            <section aria-labelledby="cast-heading" className="title-section">
              <h2 id="cast-heading">Voice cast</h2>
              <ul className="cast">
                {extras.cast.map((c) => (
                  <li key={`${c.name}-${c.character}`} className="cast-member">
                    {c.profilePath
                      // eslint-disable-next-line @next/next/no-img-element -- TMDB photo, hotlinked unchanged
                      ? <img className="cast-photo" src={profileUrl(c.profilePath)} alt="" width={185} height={278} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                      : <span className="cast-photo cast-photo-empty" aria-hidden="true">{c.name.charAt(0)}</span>}
                    <span className="cast-text"><span className="cast-character">{c.character}</span><span className="cast-actor">{c.name}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="faq-heading" className="title-section faq">
            <h2 id="faq-heading">Release questions</h2>
            <div className="faq-list">
              {faq.map((item) => (
                <details key={item.q} className="faq-item">
                  <summary><h3>{item.q}</h3><span className="faq-sign" aria-hidden="true" /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          {discovery.trivia.length > 0 && (
            <section aria-labelledby="trivia-heading" className="title-section faq trivia">
              <h2 id="trivia-heading">How well do you know {title}?</h2>
              <div className="faq-list">
                {discovery.trivia.map((item) => (
                  <details key={item.q} className="faq-item">
                    <summary>
                      <h3>{item.q}<span className="trivia-level">{item.level}{item.spoiler && ' · Spoiler'}</span></h3>
                      <span className="faq-sign" aria-hidden="true" />
                    </summary>
                    <p>{item.a}{item.source && <> <a href={item.source} rel="noopener noreferrer">Source</a></>}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="title-aside" aria-label="About this title">
          {extras?.watch && <WhereToWatch watch={extras.watch} />}
          {(staff.length > 0 || (anime.studios?.length ?? 0) > 0 || rating) && (
            <dl className="facts">
              {rating && (
                <div>
                  <dt>Rating</dt>
                  <dd><span className="rating">{rating.average.toFixed(1)}</span> / 10 <span className="rating-count">from <Link href="/about#ratings">{new Intl.NumberFormat('en-US').format(rating.count)} ratings</Link></span></dd>
                </div>
              )}
              {staff.map((s) => (
                <div key={s.role}><dt>{s.role}</dt><dd>{s.names.join(', ')}</dd></div>
              ))}
              {anime.studios && anime.studios.length > 0 && <div><dt>{anime.studios.length > 1 ? 'Studios' : 'Studio'}</dt><dd>{anime.studios.join(', ')}</dd></div>}
            </dl>
          )}
          {tags.length > 0 && (
            <div className="facts-group">
              <h2 className="facts-heading">Genres</h2>
              <ul className="chips">
                {tags.map((g) => <li key={g}><Link href={`/horizon?${new URLSearchParams({ genre: g })}`}>{g}</Link></li>)}
              </ul>
            </div>
          )}
          {otherKeywords.length > 0 && (
            <div className="facts-group">
              <h2 className="facts-heading">Tags</h2>
              <ul className="tags">{otherKeywords.map((k) => <li key={k}>{k}</li>)}</ul>
            </div>
          )}
          {relations.length > 0 && (
            <div className="facts-group">
              <h2 className="facts-heading">Related</h2>
              <ul className="relations">
                {relations.map(([label, other]) => (
                  <li key={`${label}-${other.id}`}>{label} <Link prefetch={false} href={`/anime/${other.slug}`}>{titleOf(other)}</Link></li>
                ))}
              </ul>
            </div>
          )}
          {!seed.fictional && (
            <div className="aside-actions">
              {site && (
                <a className="aside-action" href={site} rel="noopener noreferrer">
                  <External />
                  <span>Official site</span>
                  <span className="aside-action-trail" aria-hidden="true">↗</span>
                </a>
              )}
              <Link className="aside-action" href={`/search?${new URLSearchParams({ q: title, view: 'upcoming' })}`}>
                <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                  <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" />
                </svg>
                <span>Find titles with this name</span>
                <span className="aside-action-trail" aria-hidden="true">→</span>
              </Link>
            </div>
          )}
        </aside>
      </div>
      <SimilarAnime title={title} items={discovery.similar} />
    </article>
  );
}
