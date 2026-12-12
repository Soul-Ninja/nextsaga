import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withAnnouncedSeasons } from '../../../lib/anilist';
import { loadAnimeSeed, loadAniList, loadDiscovery, loadTitleExtras, loadTrending, loadWikidata } from '../../../lib/data';
import { titleOf } from '../../../lib/universe';
import { AnimeDetail } from './AnimeDetail';
import { SeedProvider } from '../../SeedProvider';

type Props = { params: Promise<{ slug: string }> };

// Made on the first visit, not during the build: a build would render ~200 titles at once against AniList's 30 requests
// a minute, so every page shipped without characters and seasons and its first visitor after each deploy saw that copy.
export const generateStaticParams = async () => [];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const seed = await loadAnimeSeed(slug).catch(() => null);
  const anime = seed?.anime.find((a) => a.slug === slug);
  return { title: anime ? `${titleOf(anime)} · Nextsaga` : 'Not found · Nextsaga' };
}

export default async function AnimePage({ params }: Props) {
  const { slug } = await params;
  const seed = await loadAnimeSeed(slug); // a TMDB outage throws: Next then keeps the last good page instead of saving an error
  const anime = seed?.anime.find((a) => a.slug === slug);
  if (!seed || !anime) notFound();
  // Banner, trailer, staff, cast, tags and similar anime; both loaders return empty rather than fail the page.
  const [extras, trending, characters, wikidata] = await Promise.all([loadTitleExtras(anime.id), loadTrending(), loadAniList(anime), loadWikidata(anime)]);
  const discovery = await loadDiscovery(anime, extras);
  const trendingRank = trending.find((t) => t.id === anime.id)?.rank ?? null;
  return (
    <main className="title-page">
      <SeedProvider seed={characters ? withAnnouncedSeasons(seed, anime.id, characters.seasons) : seed}><AnimeDetail animeId={anime.id} builtAt={new Date().toISOString()} extras={extras} discovery={discovery} characters={characters} officialSite={wikidata.officialSite} trendingRank={trendingRank} /></SeedProvider>
    </main>
  );
}
