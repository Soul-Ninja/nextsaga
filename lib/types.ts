export type Season = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';

// Each precision carries only the fields it can honestly have, so a vague window can never hold a fabricated instant.
export type ReleaseWindow =
  | { precision: 'EXACT'; instantUtc: string; timezone?: string } // timezone: IANA zone the source stated the time in
  | { precision: 'DAY'; localDate: string; timezone?: string }
  | { precision: 'MONTH'; year: number; month: number }
  | { precision: 'SEASON'; year: number; season: Season }
  | { precision: 'YEAR'; year: number }
  | { precision: 'TBA' };

export type DatePrecision = ReleaseWindow['precision'];

export type EventKind =
  | 'TV_BROADCAST' | 'STREAMING_RELEASE' | 'THEATRICAL_RELEASE'
  | 'TRAILER' | 'ANNOUNCEMENT';

export type EventStatus =
  | 'ANNOUNCED' | 'IN_PRODUCTION' | 'SCHEDULED' | 'DELAYED'
  | 'BROADCAST_AIRING' | 'BROADCAST_AIRED'
  | 'STREAMING_CONFIRMED' | 'STREAMING_AVAILABLE'
  | 'RELEASED' | 'UNKNOWN';

export interface Anime {
  id: string;
  slug: string;
  titles: Record<string, string>; // language tag -> title, e.g. { en: '...', ja: '...' }
  format?: 'TV' | 'MOVIE' | 'OVA' | 'ONA' | 'SPECIAL';
  studios?: string[];
  genres?: string[]; // TMDB's own genre names, up to three, for display
  tags?: string[]; // canonical genres and tags from TMDB genres + keywords (lib/genres.ts); absent when unknown
  posterPath?: string; // TMDB image file path, e.g. "/abc.jpg"; see lib/poster.ts
  overview?: string; // short synopsis from the source, at most ~300 characters
  popularity?: number; // TMDB's own popularity score (a relative trend signal, not a count of people)
  anticipation?: number; // how widely fans list its unreleased title on MAL and AniList (lib/anticipation.ts); only orders titles, never shown
  manhwa?: true; // adapted from a Korean comic, per TMDB's "based on manhwa" keyword or AniList's link to the source comic
  country?: string; // ISO code of where it is made, only for a Korean or Chinese title; absent means Japan (lib/home.ts)
  aired?: true; // a series TMDB says has already started, so it is not the new series of the same name
  relations?: Array<{ animeId: string; type: 'SEQUEL' | 'PREQUEL' | 'ADAPTATION' | 'OTHER' }>;
}

export interface ReleaseEvent {
  id: string;
  animeId: string;
  kind: EventKind;
  episode?: number;
  season?: number;
  seasonName?: string; // a season known by name rather than number, e.g. "Golden Land Arc"
  window: ReleaseWindow;
  expectedTime?: boolean; // EXACT time inferred from a weekly broadcast slot, not announced for this episode
  status: EventStatus;
  region?: string; // ISO 3166-1 alpha-2; absent means unknown, never worldwide
  platform?: string;
  language?: string;
  evidenceIds: string[];
  lastVerifiedAt?: string;
  updatedAt: string;
  history?: Array<{ changedAt: string; previous: ReleaseWindow; evidenceId: string }>;
  firstSeen?: string; // when it joined the schedule, for releases that appeared after recording began
}

export interface SourceEvidence {
  id: string;
  sourceName: string;
  url: string;
  claim: string;
  observedAt: string;
  confidence: 'OFFICIAL' | 'SECONDARY' | 'UNVERIFIED';
  rightsStatus: 'APPROVED' | 'PENDING' | 'RESTRICTED';
}

export interface Seed {
  fictional: boolean; // true -> every page using this data must say so prominently
  unavailable?: boolean; // live data could not be loaded; never substitute fictional titles on an outage
  apexEventId?: string; // editorial pick featured at the top of the home page
  anime: Anime[];
  events: ReleaseEvent[];
  evidence: SourceEvidence[];
}
