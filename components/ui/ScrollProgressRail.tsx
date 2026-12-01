'use client';

import React, { useEffect, useState } from 'react';
import { clsx } from 'clsx';

const CHAPTERS = [
  { id: 'hero', label: '01 Sky' },
  { id: 'family-risk', label: '02 Family' },
  { id: 'dose-meter', label: '03 Dose' },
  { id: 'home-twin', label: '04 Twin' },
  { id: 'routine', label: '05 Routine' },
  { id: 'indoor-lab', label: '06 Lab' },
  { id: 'smog-replay', label: '07 Replay' },
  { id: 'calendar-shield', label: '08 Calendar' },
  { id: 'simulator', label: '09 Impact' },
  { id: 'assistant-section', label: '10 AI' },
  { id: 'mohalla-mesh', label: '11 Mohalla' },
  { id: 'community', label: '12 Colony' },
];

export function ScrollProgressRail() {
  const [activeId, setActiveId] = useState('hero');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let sectionOffsets: { id: string; top: number }[] = [];
    let maxScroll = 1;
    let rafId = 0;

    const measure = () => {
      const doc = document.documentElement;
      maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      sectionOffsets = CHAPTERS.map((c) => {
        const el = document.getElementById(c.id);
        return { id: c.id, top: el ? el.offsetTop : Number.POSITIVE_INFINITY };
      });
    };

    const update = () => {
      rafId = 0;
      const y = window.scrollY;
      setProgress(Math.min(100, Math.max(0, (y / maxScroll) * 100)));

      const viewportMid = y + window.innerHeight * 0.4;
      for (let i = sectionOffsets.length - 1; i >= 0; i--) {
        if (sectionOffsets[i].top <= viewportMid) {
          setActiveId(sectionOffsets[i].id);
          break;
        }
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(update);
    };

    const onResize = () => {
      measure();
      update();
    };

    measure();
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <aside
      aria-label="Scroll chapter progress"
      className="fixed left-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-1 rounded-3xl px-2.5 py-3 xl:flex liquid-glass"
    >
      <div className="mb-1 flex items-center justify-center">
        <div className="h-10 w-1 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full w-full origin-top rounded-full bg-[var(--aqi-accent)]"
            style={{ transform: `scaleY(${Math.max(0.08, progress / 100)})` }}
          />
        </div>
      </div>

      {CHAPTERS.map((c) => {
        const active = activeId === c.id;
        return (
          <a
            key={c.id}
            href={`#${c.id}`}
            className={clsx(
              'group flex items-center gap-2 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all',
              active
                ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            <span
              className={clsx(
                'h-1.5 w-1.5 rounded-full transition-transform',
                active
                  ? 'scale-125 bg-[var(--aqi-accent)] shadow-[0_0_8px_var(--aqi-accent)]'
                  : 'bg-white/30 group-hover:bg-white/60',
              )}
            />
            <span>{c.label}</span>
          </a>
        );
      })}
    </aside>
  );
}
