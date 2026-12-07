import { describe, expect, it } from 'vitest';
import { overLimit, RATE_LIMIT_ID, type FirewallCheck } from './firewallLimit';

const request = new Request('https://nextsaga.example/anime/x');

describe('overLimit', () => {
  it('asks the firewall about this request under the shared ID, with a timeout', async () => {
    const calls: Array<[string, { request: Request; timeout: number }]> = [];
    const check: FirewallCheck = async (id, options) => { calls.push([id, options]); return { rateLimited: true }; };
    expect(await overLimit(request, check)).toBe(true);
    expect(calls[0]![0]).toBe(RATE_LIMIT_ID);
    expect(calls[0]![1].request).toBe(request);
    expect(calls[0]![1].timeout).toBeGreaterThan(0);
  });
  it('lets the request through when under the limit, when the rule is missing, or when the check fails', async () => {
    expect(await overLimit(request, async () => ({ rateLimited: false }))).toBe(false);
    expect(await overLimit(request, async () => ({ rateLimited: false, error: 'not-found' }))).toBe(false);
    expect(await overLimit(request, async () => { throw new Error('TimeoutError'); })).toBe(false);
  });
});
