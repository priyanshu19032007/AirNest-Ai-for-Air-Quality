'use client';

import React, { useRef } from 'react';
import { DailyAlertCard } from '@/components/daily/DailyAlertCard';
import { DailyChecklistCard } from '@/components/daily/DailyChecklistCard';
import { VoiceBriefCard } from '@/components/daily/VoiceBriefCard';
import { CalendarShieldCard } from '@/components/daily/CalendarShieldCard';
import { CivicLetterCard } from '@/components/daily/CivicLetterCard';
import { CostGuideCard } from '@/components/daily/CostGuideCard';
import { HelplinesCard } from '@/components/daily/HelplinesCard';

export function DailyToolkitSection() {
  const sectionRef = useRef<HTMLElement>(null);

  // Supports TV D-pad / keyboard arrow navigation between interactive controls inside this section
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowUp'
    ) {
      return;
    }
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const root = sectionRef.current;
    if (!root) return;

    const focusables = Array.from(
      root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], select, input'),
    ).filter((el) => el.offsetParent !== null);
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? focusables.indexOf(active) : -1;
    if (idx === -1) return;

    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const nextIdx = forward
      ? Math.min(focusables.length - 1, idx + 1)
      : Math.max(0, idx - 1);
    if (nextIdx !== idx) {
      e.preventDefault();
      focusables[nextIdx].focus();
    }
  };

  return (
    <section
      id="daily-toolkit"
      ref={sectionRef}
      onKeyDown={handleKeyDown}
      aria-labelledby="daily-toolkit-heading"
      className="px-4 py-8 sm:px-6 lg:px-8 3xl:px-12"
    >
      <div className="mx-auto max-w-[1200px] space-y-5 3xl:max-w-[1440px]">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
            On-Device Daily Toolkit
          </p>
          <h2
            id="daily-toolkit-heading"
            className="font-serif text-[clamp(1.5rem,2.6vw,2.4rem)] text-[var(--text-primary)]"
          >
            Morning Alerts, Checklist, Voice &amp; Local Tools
          </h2>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)] sm:text-sm">
            Works offline on your device. Estimates are clearly marked as estimates; prices and
            helplines are entered only by you.
          </p>
        </div>

        {/* Single column on phones, 2 columns on tablets, 3 columns on laptops/desktops/TV */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 3xl:gap-6">
          <DailyAlertCard />
          <DailyChecklistCard />
          <VoiceBriefCard />
          <CalendarShieldCard />
          <CivicLetterCard />
          <CostGuideCard />
          <div className="md:col-span-2 lg:col-span-3">
            <HelplinesCard />
          </div>
        </div>
      </div>
    </section>
  );
}
