'use client';

import React from 'react';
import Link from 'next/link';
import { Lightbulb, Rocket, Target, TrendingUp } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

const PILLARS = [
  {
    step: 'Problem',
    icon: Target,
    title: 'Air Numbers Do Not Tell Families What to Do',
    body: 'Families need to know when to open windows, whether children should play outside, and which low-cost steps can help.',
  },
  {
    step: 'Solution',
    icon: Lightbulb,
    title: 'Simple Daily Advice for Your Home',
    body: 'AirNest combines local air and weather readings with practical advice for your home, daily plans, and time outdoors.',
  },
  {
    step: 'Impact',
    icon: TrendingUp,
    title: 'Small Steps That Make a Difference',
    body: 'Track simple ways to reduce smoke at home and save money, from one household to a whole neighbourhood.',
  },
  {
    step: 'Future Scope',
    icon: Rocket,
    title: 'More Help for Schools and Neighbourhoods',
    body: 'Future updates could add home air sensors, group filter orders, and morning air alerts for schools.',
  },
];

export function PitchSection() {
  return (
    <section id="pitch" className="scroll-reveal px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              Product Vision
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Why AirNest Matters
            </h2>
          </div>
          <Link
            href="/brief"
            className="text-xs font-semibold text-[var(--aqi-accent)] hover:underline"
          >
            Open Printable Plan &rarr;
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <GlassCard key={p.step} className="p-5">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--aqi-accent)]">
                    {p.step}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{p.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {p.body}
                </p>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
