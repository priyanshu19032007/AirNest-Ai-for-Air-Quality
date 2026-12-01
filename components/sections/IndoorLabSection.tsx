'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Fan,
  Hammer,
  Info,
  Leaf,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import {
  estimateIndoorPm25,
  INDOOR_INTERVENTIONS,
  type IndoorInterventionId,
} from '@/lib/impactCalc';
import { useAirStore } from '@/store/useAir';
import { useBudgetStore } from '@/store/useBudget';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

const HOTSPOTS: Array<{
  id: IndoorInterventionId;
  x: number;
  y: number;
  short: string;
}> = [
  { id: 'window-timing', x: 20, y: 34, short: 'Windows' },
  { id: 'ac-recirculate', x: 54, y: 20, short: 'AC Mode' },
  { id: 'kitchen-chimney', x: 83, y: 40, short: 'Kitchen' },
  { id: 'seal-doors', x: 11, y: 74, short: 'Door Gap' },
  { id: 'hepa-purifier', x: 40, y: 66, short: 'HEPA' },
  { id: 'corsi-rosenthal', x: 58, y: 66, short: 'CR-Box' },
  { id: 'wet-mop', x: 30, y: 84, short: 'Wet Mop' },
  { id: 'no-incense', x: 70, y: 74, short: 'No Coils' },
  { id: 'humidity-control', x: 87, y: 76, short: 'Humidity' },
];

const CR_BOX_STEPS = [
  {
    step: '1. Gather 4 MERV-13 Filters + 20" Box Fan',
    detail:
      'Pick four MERV-13 pleated HVAC filters (~₹450 each) and a standard 3-speed box fan (~₹1,100).',
  },
  {
    step: '2. Form a 4-Sided Filter Cube',
    detail:
      'Point airflow arrows INWARD toward the cube center and seal every vertical seam tightly with duct tape.',
  },
  {
    step: '3. Tape Cardboard Base + Top Fan Shroud',
    detail:
      'Seal the bottom with cardboard and mount the fan on top blowing UPWARD with zero edge leaks.',
  },
  {
    step: '4. Run Near Sleeping Zone',
    detail:
      'Delivers ~400–600 m³/h CADR at ~₹2,500–₹3,000 total. Replace filters every 4–6 months.',
  },
];

export function IndoorLabSection() {
  const t = useTranslations('lab');
  const snapshot = useAirStore((s) => s.snapshot);
  const activeIndoorIds = useBudgetStore((s) => s.activeIndoorIds);
  const toggleIndoorIntervention = useBudgetStore((s) => s.toggleIndoorIntervention);
  const addCleanAirPoints = useProfileStore((s) => s.addCleanAirPoints);

  const [selectedId, setSelectedId] = useState<IndoorInterventionId>('corsi-rosenthal');
  const [testOutdoorPm, setTestOutdoorPm] = useState<number | null>(null);
  const [crModalOpen, setCrModalOpen] = useState(false);
  const [showEstimatorDetails, setShowEstimatorDetails] = useState(false);

  const outdoorPm = testOutdoorPm ?? snapshot.current.pm25;
  const indoorStats = estimateIndoorPm25(outdoorPm, activeIndoorIds);
  const selected = INDOOR_INTERVENTIONS[selectedId];
  const isSelectedActive = activeIndoorIds.includes(selectedId);

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="indoor-lab" className="scroll-reveal py-16">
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
              {t('subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCrModalOpen(true)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-base font-semibold text-slate-800 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Hammer className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <span>DIY Corsi-Rosenthal Build Guide</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Interactive Room Cutaway Blueprint */}
          <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8 lg:col-span-7`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Tap any room hotspot
              </span>
              <span className="font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                {activeIndoorIds.length} active • ~{Math.round(indoorStats.mitigatedIndoorPm25)} µg/m³ indoor
              </span>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950">
              <svg
                viewBox="0 0 800 500"
                className="h-full w-full"
                aria-label="Interactive room cutaway showing windows, door, AC, kitchen, purifier, and indoor hotspots"
              >
                <polygon
                  points="80,70 540,70 540,360 80,360"
                  fill="rgba(255,255,255,0.04)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2"
                />
                <polygon
                  points="540,70 740,120 740,410 540,360"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="2"
                />
                <polygon
                  points="80,360 540,360 740,410 240,450"
                  fill="rgba(46,230,197,0.05)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2"
                />
                <rect
                  x="96"
                  y="190"
                  width="64"
                  height="170"
                  rx="4"
                  fill="rgba(255,255,255,0.06)"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="2"
                />
                <rect
                  x="195"
                  y="110"
                  width="145"
                  height="110"
                  rx="6"
                  fill="rgba(104,181,255,0.12)"
                  stroke="rgba(255,255,255,0.4)"
                  strokeWidth="2"
                />
                <line
                  x1="267"
                  y1="110"
                  x2="267"
                  y2="220"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="2"
                />
                <rect
                  x="385"
                  y="90"
                  width="115"
                  height="38"
                  rx="8"
                  fill="rgba(255,255,255,0.12)"
                  stroke="rgba(255,255,255,0.4)"
                  strokeWidth="2"
                />
                <rect
                  x="305"
                  y="270"
                  width="46"
                  height="88"
                  rx="10"
                  fill="rgba(46,230,197,0.18)"
                  stroke="var(--aqi-accent)"
                  strokeWidth="2"
                />
                <rect
                  x="435"
                  y="286"
                  width="60"
                  height="64"
                  rx="6"
                  fill="rgba(104,181,255,0.18)"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="2"
                />
                <polygon
                  points="575,145 695,165 655,215 615,208"
                  fill="rgba(255,255,255,0.14)"
                  stroke="rgba(255,255,255,0.38)"
                  strokeWidth="2"
                />
                <polygon
                  points="565,280 715,310 715,390 565,360"
                  fill="rgba(255,255,255,0.08)"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="2"
                />
                <circle
                  cx="690"
                  cy="355"
                  r="22"
                  fill="rgba(52,211,153,0.22)"
                  stroke="rgba(52,211,153,0.5)"
                  strokeWidth="2"
                />
              </svg>

              {HOTSPOTS.map((spot) => {
                const active = activeIndoorIds.includes(spot.id);
                const focused = selectedId === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setSelectedId(spot.id)}
                    style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                    className={clsx(
                      'absolute min-h-[38px] -translate-x-1/2 -translate-y-1/2 rounded-full border px-3 py-1 text-sm font-semibold shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
                      focused
                        ? 'z-20 scale-105 border-white bg-[var(--aqi-accent)] text-slate-950'
                        : active
                          ? 'z-10 border-emerald-400 bg-emerald-700 text-white'
                          : 'z-10 border-white/40 bg-slate-900/90 text-white hover:bg-slate-800',
                    )}
                  >
                    {active ? '✓ ' : ''}
                    {spot.short}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={showEstimatorDetails}
              onClick={() => setShowEstimatorDetails((v) => !v)}
              className="mt-5 flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <span>
                {showEstimatorDetails
                  ? 'Hide Outdoor Test Slider & Breakdown'
                  : `Indoor Impact: ~${Math.round(indoorStats.mitigatedIndoorPm25)} µg/m³ (−${Math.round(indoorStats.reductionPct)}%) • Show Simulator`}
              </span>
              {showEstimatorDetails ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </button>

            {showEstimatorDetails && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/80">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-base">
                  <label
                    htmlFor="indoor-outdoor-slider"
                    className="font-semibold text-slate-900 dark:text-white"
                  >
                    Test Outdoor PM2.5: ~{Math.round(outdoorPm)} µg/m³
                  </label>
                  {testOutdoorPm !== null && (
                    <button
                      type="button"
                      onClick={() => setTestOutdoorPm(null)}
                      className="text-base font-semibold text-teal-700 underline dark:text-[var(--aqi-accent)]"
                    >
                      Use Live
                    </button>
                  )}
                </div>

                <input
                  id="indoor-outdoor-slider"
                  type="range"
                  min={10}
                  max={400}
                  value={Math.round(outdoorPm)}
                  onChange={(e) => setTestOutdoorPm(Number(e.target.value))}
                  className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
                />

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-sm text-slate-700 dark:text-slate-300">Without Fixes</p>
                    <p className="mt-1 text-2xl font-bold text-rose-700 dark:text-rose-300">
                      ~{Math.round(indoorStats.unmitigatedIndoorPm25)} µg/m³
                    </p>
                  </div>
                  <div className="rounded-xl border border-teal-500/40 bg-teal-50 p-4 dark:bg-[var(--aqi-badge-bg)]">
                    <p className="text-sm text-slate-700 dark:text-slate-200">With Your Fixes</p>
                    <p className="mt-1 text-2xl font-bold text-teal-800 dark:text-[var(--aqi-accent)]">
                      ~{Math.round(indoorStats.mitigatedIndoorPm25)} µg/m³
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-sm text-slate-700 dark:text-slate-300">Air Cut</p>
                    <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                      −{Math.round(indoorStats.reductionPct)}%
                    </p>
                  </div>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Right Column: Actionable Fix Card */}
          <div className="space-y-6 lg:col-span-5">
            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <div className="mb-4 flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-semibold text-[var(--aqi-badge-text)]">
                  <Wrench className="h-4 w-4" />
                  {selected.hotspotLabel}
                </span>
                <ExplainWhyPopover
                  title={selected.title}
                  explanation={selected.why}
                  metric={`Modeled indoor reduction: −${Math.round(selected.reductionPct)}%`}
                />
              </div>

              <h3 className="text-2xl font-semibold text-slate-900 dark:text-white">
                {selected.title}
              </h3>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100">
                <strong className="text-teal-800 dark:text-[var(--aqi-accent)]">
                  How to apply:{' '}
                </strong>
                {selected.action}
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 text-center text-base">
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-sm text-slate-700 dark:text-slate-300">PM2.5 Cut</div>
                  <div className="mt-1 font-bold text-teal-800 dark:text-[var(--aqi-accent)]">
                    −{Math.round(selected.reductionPct)}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-sm text-slate-700 dark:text-slate-300">Effort</div>
                  <div className="mt-1 font-bold text-slate-900 dark:text-white">
                    {selected.effort}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                  <div className="text-sm text-slate-700 dark:text-slate-300">Cost</div>
                  <div
                    className="mt-1 truncate font-bold text-slate-900 dark:text-white"
                    title={selected.cost}
                  >
                    {selected.cost.split(' ')[0]}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isSelectedActive}
                  onClick={() => {
                    toggleIndoorIntervention(selected.id);
                    if (!isSelectedActive) addCleanAirPoints(20);
                  }}
                  className={clsx(
                    'inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold transition',
                    isSelectedActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]',
                  )}
                >
                  {isSelectedActive ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <Sparkles className="h-5 w-5" />
                  )}
                  <span>{isSelectedActive ? 'Active in My Home' : 'Activate Shield'}</span>
                </button>

                {selected.id === 'corsi-rosenthal' && (
                  <button
                    type="button"
                    onClick={() => setCrModalOpen(true)}
                    className="min-h-[48px] rounded-full border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    Build Steps
                  </button>
                )}
              </div>
            </GlassCard>

            {/* Quick Myth Check */}
            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  <Leaf className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {t('mythTitle')}
                    </h3>
                    <Info className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                  </div>
                  <p className="mt-1.5 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                    {t('mythBody')}
                  </p>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>

      {/* DIY Corsi-Rosenthal Modal */}
      <AnimatePresence>
        {crModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Corsi-Rosenthal DIY Box Fan Filter Guide"
          >
            <GlassCard className={`${cardSurface} max-h-[88vh] w-full max-w-xl overflow-y-auto p-6 sm:p-8`}>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Fan className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                    Corsi-Rosenthal DIY Purifier (~₹2,500)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCrModalOpen(false)}
                  aria-label="Close build guide"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                {CR_BOX_STEPS.map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <p className="text-base font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                      {s.step}
                    </p>
                    <p className="mt-1.5 text-base leading-relaxed text-slate-800 dark:text-slate-200">
                      {s.detail}
                    </p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
