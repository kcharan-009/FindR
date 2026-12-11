'use client';

import { useEffect, useRef } from 'react';
import { CitationMarker } from '@/components/evidence/CitationMarker';
import './scene.css';

// Lines on the top sheet that the lens "finds": [row, delay in ms]
const HITS: [number, number][] = [[2, 2900], [6, 3500], [9, 4100]];
const SHEETS = [0, 1, 2, 3, 4];
const SPARKS = Array.from({ length: 9 }, (_, i) => ({ x: -90 + ((i * 53) % 180), y: -100 + ((i * 71) % 200), d: 5200 + i * 430, z: 160 + (i % 3) * 20 }));

/**
 * Documents, then discovery, then a verified answer, built from stacked sheets in CSS 3D.
 * Plays once on load, then only drifts. Pauses off screen and on small, slow or reduced-motion setups.
 */
export function HeroScene() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => el.setAttribute('data-active', String(entry?.isIntersecting ?? true)));
    io.observe(el);

    const fine = window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--rx', `${56 - ny * 7}deg`);
        el.style.setProperty('--rz', `${-32 + nx * 9}deg`);
      });
    };
    if (fine) window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div ref={root} className="scene" data-active="true" role="img" aria-label="Stacked documents are scanned by a lens, which pulls out the relevant lines and forms an answer that cites its source.">
      <div className="scene-stage">
        <div className="scene-float">
          {SHEETS.map((i) => (
            <div key={i} className="sheet" style={{ '--i': i } as React.CSSProperties}>
              <div className="sheet-title" />
              {Array.from({ length: 11 }, (_, row) => {
                const hit = i === 4 ? HITS.find(([r]) => r === row) : undefined;
                return (
                  <div
                    key={row}
                    className={hit ? 'sheet-line hit' : 'sheet-line'}
                    style={{ width: `${row % 4 === 3 ? 62 : 100 - ((row * 7) % 22)}%`, ...(hit ? ({ '--d': `${hit[1]}ms` } as React.CSSProperties) : {}) }}
                  />
                );
              })}
            </div>
          ))}
          <div className="lens-plane" />
          {HITS.map(([row, d]) => {
            const x = -130 + 20 + 24 - 36;
            const y = -170 + 22 + 29 + row * 16 + 2 - 28;
            return (
              <div key={row}>
                <div className="beam" style={{ left: x, top: y, '--z': '152px', '--d': `${d}ms` } as React.CSSProperties} />
                <div className="pin" style={{ left: x, top: y, '--d': `${d + 500}ms`, transform: 'translateZ(152px)' } as React.CSSProperties} />
              </div>
            );
          })}
          {SPARKS.map((s, i) => (
            <span key={i} className="spark" style={{ left: s.x, top: s.y, '--d': `${s.d}ms`, '--z': `${s.z}px` } as React.CSSProperties} />
          ))}
          <div className="answer-card">
            <p className="font-serif text-[15px] leading-snug text-bone">
              Refunds are available within 30 days of purchase
              <CitationMarker n={1} active />
            </p>
            <p className="mt-3 flex items-center gap-2 border-t border-line pt-2.5 font-sans text-[11px] text-silver">
              <span className="size-1.5 rounded-full bg-mint" /> Quote found on page 4
            </p>
          </div>
        </div>
      </div>
      <ol className="pointer-events-none absolute inset-x-0 bottom-0 grid grid-cols-3 gap-3 px-2 text-[13px] font-medium sm:px-6">
        {[['Documents', 300], ['Discovery', 2600], ['Verified answers', 5400]].map(([label, d]) => (
          <li key={label} className="rail-step" style={{ '--d': `${d}ms` } as React.CSSProperties}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}
