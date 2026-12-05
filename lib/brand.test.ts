import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { markSvg } from './brand';

describe('brand mark', () => {
  it('keeps the favicon file in step with the mark the header draws', () => {
    expect(readFileSync(new URL('../app/icon.svg', import.meta.url), 'utf8').trim()).toBe(markSvg());
  });
});
