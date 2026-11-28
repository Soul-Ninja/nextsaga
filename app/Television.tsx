'use client';

import { useEffect, useId, useRef } from 'react';

export type TvPhase = 'static' | 'retuning';

/**
 * A CRT that has lost its signal. Purely decorative (aria-hidden): every action lives in real buttons and links
 * next to it. "retuning" plays the power-cycle: collapse to a line, then a dot, bolts snap on, picture blooms back.
 */
export function Television({ label, phase = 'static' }: { label: string; phase?: TvPhase }) {
  const ref = useRef<HTMLDivElement>(null);
  const noiseId = `tv-noise-${useId().replace(/:/g, '')}`;

  // Looping static is not worth CPU in a background tab.
  useEffect(() => {
    const sync = () => ref.current?.toggleAttribute('data-hidden', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  return (
    <div ref={ref} className="tv" data-phase={phase} aria-hidden="true">
      <svg className="tv-bolt tv-bolt-left" viewBox="0 0 24 40"><path d="M14 0 2 22h9l-4 18 15-25h-9z" /></svg>
      <svg className="tv-bolt tv-bolt-right" viewBox="0 0 24 40"><path d="M14 0 2 22h9l-4 18 15-25h-9z" /></svg>
      <div className="tv-body">
        <div className="tv-screen">
          <div className="tv-picture">
            {/* One filtered rect sized to the layer: no tiling, so no seams. Rendered once, then only translated. */}
            <svg className="tv-noise" preserveAspectRatio="none">
              <filter id={noiseId} x="0" y="0" width="100%" height="100%">
                <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves={2} stitchTiles="stitch" />
                <feColorMatrix values="0 0 0 0 0.85  0 0 0 0 0.9  0 0 0 0 0.92  0 0 0 1.6 -0.35" />
              </filter>
              <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
            </svg>
            <div className="tv-roll" />
            <p className="tv-label">{label}</p>
          </div>
        </div>
        <div className="tv-panel">
          <span className="tv-knob" />
          <span className="tv-knob tv-knob-small" />
          <span className="tv-grille" />
        </div>
      </div>
      <span className="tv-foot tv-foot-left" />
      <span className="tv-foot tv-foot-right" />
    </div>
  );
}
