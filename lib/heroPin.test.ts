import { describe, expect, it } from 'vitest';
import { parseHeroPin } from './heroPin';

describe('parseHeroPin', () => {
  it('reads a stored title id', () => {
    expect(parseHeroPin(JSON.stringify('tmdb-tv-37854'))).toBe('tmdb-tv-37854');
  });
  it('treats missing, corrupt or unexpected values as nothing pinned', () => {
    for (const raw of [null, '', '{', 'tmdb-tv-1', '42', '["a"]', JSON.stringify('<script>'), JSON.stringify('x'.repeat(101))]) {
      expect(parseHeroPin(raw)).toBeNull();
    }
  });
});
