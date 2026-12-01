'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Check, Flag, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';
import type { UserProfile } from '@/lib/schema';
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
}

const SWAPS: SwapItem[] = [
  {
    id: 'swap-metro',
    before: 'Solo car or 2-wheeler ride',
    after: 'Metro / AC Bus / Neighbour Carpool',
    cost: 'Saves ₹400–₹900/wk',
    effort: 'Low',
    healthImpact: 'Cuts traffic fumes breathed by ~65%',
    communityImpact: 'Removes ~120 km tailpipe smoke/wk',
    weeklyCo2SavedKg: 15,
    weeklyPm25Saved: '~6 g traffic smoke avoided',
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
    weeklyCo2SavedKg: 5,
    weeklyPm25Saved: '~2 g engine-start soot',
    why: 'Short vehicle trips make the most soot right when a cold engine starts up.',
  },
  {
    id: 'swap-induction',
    before: 'Wood / chulha / open-flame cooking',
    after: 'Electric Induction + Covered Pans',
    cost: '₹1,800–₹3,200 one-time',
    effort: 'Medium',
    healthImpact: 'Cuts kitchen smoke by ~55%',
    communityImpact: 'Zero kitchen chimney smoke',
    weeklyCo2SavedKg: 10,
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
    weeklyCo2SavedKg: 11,
    weeklyPm25Saved: '~45 g burning smoke prevented',
    why: 'Smoldering damp winter leaves blow heavy smoke straight into nearby ground-floor bedrooms.',
  },
  {
    id: 'swap-festival',
    before: 'Smoky firecrackers & flares',
    after: 'Warm LED Diya Lights + Music',
    cost: 'Saves ₹1,000–₹3,000',
    effort: 'Low',
    healthImpact: 'Avoids toxic dust spikes',
    communityImpact: 'Keeps kids & elderly breathing easy',
    weeklyCo2SavedKg: 8,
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
    weeklyCo2SavedKg: 18,
    weeklyPm25Saved: 'Removes indoor heating soot',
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
    weeklyCo2SavedKg: 5,
    weeklyPm25Saved: '~1 g truck diesel soot',
    why: 'Heavy diesel trucks make huge amounts of black soot; local seasonal food needs much shorter travel.',
  },
];

function scoreSwapRelevance(swapId: string, profile: UserProfile): number {
  let score = 0;

  if (swapId === 'swap-induction') {
    if (profile.cookingFuel === 'biomass') score += 50;
    if (profile.areaType === 'village') score += 20;
    if (profile.devices.includes('none')) score += 10;
  }

  if (swapId === 'swap-metro') {
    if (profile.commuteMode === 'car' || profile.commuteMode === 'two-wheeler') score += 45;
    if (profile.areaType === 'city') score += 15;
  }

  if (swapId === 'swap-cycle') {
    if (profile.commuteMode === 'bike' || profile.commuteMode === 'walk') score += 30;
    if (profile.areaType === 'town') score += 15;
  }

  if (swapId === 'swap-no-burn') {
    if (profile.areaType === 'village' || profile.areaType === 'town') score += 35;
    if (profile.budget === 'zero' || profile.budget === 'low') score += 25;
  }

  if (swapId === 'swap-festival') {
    if (
      profile.members.includes('kids') ||
      profile.members.includes('asthma') ||
      profile.members.includes('elderly')
    ) {
      score += 28;
    }
    if (profile.budget === 'zero' || profile.budget === 'low') score += 12;
  }

  if (swapId === 'swap-heating') {
    if (profile.budget === 'premium' || profile.budget === 'medium') score += 18;
    if (profile.homeType === 'independent') score += 12;
  }

  if (swapId === 'swap-local-food') {
    if (profile.members.includes('pregnant') || profile.members.includes('kids')) score += 14;
    if (profile.budget === 'zero' || profile.budget === 'low') score += 10;
  }

  return score;
}

export function SwapsSection() {
  const t = useTranslations('swaps');
  const profile = useProfileStore((s) => s.profile);
  const addCleanAirPoints = useProfileStore((s) => s.addCleanAirPoints);
  const committedSwapIds = useBudgetStore((s) => s.committedSwapIds);
  const toggleCommittedSwap = useBudgetStore((s) => s.toggleCommittedSwap);
  const [reportNote, setReportNote] = useState(false);

  // Conditionally select ONLY the top 2 highest-impact swaps for this household profile
  const topTwoSwaps = [...SWAPS]
    .sort((a, b) => scoreSwapRelevance(b.id, profile) - scoreSwapRelevance(a.id, profile))
    .slice(0, 2);

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="swaps" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">
              Showing only the top 2 highest-impact swaps tailored to your profile.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setReportNote((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-base font-semibold text-slate-800 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Flag className="h-4 w-4 text-amber-500" />
            <span>Report Open Burning</span>
          </button>
        </div>

        {reportNote && (
          <GlassCard className={`${cardSurface} mb-6 p-6 sm:p-8`}>
            <p className="text-lg font-semibold text-amber-800 dark:text-amber-300">
              Civic Reporting Channel
            </p>
            <p className="mt-2 text-base leading-relaxed text-slate-800 dark:text-slate-200">
              Photograph geo-tagged open waste or leaf burning and submit via the{' '}
              <strong>Sameer App (CPCB)</strong>, <strong>Green Delhi / MCD 311</strong>, or your
              municipal WhatsApp helpline.
            </p>
          </GlassCard>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
          {topTwoSwaps.map((swap, index) => {
            const committed = committedSwapIds.includes(swap.id);

            return (
              <GlassCard
                key={swap.id}
                className={`${cardSurface} flex flex-col justify-between p-6 sm:p-8`}
              >
                <div>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-semibold text-[var(--aqi-badge-text)]">
                      Top Match #{index + 1} • {swap.effort} Effort
                    </span>
                    <ExplainWhyPopover
                      title="Swap Science"
                      explanation={swap.why}
                      metric={`~${Math.round(swap.weeklyCo2SavedKg)} kg CO₂/wk • ${swap.weeklyPm25Saved}`}
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/80">
                    <p className="text-base text-slate-600 line-through dark:text-slate-400">
                      {swap.before}
                    </p>
                    <div className="mt-2 flex items-center gap-2.5 text-lg font-semibold text-slate-900 dark:text-white">
                      <ArrowRight className="h-5 w-5 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <span>{swap.after}</span>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2 text-base text-slate-800 dark:text-slate-200">
                    <p>
                      <strong className="text-slate-900 dark:text-white">Benefit:</strong>{' '}
                      {swap.healthImpact}
                    </p>
                    <p>
                      <strong className="text-slate-900 dark:text-white">Cost:</strong> {swap.cost}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                  <span className="text-base font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                    ~{Math.round(swap.weeklyCo2SavedKg)} kg CO₂ saved/wk
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={committed}
                    onClick={() => {
                      toggleCommittedSwap(swap.id);
                      if (!committed) addCleanAirPoints(25);
                    }}
                    className={clsx(
                      'inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold transition',
                      committed
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]',
                    )}
                  >
                    {committed ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Sparkles className="h-5 w-5" />
                    )}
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
