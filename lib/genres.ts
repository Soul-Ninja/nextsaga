import type { Anime } from './types';

/**
 * Fan-facing genres and tags, derived only from what TMDB says about a title: its genres and its keywords. Nothing is
 * inferred from titles or synopses, so a title carries a tag only when TMDB lists a matching genre or keyword.
 * The order here is the display order for a title's own tags.
 *
 * TMDB's TV genres pair categories ("Action & Adventure", "Sci-Fi & Fantasy", "War & Politics"). The first and last
 * map to both halves, which are broad enough to share. "Sci-Fi & Fantasy" is split by keywords and the more specific
 * tags they give (magic, isekai... vs space, mecha...), and maps to both only when there is nothing to go on.
 */
type Rule = { genres?: string[]; keywords?: string[] };

const RULES: Array<[tag: string, rule: Rule]> = [
  ['Action', { genres: ['Action', 'Action & Adventure'], keywords: ['action', 'combat', 'battle'] }],
  ['Adventure', { genres: ['Adventure', 'Action & Adventure'], keywords: ['adventure', 'sea adventure', 'treasure hunt', 'quest'] }],
  ['Comedy', { genres: ['Comedy'], keywords: ['comedy', 'romcom', 'romantic comedy', 'gag humor'] }],
  ['Drama', { genres: ['Drama'], keywords: ['drama'] }],
  ['Romance', { genres: ['Romance'], keywords: ['romance', 'romcom', 'romantic comedy', 'first love', 'love triangle'] }],
  ['Fantasy', { genres: ['Fantasy'], keywords: ['fantasy', 'magic', 'fantasy world', 'sword and sorcery', 'dragon', 'dark fantasy', 'high fantasy', 'wizard', 'witch', 'elf'] }],
  ['Sci-Fi', { genres: ['Science Fiction'], keywords: ['science fiction', 'sci-fi', 'space', 'robot', 'alien', 'android', 'artificial intelligence'] }],
  ['Horror', { genres: ['Horror'], keywords: ['horror', 'zombie', 'gore'] }],
  ['Mystery', { genres: ['Mystery'], keywords: ['mystery', 'detective', 'investigation', 'whodunit'] }],
  ['Thriller', { genres: ['Thriller'], keywords: ['thriller', 'suspense', 'psychological thriller'] }],
  ['Crime', { genres: ['Crime'], keywords: ['crime', 'yakuza', 'gangster', 'mafia'] }],
  ['Supernatural', { keywords: ['supernatural', 'supernatural ability', 'ghost', 'spirit', 'yokai', 'youkai', 'curse', 'exorcism'] }],
  ['Slice of Life', { keywords: ['slice of life', 'everyday life', 'daily life'] }],
  ['Sports', { keywords: ['sports', 'sport', 'baseball', 'basketball', 'soccer', 'football', 'volleyball', 'tennis', 'boxing', 'swimming', 'cycling', 'racing', 'golf', 'figure skating'] }],
  ['Psychological', { keywords: ['psychological', 'psychological thriller', 'mind game'] }],
  ['Historical', { genres: ['History'], keywords: ['historical', 'historical fiction', 'edo period', 'sengoku period', 'feudal japan', 'bakumatsu', 'meiji era', 'taisho era', 'period drama', 'ancient history'] }],
  ['Military', { keywords: ['military', 'soldier', 'army', 'navy', 'air force'] }],
  ['War', { genres: ['War', 'War & Politics'], keywords: ['war'] }],
  ['Politics', { genres: ['War & Politics'], keywords: ['politics', 'political'] }],
  ['Music', { genres: ['Music'], keywords: ['music', 'band', 'musician', 'singer'] }],
  ['Idol', { keywords: ['idol', 'idols', 'idol group'] }],
  ['Gourmet', { keywords: ['food', 'cooking', 'gourmet', 'chef', 'restaurant', 'cuisine'] }],
  ['School', { keywords: ['high school', 'school', 'school life', 'school club', 'student', 'academy'] }],
  ['Workplace', { keywords: ['workplace', 'office', 'office worker'] }],
  ['Isekai', { keywords: ['isekai', 'parallel world', 'another world', 'transported to another world', 'reincarnation', 'reincarnated in another world'] }],
  ['Mecha', { keywords: ['mecha', 'giant robot'] }],
  ['Magical Girl', { keywords: ['magical girl'] }],
  ['Harem', { keywords: ['harem'] }],
  ['Reverse Harem', { keywords: ['reverse harem'] }],
  ['Cyberpunk', { keywords: ['cyberpunk'] }],
  ['Steampunk', { keywords: ['steampunk'] }],
  ['Post-Apocalyptic', { keywords: ['post-apocalyptic future', 'post-apocalyptic', 'apocalypse'] }],
  ['Dystopia', { keywords: ['dystopia', 'dystopian'] }],
  ['Space Opera', { keywords: ['space opera'] }],
  ['Iyashikei', { keywords: ['iyashikei'] }],
  ['Ninja', { keywords: ['ninja'] }],
  ['Samurai', { keywords: ['samurai'] }],
  ['Martial Arts', { keywords: ['martial arts', 'kung fu', 'karate'] }],
  ['Vampire', { keywords: ['vampire', 'vampires'] }],
  ['Demons', { keywords: ['demon', 'demons', 'devil'] }],
  ['Time Travel', { keywords: ['time travel', 'time loop'] }],
  ['Virtual Reality', { keywords: ['virtual reality', 'vrmmo'] }],
  ['Game', { keywords: ['video game', 'game', 'mmorpg', 'based on video game', 'gamer'] }],
  ['Parody', { keywords: ['parody', 'satire', 'spoof'] }],
  ['Espionage', { keywords: ['spy', 'espionage', 'secret agent'] }],
  ['Super Power', { keywords: ['super power', 'superhero', 'superpower'] }],
  ['Boys’ Love', { keywords: ["boys' love (bl)", "boys' love", 'yaoi', 'shounen ai', 'bl'] }],
  ['Girls’ Love', { keywords: ["girls' love (gl)", "girls' love", 'yuri', 'shoujo ai'] }],
  ['Kids', { genres: ['Kids'] }],
  ['Family', { genres: ['Family'] }],
];

export const TAGS = RULES.map(([tag]) => tag);
const TAG_SET = new Set(TAGS);
const SPLIT_FANTASY = ['Fantasy', 'Sci-Fi'];
// More specific tags that settle which half of "Sci-Fi & Fantasy" a title belongs to.
const SCI_FI_HINTS = ['Mecha', 'Cyberpunk', 'Space Opera', 'Time Travel', 'Virtual Reality', 'Post-Apocalyptic', 'Dystopia', 'Steampunk'];
const FANTASY_HINTS = ['Isekai', 'Magical Girl', 'Vampire', 'Demons'];

/** Canonical tags for a title from its TMDB genre names and keyword names (any case). */
export function animeTags(genres: string[], keywords: string[]): string[] {
  const g = new Set(genres.map((x) => x.trim()));
  const k = new Set(keywords.map((x) => x.trim().toLowerCase()));
  const tags = new Set(RULES.filter(([, r]) => r.genres?.some((x) => g.has(x)) || r.keywords?.some((x) => k.has(x))).map(([tag]) => tag));
  if (g.has('Sci-Fi & Fantasy') && !SPLIT_FANTASY.some((t) => tags.has(t))) {
    if (SCI_FI_HINTS.some((t) => tags.has(t))) tags.add('Sci-Fi');
    if (FANTASY_HINTS.some((t) => tags.has(t))) tags.add('Fantasy');
    if (!SPLIT_FANTASY.some((t) => tags.has(t))) for (const t of SPLIT_FANTASY) tags.add(t); // nothing to go on: TMDB's pair stands
  }
  for (const name of g) if (TAG_SET.has(name)) tags.add(name); // already a canonical name (e.g. the fictional sample's "Sci-Fi")
  return TAGS.filter((t) => tags.has(t));
}

/** A title's tags: stored ones when the data provider supplied keywords, otherwise derived from its genres alone. */
export const tagsOf = (anime: Pick<Anime, 'tags' | 'genres'>): string[] => anime.tags ?? animeTags(anime.genres ?? [], []);
