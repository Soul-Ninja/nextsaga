'use client';

import { useSyncExternalStore } from 'react';
import type { WatchOptions, WatchProvider } from '../lib/extras';
import { logoUrl } from '../lib/poster';
import { useRegion } from './useRegion';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => regionNames.of(code) ?? code;
const WITH_THE = new Set(['US', 'GB', 'AE', 'NL', 'PH', 'DO', 'BS', 'CZ', 'CF', 'GM', 'MV', 'SC']);
/** "the United States", "India": a country as it reads after "in". */
export const countryPhrase = (code: string) => (WITH_THE.has(code) ? 'the ' : '') + countryName(code);
// Country names differ between the server's and the browser's language data, so the card renders in the browser only.
const noop = () => () => {};
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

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
 * Where a title can be watched in the visitor's country, from JustWatch's data via TMDB (owner decision 2026-12-12).
 * Only what JustWatch lists for that country is shown; nothing is inferred from a Japan broadcast or from another
 * country's list. The country comes from the device's time zone or language settings and can be changed here.
 */
export function WhereToWatch({ watch }: { watch: Record<string, WatchOptions> }) {
  const { region, setRegion } = useRegion();
  const hydrated = useHydrated();
  if (!hydrated || (region === null && Object.keys(watch).length === 0)) return null;
  const countries = [...new Set([...Object.keys(watch), ...(region ? [region] : [])])]
    .sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const here = region ? watch[region] : undefined;
  const services = here ? [
    ...here.stream.map((p) => [p, 'Stream'] as const),
    ...here.rent.filter((p) => !here.stream.some((s) => s.id === p.id)).map((p) => [p, 'Rent'] as const),
    ...here.buy.filter((p) => !here.stream.some((s) => s.id === p.id) && !here.rent.some((r) => r.id === p.id)).map((p) => [p, 'Buy'] as const),
  ] : [];

  return (
    <section className="facts-group watch" aria-labelledby="watch-heading">
      <h2 id="watch-heading" className="facts-heading">Where to watch</h2>
      {region === null ? (
        <p className="watch-empty">Choose your country to see where it streams.</p>
      ) : services.length > 0 ? (
        <ul className="watch-list">{services.map(([p, kind]) => <Service key={`${kind}-${p.id}`} provider={p} kind={kind} link={here!.link} />)}</ul>
      ) : (
        <p className="watch-empty">No streaming service is listed in {countryPhrase(region)} yet. That can change once it airs.</p>
      )}
      <label className="watch-country">
        <span>Country</span>
        <select value={region ?? ''} onChange={(e) => setRegion(e.target.value)}>
          {region === null && <option value="" disabled>Choose…</option>}
          {countries.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
        </select>
      </label>
      <p className="watch-credit">Streaming data from <a href="https://www.justwatch.com" rel="noopener noreferrer">JustWatch</a></p>
    </section>
  );
}
