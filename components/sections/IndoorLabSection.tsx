'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Check,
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
  { id: 'humidity-control', x: 87, y: 76, short: 'Plants/RH' },
];

const CR_BOX_STEPS = [
  {
    step: '1. Gather 4 MERV-13 Filters + 20" Box Fan',
    detail:
      'Pick four 20×20×1" (or 16×20") MERV-13 pleated HVAC filters (~₹450 each) and a standard 3-speed box fan (~₹1,100).',
  },
  {
    step: '2. Form a 4-Sided Filter Cube',
    detail:
      'Make sure the airflow arrows printed on all 4 filter frames point INWARD toward the center of the cube. Seal every vertical seam tightly with wide duct tape.',
  },
  {
    step: '3. Tape Cardboard Base + Top Fan Shroud',
    detail:
      'Tape the shipping box cardboard onto the bottom as a sealed floor. Place the box fan on top blowing UPWARD (pulling air through the 4 filters), and tape corners so zero air leaks around the fan.',
  },
  {
    step: '4. Run on Low/Medium Near Sleeping Zone',
    detail:
      'Delivering ~400–600 m³/h Clean Air Delivery Rate, a CR-Box rivals ₹15,000 purifiers at ~₹2,500–₹3,000. Replace filters every 4–6 months when grey.',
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

  const outdoorPm = testOutdoorPm ?? snapshot.current.pm25;
  const indoorStats = estimateIndoorPm25(outdoorPm, activeIndoorIds);
  const selected = INDOOR_INTERVENTIONS[selectedId];
  const isSelectedActive = activeIndoorIds.includes(selectedId);

  return (
    <section id="indoor-lab" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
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
            onClick={() => setCrModalOpen(true)}
            className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
          >
            <Hammer className="h-4 w-4 text-[var(--aqi-accent)]" />
            <span>DIY Corsi-Rosenthal Build Guide</span>
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Interactive Room Cutaway Blueprint */}
          <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Tap any hotspot inside the room cutaway</span>
              <span className="font-semibold text-[var(--aqi-accent)]">
                {activeIndoorIds.length} active shields (−{indoorStats.reductionPct}% indoor PM2.5)
              </span>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900/65 via-slate-900/45 to-slate-800/60">
              {/* Architectural Isometric-Style Room Cutaway SVG */}
              <svg
                viewBox="0 0 800 500"
                className="h-full w-full"
                aria-label="Interactive apartment room cutaway showing windows, door, AC, kitchen, purifier, and indoor hotspots"
              >
                {/* Room Back & Side Walls */}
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
                {/* Floor */}
                <polygon
                  points="80,360 540,360 740,410 240,450"
                  fill="rgba(46,230,197,0.05)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2"
                />
                {/* Door */}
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
                {/* Window */}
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
                {/* AC Unit */}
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
                {/* HEPA Purifier */}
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
                {/* DIY Corsi-Rosenthal Cube */}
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
                {/* Kitchen Chimney & Counter */}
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
                {/* Potted Plant */}
                <circle
                  cx="690"
                  cy="355"
                  r="22"
                  fill="rgba(52,211,153,0.22)"
                  stroke="rgba(52,211,153,0.5)"
                  strokeWidth="2"
                />
              </svg>

              {/* Interactive Hotspot Pins */}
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
                      'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 text-[11px] font-semibold shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
                      focused
                        ? 'z-20 scale-110 border-[var(--aqi-accent)] bg-[var(--aqi-accent)] text-slate-950'
                        : active
                          ? 'z-10 border-emerald-300/70 bg-emerald-500/30 text-white backdrop-blur-md'
                          : 'z-10 border-white/30 bg-slate-950/70 text-white/90 backdrop-blur-md hover:bg-white/20',
                    )}
                  >
                    {active ? '✓ ' : ''}
                    {spot.short}
                  </button>
                );
              })}
            </div>

            {/* Live Indoor vs Outdoor Estimator Slider */}
            <div className="mt-5 rounded-2xl border border-white/15 bg-white/5 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="indoor-outdoor-slider"
                  className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]"
                >
                  Live Indoor vs Outdoor Estimator
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <span>Outdoor PM2.5: <strong>{Math.round(outdoorPm)} µg/m³</strong></span>
                  {testOutdoorPm !== null && (
                    <button
                      type="button"
                      onClick={() => setTestOutdoorPm(null)}
                      className="text-[11px] text-[var(--aqi-accent)] underline"
                    >
                      Use Live
                    </button>
                  )}
                </div>
              </div>

              <input
                id="indoor-outdoor-slider"
                type="range"
                min={10}
                max={400}
                value={Math.round(outdoorPm)}
                onChange={(e) => setTestOutdoorPm(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
              />

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-[11px] text-[var(--text-muted)]">Without Fixes</p>
                  <p className="text-xl font-bold text-rose-300">
                    {indoorStats.unmitigatedIndoorPm25} µg/m³
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--aqi-badge-bg)] p-3">
                  <p className="text-[11px] text-[var(--text-muted)]">With Your Fixes</p>
                  <p className="text-xl font-bold text-[var(--aqi-accent)]">
                    {indoorStats.mitigatedIndoorPm25} µg/m³
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-[11px] text-[var(--text-muted)]">Cleaner Air Drop</p>
                  <p className="text-xl font-bold text-emerald-300">
                    −{indoorStats.reductionPct}%
                  </p>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Selected Hotspot Explainer + Myth Buster */}
          <div className="space-y-5 lg:col-span-5">
            <GlassCard refraction className="p-6">
              <div className="mb-3 flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-xs font-semibold text-[var(--aqi-badge-text)]">
                  <Wrench className="h-3.5 w-3.5" />
                  {selected.hotspotLabel}
                </span>
                <ExplainWhyPopover
                  title={selected.title}
                  explanation={selected.why}
                  metric={`Modeled indoor reduction: −${selected.reductionPct}%`}
                />
              </div>

              <h3 className="text-xl font-semibold text-[var(--text-primary)]">{selected.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {selected.why}
              </p>

              <div className="mt-4 rounded-2xl bg-white/10 p-3.5 text-xs text-[var(--text-primary)]">
                <strong className="text-[var(--aqi-accent)]">How to apply:</strong> {selected.action}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">PM2.5 Cut</div>
                  <div className="mt-0.5 font-bold text-[var(--aqi-accent)]">
                    −{selected.reductionPct}%
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">Effort</div>
                  <div className="mt-0.5 font-bold text-[var(--text-primary)]">
                    {selected.effort}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">Est. Cost</div>
                  <div className="mt-0.5 truncate font-bold text-[var(--text-primary)]" title={selected.cost}>
                    {selected.cost.split(' ')[0]}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">Cost detail: {selected.cost}</p>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    toggleIndoorIntervention(selected.id);
                    if (!isSelectedActive) addCleanAirPoints(20);
                  }}
                  className={clsx(
                    'inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition',
                    isSelectedActive
                      ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                      : 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)] hover:brightness-110',
                  )}
                >
                  {isSelectedActive ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                  <span>{isSelectedActive ? 'Active in My Home' : 'Activate This Shield'}</span>
                </button>

                {selected.id === 'corsi-rosenthal' && (
                  <button
                    type="button"
                    onClick={() => setCrModalOpen(true)}
                    className="min-h-[44px] rounded-full bg-white/10 px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-white/20"
                  >
                    Step-by-Step Build
                  </button>
                )}
              </div>
            </GlassCard>

            {/* Myth Buster Card */}
            <GlassCard className="border border-amber-400/25 p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
                  <Leaf className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('mythTitle')}
                    </h3>
                    <Info className="h-3.5 w-3.5 text-amber-300" />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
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
            <GlassCard variant="elevated" className="max-h-[88vh] w-full max-w-xl overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fan className="h-5 w-5 text-[var(--aqi-accent)]" />
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    Corsi-Rosenthal DIY Air Purifier (~₹2,500)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCrModalOpen(false)}
                  aria-label="Close build guide"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                {CR_BOX_STEPS.map((s) => (
                  <div key={s.step} className="rounded-2xl bg-white/10 p-4">
                    <p className="text-sm font-semibold text-[var(--aqi-accent)]">{s.step}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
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
