import { describe, expect, it } from 'vitest';
import { frontPage, isMeant, leadStory, linkNews, mentions, mergeNews, parseAnn, releaseNews, titleGuesses, type NewsItem } from './news';
import type { Anime, ReleaseEvent, Seed } from './types';

const rss = (items: string) => `<?xml version="1.0"?><rss><channel>${items}</channel></rss>`;
const item = (title: string, category = 'Anime', path = 'news/2026-12-12/a-story/.244718', date = 'Sat, 12 Dec 2026 06:34:05 -0500') =>
  `<item><title>${title}</title><link>https://www.animenewsnetwork.com/${path}</link><description>Not kept</description><pubDate>${date}</pubDate><category>${category}</category></item>`;
const anime = (id: string, title: string, extra: Partial<Anime> = {}): Anime => ({ id, slug: id, titles: { en: title }, posterPath: `/${id}.jpg`, ...extra });
const story = (id: string, title: string, extra: Partial<NewsItem> = {}) =>
  ({ id, status: 'REPORTED', category: 'ANIME', title, url: `https://example.com/${id}`, source: 'Example', publishedAt: '2026-12-12T00:00:00Z', ...extra }) as NewsItem;

describe('parseAnn', () => {
  it('keeps headline, link, date and category, and nothing of the article', () => {
    expect(parseAnn(rss(item('Cherry &amp; Magic&#039;s <cite>Finale</cite>', 'Korean')))).toEqual([{
      id: 'ann-244718', status: 'REPORTED', category: 'MANHWA', title: "Cherry & Magic's Finale", source: 'Anime News Network',
      url: 'https://www.animenewsnetwork.com/news/2026-12-12/a-story/.244718', publishedAt: '2026-12-12T11:34:05.000Z',
    }]);
  });
  it('drops other sections, unknown categories, foreign links, bad dates and malformed feeds', () => {
    expect(parseAnn(rss(item('Review', 'Anime', 'review/x/.1') + item('Game', 'Games') + item('No date', 'Anime', 'news/x/.2', 'soon') +
      item('Elsewhere').replace('www.animenewsnetwork.com', 'evil.example') + '<item><title>Broken</title></item>'))).toEqual([]);
    expect(parseAnn('<html>Down for maintenance</html>')).toEqual([]);
  });
});

describe('mentions', () => {
  it('finds a title, or its short form before a colon, as whole words', () => {
    expect(mentions('Blue Lock Anime Gets Season 3', 'BLUE LOCK')).toBe(true);
    expect(mentions("Frieren's Second Season Adds Cast", "Frieren: Beyond Journey's End")).toBe(true);
    expect(mentions("Frieren: Beyond Journey's End Season 2 Adds Cast", "Frieren: Beyond Journey's End")).toBe(true);
    expect(mentions('Blue Locksmith Opens Shop', 'BLUE LOCK')).toBe(false);
  });
  it('ignores short one-word titles that ordinary sentences contain', () => expect(mentions('Award Given to Director', 'Given')).toBe(false));
});

describe('releaseNews', () => {
  const day = (localDate: string) => ({ precision: 'DAY', localDate, timezone: 'Asia/Tokyo' }) as const;
  const seed = (event: Partial<ReleaseEvent>, confidence: 'OFFICIAL' | 'SECONDARY' = 'SECONDARY'): Seed => ({
    fictional: false, anime: [anime('a', 'Example')],
    evidence: [{ id: 'e', sourceName: 'TMDB', url: 'https://x', claim: '', observedAt: '', confidence, rightsStatus: 'APPROVED' }],
    events: [{ id: 'r', animeId: 'a', kind: 'TV_BROADCAST', season: 2, episode: 1, window: day('2027-02-01'), status: 'SCHEDULED', evidenceIds: ['e'], updatedAt: '', ...event }],
  });
  const step = (previous: ReleaseEvent['window']) => [{ changedAt: '2026-12-10T00:00:00Z', previous, evidenceId: 'e' }];
  it('tells a first date, a move and a lost date apart', () => {
    expect(releaseNews(seed({ history: step({ precision: 'TBA' }) }))[0]?.title).toBe('Example Season 2 now has a date: Mon, Feb 1, 2027');
    expect(releaseNews(seed({ history: step(day('2027-01-08')) }))[0]?.title).toBe('Example Season 2 moves from Fri, Jan 8, 2027 to Mon, Feb 1, 2027');
    expect(releaseNews(seed({ window: { precision: 'TBA' }, history: step(day('2027-01-08')) }))[0]?.title).toMatch(/no longer has a release date/);
  });
  it('calls a story confirmed only on an official source, and reports new premieres but not weekly episodes', () => {
    expect(releaseNews(seed({ firstSeen: '2026-12-11T00:00:00Z' }))[0]).toMatchObject({ status: 'REPORTED', publishedAt: '2026-12-11T00:00:00Z' });
    expect(releaseNews(seed({ firstSeen: '2026-12-11T00:00:00Z' }, 'OFFICIAL'))[0]?.status).toBe('CONFIRMED');
    expect(releaseNews(seed({ firstSeen: '2026-12-11T00:00:00Z', episode: 7 }))).toEqual([]);
    expect(releaseNews(seed({}))).toEqual([]);
  });
});

describe('mergeNews and leadStory', () => {
  it('drops a repeated headline, and our own date story when a publication covers it', () => {
    const press = story('p', 'Example Season 2 Debuts in February', { animeIds: ['a'] });
    const own = story('o', 'Example Season 2 now has a date', { url: '/anime/a', animeIds: ['a'] });
    expect(mergeNews([press, story('p2', 'EXAMPLE Season 2 debuts in February!')], [own]).map((n) => n.id)).toEqual(['p']);
    expect(mergeNews([story('p', 'Example Adds Cast', { animeIds: ['a'] })], [own])).toHaveLength(2); // a different story
  });
  it('leads with the most popular recent title that has art, never a rumour', () => {
    const titles = [anime('a', 'Example', { popularity: 5 }), anime('b', 'Big Show', { popularity: 90 })];
    const items = linkNews([story('1', 'Example Adds Cast'), story('2', 'Big Show Gets Film'), story('3', 'Big Show Sequel?', { status: 'RUMOUR', note: 'One post' })], titles);
    expect(leadStory(items, titles)?.id).toBe('2');
    expect(leadStory([story('4', 'No art here')], titles)).toBeUndefined();
  });
});

describe('titleGuesses', () => {
  it('takes the words before the news, without a year, quotes or the author in front', () => {
    expect(titleGuesses('Dead Account Manga Enters Hiatus Due to Parental Leave')).toEqual(['Dead Account']);
    expect(titleGuesses("2027 Doraemon Film Reveals back number's Theme Song")).toEqual(['Doraemon']);
    expect(titleGuesses("The Fable Season 2 Anime's Main Trailer Reveals Song")).toEqual(['The Fable']);
    expect(titleGuesses("'Are You a Landmine, Chihara-san?' Anime Unveils New Video")).toEqual(['Are You a Landmine, Chihara-san?']);
    expect(titleGuesses("Hikaru Nakamura's Black Night Parade Manga Gets TV Anime")).toEqual(["Hikaru Nakamura's Black Night Parade", 'Black Night Parade']);
  });
  it('guesses nothing when the headline is not about one title', () => expect(titleGuesses('Voice Actor Jun Hazumi Dies at 92')).toEqual([]));
});

describe('isMeant', () => {
  const headline = "I Got a Cheat Skill in Another World Season 2's 2nd Video Reveals Songs";
  const guess = 'I Got a Cheat Skill in Another World';
  it('accepts the long form of a distinctive name, but not of a short one or another title', () => {
    expect(isMeant(headline, guess, 'I Got a Cheat Skill in Another World and Became Unrivaled in the Real World, Too')).toBe(true);
    expect(isMeant(headline, guess, 'The Rising of the Shield Hero')).toBe(false);
    expect(isMeant('Bless TV Anime Reveals Song', 'Bless', 'Bless the Harts')).toBe(false);
  });
});

describe('frontPage', () => {
  it('puts illustrated stories first without reaching back to old ones', () => {
    const items = [1, 2, 3, 4, 5].map((i) => story(String(i), `Story ${i}`, i % 2 === 0 || i === 5 ? { posterPath: '/p.jpg' } : {}));
    expect(frontPage(items, 2).map((n) => n.id)).toEqual(['2', '4']); // 5 is illustrated but too old
    expect(items.map((n) => n.id)).toEqual(['1', '2', '3', '4', '5']); // the list itself keeps its order
  });
});
