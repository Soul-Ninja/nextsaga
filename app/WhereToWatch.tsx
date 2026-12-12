import type { WatchOptions, WatchProvider } from '../lib/extras';
import { logoUrl } from '../lib/poster';

function Service({ provider, kind, link }: { provider: WatchProvider; kind: string; link: string }) {
  return (
    <li>
      <a href={link} className="watch-service" rel="noopener noreferrer">
        {provider.logoPath
          // eslint-disable-next-line @next/next/no-img-element -- TMDB logo, hotlinked unchanged (docs/DATA_SOURCES.md)
          ? <img src={logoUrl(provider.logoPath)} alt="" width={36} height={36} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          : <span className="watch-logo-empty" aria-hidden="true">{provider.name.charAt(0)}</span>}
        <span className="watch-name">{provider.name}</span>
        <span className="watch-kind">{kind}</span>
      </a>
    </li>
  );
}

/**
 * Where a title can be watched in India, from JustWatch's data via TMDB (owner decision 2026-12-12: the site is for fans
 * in India, so no country picker). Shown only when a service is listed; an empty list proves nothing, so it says nothing.
 */
export function WhereToWatch({ watch }: { watch: WatchOptions }) {
  const { stream, rent, buy, link } = watch;
  const seen = new Set<number>();
  const services = ([['Stream', stream], ['Rent', rent], ['Buy', buy]] as const)
    .flatMap(([kind, list]) => list.map((p) => [p, kind] as const)).filter(([p]) => !seen.has(p.id) && seen.add(p.id));
  return (
    <section className="facts-group watch" aria-labelledby="watch-heading">
      <h2 id="watch-heading" className="facts-heading">Where to watch in India</h2>
      <ul className="watch-list">{services.map(([p, kind]) => <Service key={p.id} provider={p} kind={kind} link={link} />)}</ul>
      <p className="watch-credit">Streaming data from <a href="https://www.justwatch.com" rel="noopener noreferrer">JustWatch</a></p>
    </section>
  );
}
