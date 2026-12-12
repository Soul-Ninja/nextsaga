import type { NewsItem } from './news';

/**
 * Stories added by hand: rumours, predictions, and anything official the feed misses. The Rumours & Predictions section
 * appears with the first one. Rules: link the source, use your own words, never state a rumour as fact, and say in
 * `note` who is claiming it and how likely it is (the types refuse a rumour without one). Remove it once settled.
 *
 * { id: 'rumour-example-s3', status: 'RUMOUR', category: 'ANIME', title: 'Example may be getting a third season',
 *   url: 'https://...', source: 'Name of the site or account', publishedAt: '2026-12-12T09:00:00Z',
 *   note: 'One unnamed retailer listing; the studio has not commented. Low confidence.' },
 */
export const EDITORIAL: NewsItem[] = [];
