import { MARK } from '../lib/brand';

/**
 * The NEXTSAGA wordmark: original letters drawn for this site (tall marquee proportions, with sliced, detached
 * strokes), not a font or a traced logo. Each glyph sits in an 80-unit-tall box. The letters stay white: the one red
 * belongs to the mark beside them.
 */
const GLYPHS: Array<{ x: number; parts: string[] }> = [
  { x: 0, parts: ['0,6 11,0 11,80 0,80', '11,0 21,0 29,52 29,80 19,80 11,28', '29,0 40,0 40,74 29,80'] }, // N
  { x: 46, parts: ['0,5 11,0 11,80 0,80', '14,0 32,0 30,11 14,11', '14,34 28,34 26,45 14,45', '14,69 30,69 32,80 14,80'] }, // E
  { x: 84, parts: ['0,0 11,0 40,80 29,80', '29,0 40,0 11,80 0,80'] }, // X
  { x: 130, parts: ['0,0 36,0 34,11 2,11', '12,16 23,14 23,80 12,80'] }, // T
  { x: 172, parts: ['14,0 40,0 38,11 14,11', '0,6 11,0 11,45 0,45', '14,34 40,34 40,45 14,45', '29,48 40,48 40,74 34,80 29,80', '2,69 26,69 26,80 0,80'] }, // S
  { x: 218, parts: ['14,0 26,0 11,80 0,80', '14,0 26,0 40,80 29,80'] }, // A
  { x: 264, parts: ['0,6 11,0 11,80 6,80 0,74', '14,0 38,0 36,11 14,11', '14,69 26,69 26,80 14,80', '18,42 26,42 26,53 18,53', '29,42 40,42 40,74 34,80 29,80'] }, // G
  { x: 310, parts: ['14,0 26,0 11,80 0,80', '14,0 26,0 40,80 29,80'] }, // A
];

export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 350 80" aria-hidden="true" focusable="false">
      {GLYPHS.map((g) => (
        <g key={g.x} transform={`translate(${g.x})`}>
          {g.parts.map((p) => <polygon key={p} points={p} />)}
        </g>
      ))}
    </svg>
  );
}

/** The mark: two panels opening on a band of light (see lib/brand.ts). */
export function Mark({ className = 'mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox={MARK.viewBox} aria-hidden="true" focusable="false">
      {MARK.panels.map((p) => <polygon key={p} points={p} />)}
      <polygon className="mark-light" points={MARK.light} />
    </svg>
  );
}
