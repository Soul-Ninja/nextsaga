import { describe, expect, it, vi } from 'vitest';
import { playable } from './youtube';

describe('playable', () => {
  it('drops videos YouTube refuses, and keeps the rest when YouTube itself is the problem', async () => {
    const status: Record<string, number> = { good: 200, priv: 403, gone: 404, noembed: 401, busy: 429, down: 503 };
    const fetchImpl = vi.fn(async (url: string) => {
      const key = decodeURIComponent(url).split('v=')[1]!;
      if (key === 'offline') throw new Error('network');
      return new Response(null, { status: status[key]! });
    });
    expect(await playable([...Object.keys(status), 'offline'], (k) => k, fetchImpl as unknown as typeof fetch)).toEqual(['good', 'busy', 'down', 'offline']);
  });
});
