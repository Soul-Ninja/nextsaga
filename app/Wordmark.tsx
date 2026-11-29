/**
 * The NEXTWATCH wordmark: original letters drawn for this site (tall marquee proportions, with sliced, detached
 * strokes), not a font or a traced logo. Each glyph sits in an 80-unit-tall box. The A's wedge is the red
 * "on air" light, the only accent.
 */
const GLYPHS: Array<{ x: number; parts: string[]; accent?: string }> = [
  { x: 0, parts: ['0,6 11,0 11,80 0,80', '11,0 21,0 29,52 29,80 19,80 11,28', '29,0 40,0 40,74 29,80'] }, // N
  { x: 46, parts: ['0,5 11,0 11,80 0,80', '14,0 32,0 30,11 14,11', '14,34 28,34 26,45 14,45', '14,69 30,69 32,80 14,80'] }, // E
  { x: 84, parts: ['0,0 11,0 40,80 29,80', '29,0 40,0 11,80 0,80'] }, // X
  { x: 130, parts: ['0,0 36,0 34,11 2,11', '12,16 23,14 23,80 12,80'] }, // T
  { x: 172, parts: ['0,0 11,0 19,80 8,80', '21,22 31,22 19,80 9,80', '21,22 31,22 43,80 33,80', '41,0 52,0 44,80 33,80'] }, // W
  { x: 230, parts: ['14,0 26,0 11,80 0,80', '14,0 26,0 40,80 29,80'], accent: '15,62 25,62 20,51' }, // A
  { x: 276, parts: ['0,0 36,0 34,11 2,11', '12,16 23,14 23,80 12,80'] }, // T
  { x: 318, parts: ['0,6 11,0 11,80 6,80 0,74', '14,0 34,0 32,11 14,11', '14,69 32,69 34,80 14,80'] }, // C
  { x: 358, parts: ['0,5 11,0 11,80 0,80', '14,34 26,34 26,45 14,45', '29,0 40,0 40,80 29,75'] }, // H
];

export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 398 80" aria-hidden="true" focusable="false">
      {GLYPHS.map((g) => (
        <g key={g.x} transform={`translate(${g.x})`}>
          {g.parts.map((p) => <polygon key={p} points={p} />)}
          {g.accent && <polygon className="wordmark-accent" points={g.accent} />}
        </g>
      ))}
    </svg>
  );
}
