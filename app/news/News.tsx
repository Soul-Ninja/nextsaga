'use client';

import Link from 'next/link';
import { frontPage, isSpeculation, leadStory, STATUS, type NewsItem } from '../../lib/news';
import { NewsCard, NewsGrid } from '../NewsCard';
import { useSeed } from '../SeedProvider';
import { useMine } from '../useMine';
import { useViewer } from '../useViewer';

const SECTIONS: Array<{ key: string; label: string; has: (n: NewsItem) => boolean }> = [
  { key: 'anime', label: 'Anime', has: (n) => n.category === 'ANIME' && !isSpeculation(n) },
  { key: 'manga', label: 'Manga', has: (n) => n.category === 'MANGA' && !isSpeculation(n) },
  { key: 'manhwa', label: 'Manhwa', has: (n) => n.category === 'MANHWA' && !isSpeculation(n) },
  { key: 'industry', label: 'Industry & Creators', has: (n) => n.category === 'INDUSTRY' && !isSpeculation(n) },
  { key: 'rumours', label: 'Rumours & Predictions', has: isSpeculation },
];
const PREVIEW = 6;
const MEANING: Record<NewsItem['status'], string> = {
  CONFIRMED: 'officially announced, with the official source linked.',
  REPORTED: 'reported by a publication or a release database.',
  RUMOUR: 'unconfirmed. The story says who claims it and how likely it is.',
  PREDICTION: 'someone’s reading of the evidence, not news.',
};

/**
 * News by subject: a lead story, the stories about titles the visitor follows, then a short block per category that
 * opens in full. A story shows once on the front page. Categories with nothing in them are left out.
 */
export function News({ news, category, builtAt }: { news: NewsItem[]; category?: string; builtAt: string }) {
  const seed = useSeed();
  const view = useViewer(builtAt);
  const mine = useMine(view.now);
  const sections = SECTIONS.filter((s) => news.some(s.has));
  const chosen = sections.find((s) => s.key === category);
  const about = mine.ready ? mine.news(news) : [];
  const aboutIds = new Set(about.map((n) => n.id));
  // The visitor's own stories come first inside a category too; a stable sort keeps each half newest first.
  const mineFirst = (list: NewsItem[]) => [...list].sort((a, b) => Number(aboutIds.has(b.id)) - Number(aboutIds.has(a.id)));

  const lead = chosen ? undefined : leadStory(news, seed.anime);
  const yours = about.filter((n) => n !== lead).slice(0, PREVIEW);
  const shown = new Set([lead?.id, ...yours.map((n) => n.id)]);

  return (
    <section className="news" aria-labelledby="news-heading">
      <h1 id="news-heading">News</h1>
      <p className="zone">Anime, manga and manhwa, with the source on every story.</p>
      {news.length === 0 ? (
        <p className="empty">No stories could be loaded right now. Try again in a few minutes, or see <Link href="/radar">what airs this week</Link>.</p>
      ) : (
        <nav aria-label="News categories">
          <ul className="chips news-nav">
            <li><Link href="/news" aria-current={!chosen ? 'true' : undefined}>Latest</Link></li>
            {sections.map((s) => <li key={s.key}><Link href={`/news?category=${s.key}`} aria-current={s === chosen ? 'true' : undefined}>{s.label}</Link></li>)}
          </ul>
        </nav>
      )}

      {chosen ? (
        <section aria-labelledby="chosen-heading">
          <h2 id="chosen-heading" className="news-heading">{chosen.label}</h2>
          <NewsGrid items={mineFirst(news.filter(chosen.has))} zone={view.zone} mine={aboutIds} />
        </section>
      ) : (
        <>
          {lead && <NewsCard item={lead} zone={view.zone} lead mine={aboutIds.has(lead.id)} />}
          {yours.length > 0 && (
            <section className="for-you" aria-labelledby="your-news-heading">
              <h2 id="your-news-heading">About titles you follow</h2>
              <NewsGrid items={yours} zone={view.zone} />
            </section>
          )}
          {sections.map((s) => {
            const items = news.filter((n) => s.has(n) && !shown.has(n.id));
            if (items.length === 0) return null;
            return (
              <section key={s.key} className="rail-section" aria-labelledby={`news-${s.key}`}>
                <div className="section-head">
                  <h2 id={`news-${s.key}`}>{s.label}</h2>
                  {items.length > PREVIEW && <Link className="section-more" href={`/news?category=${s.key}`}>All {news.filter(s.has).length}</Link>}
                </div>
                <NewsGrid items={frontPage(items, PREVIEW)} zone={view.zone} mine={aboutIds} />
              </section>
            );
          })}
        </>
      )}

      {news.length > 0 && (
        <dl className="news-key">
          {[...new Set(news.map((n) => n.status))].map((s) => <div key={s}><dt className={`news-status news-${s.toLowerCase()}`}>{STATUS[s]}</dt><dd>{MEANING[s]}</dd></div>)}
        </dl>
      )}
    </section>
  );
}
