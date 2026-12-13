import { afterEach, describe, expect, it, vi } from 'vitest';
import { getJson, shared } from './http';

afterEach(() => vi.useRealTimers());

describe('getJson', () => {
  it('uses cache: no-store so callers inside unstable_cache or search do not double-write to the Next Data Cache', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await getJson('test', 'https://example.com/data.json', {}, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const init = fetchImpl.mock.calls[0]?.[1] as (RequestInit & { next?: unknown }) | undefined;
    expect(init?.cache).toBe('no-store');
    expect(init?.next).toBeUndefined();
  });
});

describe('shared', () => {
  it('sends one request for everyone asking at once, and reuses it until it is stale', async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async () => 'data');
    const get = shared(fn, 10_000);
    expect(await Promise.all([get(), get(), get()])).toEqual(['data', 'data', 'data']);
    expect(fn).toHaveBeenCalledTimes(1); // a build rendering many pages at once asks the provider once
    vi.advanceTimersByTime(9_999);
    await get();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2);
    await get();
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('remembers a failure only briefly, so a struggling provider is not asked by every page', async () => {
    vi.useFakeTimers();
    const fn = vi.fn().mockRejectedValueOnce(new Error('HTTP 429')).mockResolvedValue('ok');
    const get = shared(fn, 60_000, 5_000);
    await expect(get()).rejects.toThrow('HTTP 429');
    await expect(get()).rejects.toThrow('HTTP 429');
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5_001);
    expect(await get()).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
