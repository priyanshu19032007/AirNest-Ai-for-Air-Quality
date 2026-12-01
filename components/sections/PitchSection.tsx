'use client';

import React from 'react';
import Link from 'next/link';
import { Lightbulb, Rocket, Target, TrendingUp } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

const PILLARS = [
  {
    step: 'Problem',
    icon: Target,
    title: 'Raw AQI Numbers Leave Families Confused',
    body: 'Most air apps only show scary numbers without telling parents when to open windows, if kids can play outside, or what works at ₹0–low budgets.',
  },
  {
    step: 'Solution',
    icon: Lightbulb,
    title: 'Local Weather + Smart AI Daily Plan',
    body: 'AirNest turns live Open-Meteo air data and simple AI guidance into clear daily routines, DIY room fixes, and easy English/Hindi/Hinglish answers in seconds.',
  },
  {
    step: 'Impact',
    icon: TrendingUp,
    title: 'Clear Health & Cost Savings',
    body: 'Every step estimates smoke avoided, cigarette-equivalents spared, CO₂ reduced, and clean-air budget saved—scaling from one bedroom to 500+ colony homes.',
  },
  {
    step: 'Future Scope',
    icon: Rocket,
    title: 'School Alerts, Sensors & Local Action',
    body: 'Next phase connects low-cost home PM sensors, society bulk filter buying, and automated morning school advisories on WhatsApp.',
  },
];

export function PitchSection() {
  return (
    <section id="pitch" className="scroll-reveal px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              Product Vision & Judge Brief
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Why AirNest Matters
            </h2>
          </div>
          <Link
            href="/brief"
            className="text-xs font-semibold text-[var(--aqi-accent)] hover:underline"
          >
            Open Printable Brief &rarr;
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
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{p.body}</p>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
