'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Check, Flag, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';
import { useBudgetStore } from '@/store/useBudget';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

interface SwapItem {
  id: string;
  before: string;
  after: string;
  cost: string;
  effort: 'Low' | 'Medium';
  healthImpact: string;
  communityImpact: string;
  weeklyCo2SavedKg: number;
  weeklyPm25Saved: string;
  why: string;
  tailoredFor?: string;
}

const SWAPS: SwapItem[] = [
  {
    id: 'swap-metro',
    before: 'Solo car or 2-wheeler ride',
    after: 'Metro / AC Bus / Neighbour Carpool',
    cost: 'Saves ₹400–₹900/wk',
    effort: 'Low',
    healthImpact: '−65% traffic fumes breathed',
    communityImpact: 'Removes ~120 km tailpipe smoke/wk',
    weeklyCo2SavedKg: 14.5,
    weeklyPm25Saved: '~6.2 g traffic smoke avoided',
    why: 'Slow road traffic creates thick smoke pockets 3–5× dirtier than normal city air.',
  },
  {
    id: 'swap-cycle',
    before: 'Short <3 km car or bike trips',
    after: 'Walk (clean hours) or E-cycle',
    cost: 'Saves ₹180/wk',
    effort: 'Low',
    healthImpact: 'Keeps lungs active during clean hours',
    communityImpact: 'Zero cold-engine smoke',
    weeklyCo2SavedKg: 5.2,
    weeklyPm25Saved: '~2.1 g engine-start soot',
    why: 'Short vehicle trips make the most soot right when a cold engine starts up.',
  },
  {
    id: 'swap-induction',
    before: 'Wood / chulha / open-flame cooking',
    after: 'Electric Induction + Covered Pans',
    cost: '₹1,800–₹3,200 one-time',
    effort: 'Medium',
    healthImpact: '−55% kitchen smoke & fumes',
    communityImpact: 'Zero kitchen chimney smoke',
    weeklyCo2SavedKg: 9.8,
    weeklyPm25Saved: '~28 µg/m³ indoor peak drop',
    why: 'Induction cooks with heat directly inside the pot and makes zero open-flame smoke indoors.',
  },
  {
    id: 'swap-no-burn',
    before: 'Burning dry leaves & garden waste',
    after: 'Garden Mulch + Colony Compost Pit',
    cost: '₹0',
    effort: 'Low',
    healthImpact: 'Stops toxic black leaf smoke',
    communityImpact: 'Keeps 50+ nearby homes smoke-free',
    weeklyCo2SavedKg: 11.0,
    weeklyPm25Saved: '~45 g burning smoke prevented',
    why: 'Smoldering damp winter leaves blow heavy smoke straight into nearby ground-floor bedrooms.',
  },
  {
    id: 'swap-festival',
    before: 'Smoky firecrackers & flares',
    after: 'Warm LED Diya Lights + Music',
    cost: 'Saves ₹1,000–₹3,000',
    effort: 'Low',
    healthImpact: 'Avoids 500+ µg/m³ toxic dust spikes',
    communityImpact: 'Keeps kids & elderly breathing easy',
    weeklyCo2SavedKg: 8.4,
    weeklyPm25Saved: 'Prevents 400+ µg/m³ night spike',
    why: 'Firecrackers fill winter air with harmful metallic smoke that stays trapped near homes all night.',
  },
  {
    id: 'swap-heating',
    before: 'Coal / wood sigri or open-coil heater',
    after: 'Oil-Filled Heater + Door Curtains',
    cost: '₹4,500–₹7,500',
    effort: 'Medium',
    healthImpact: 'Zero indoor carbon monoxide & soot',
    communityImpact: 'Stops night wood-smoke smell',
    weeklyCo2SavedKg: 18.0,
    weeklyPm25Saved: '−95% indoor heating soot',
    why: 'Burning coal or wood inside closed rooms builds dangerous fumes; oil heaters warm quietly with zero smoke.',
  },
  {
    id: 'swap-local-food',
    before: 'Far-away cold-storage produce',
    after: 'Local & Seasonal Farm Market',
    cost: 'Often ₹150–₹300 cheaper/wk',
    effort: 'Low',
    healthImpact: 'Fresher seasonal greens & fruits',
    communityImpact: 'Fewer heavy diesel delivery trucks',
    weeklyCo2SavedKg: 4.6,
    weeklyPm25Saved: '~1.4 g truck diesel soot',
    why: 'Heavy diesel trucks make huge amounts of black soot; local seasonal food needs much shorter travel.',
  },
];

export function SwapsSection() {
  const t = useTranslations('swaps');
  const profile = useProfileStore((s) => s.profile);
  const addCleanAirPoints = useProfileStore((s) => s.addCleanAirPoints);
  const committedSwapIds = useBudgetStore((s) => s.committedSwapIds);
  const toggleCommittedSwap = useBudgetStore((s) => s.toggleCommittedSwap);
  const [reportNote, setReportNote] = useState(false);

  return (
    <section id="swaps" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              {t('subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setReportNote((v) => !v)}
            className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
          >
            <Flag className="h-4 w-4 text-amber-300" />
            <span>Report Leaf / Waste Burning</span>
          </button>
        </div>

        {reportNote && (
          <GlassCard variant="elevated" className="mb-6 border border-amber-400/30 p-4 text-xs">
            <p className="font-semibold text-amber-200">Civic Reporting Channel (Zero-Burn Action)</p>
            <p className="mt-1 text-[var(--text-secondary)]">
              In India, photograph geo-tagged open waste/leaf burning and submit via the{' '}
              <strong>Sameer App (CPCB)</strong>, <strong>Green Delhi / MCD 311</strong>, or your
              municipal WhatsApp grievance helpline. You can save local authority numbers in Community
              Mode below.
            </p>
          </GlassCard>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SWAPS.map((swap) => {
            const committed = committedSwapIds.includes(swap.id);
            const isPriority =
              (swap.id === 'swap-induction' && profile.cookingFuel === 'biomass') ||
              (swap.id === 'swap-metro' &&
                (profile.commuteMode === 'car' || profile.commuteMode === 'two-wheeler'));

            return (
              <GlassCard
                key={swap.id}
                tilt
                className={clsx(
                  'flex flex-col justify-between p-5',
                  isPriority && 'ring-1 ring-[var(--aqi-accent)]',
                )}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                      {isPriority ? '★ Top Match for You' : `Effort: ${swap.effort}`}
                    </span>
                    <ExplainWhyPopover
                      title="Swap Science"
                      explanation={swap.why}
                      metric={`${swap.weeklyCo2SavedKg} kg CO₂/wk • ${swap.weeklyPm25Saved}`}
                    />
                  </div>

                  {/* Before -> After */}
                  <div className="rounded-2xl bg-black/15 p-3.5 text-xs">
                    <p className="text-[var(--text-muted)] line-through">{swap.before}</p>
                    <div className="mt-1.5 flex items-center gap-2 font-semibold text-[var(--aqi-accent)]">
                      <ArrowRight className="h-4 w-4 shrink-0" />
                      <span className="text-sm text-[var(--text-primary)]">{swap.after}</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-xs">
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Health:</strong>{' '}
                      {swap.healthImpact}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Community:</strong>{' '}
                      {swap.communityImpact}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Cost:</strong> {swap.cost}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="text-[11px] font-semibold text-[var(--aqi-accent)]">
                    −{swap.weeklyCo2SavedKg} kg CO₂/wk
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      toggleCommittedSwap(swap.id);
                      if (!committed) addCleanAirPoints(25);
                    }}
                    className={clsx(
                      'inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition',
                      committed
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                        : 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] hover:brightness-110',
                    )}
                  >
                    {committed ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                    <span>{committed ? 'Committed' : 'Commit Swap'}</span>
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
