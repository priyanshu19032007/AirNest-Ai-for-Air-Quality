'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Activity,
  Building2,
  Calculator,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Download,
  FileText,
  Leaf,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { CALCULATION_METHODOLOGY, simulate30DayImpact } from '@/lib/impactCalc';
import { useAirStore } from '@/store/useAir';
import { useBudgetStore } from '@/store/useBudget';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';

export function ImpactSimulatorSection() {
  const t = useTranslations('simulator');
  const snapshot = useAirStore((s) => s.snapshot);
  const input = useBudgetStore((s) => s.simulatorInput);
  const updateInput = useBudgetStore((s) => s.updateSimulatorInput);

  const [calcModalOpen, setCalcModalOpen] = useState(false);
  const [showSimulatorDetails, setShowSimulatorDetails] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const output = simulate30DayImpact(input, snapshot.current.pm25);

  const pm25AvoidedRounded = Math.round(output.pm25AvoidedDailyAvg);
  const mgSavedRounded = Math.round(output.mgInhaledAvoided30d);
  const co2SavedRounded = Math.round(output.co2SavedKg30d);
  const cleanDaysRounded = Math.round(output.cleanAirDaysGainedPerYear);
  const moneyDeltaRounded = Math.round(output.moneyDeltaInr30d);
  const outdoorAqiRounded = Math.round(snapshot.current.usAqi);
  const outdoorPm25Rounded = Math.round(snapshot.current.pm25);

  const handleDownloadShareCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#072c38');
    grad.addColorStop(0.5, '#0a4b52');
    grad.addColorStop(1, '#0d2b45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    const orb = ctx.createRadialGradient(840, 220, 40, 840, 220, 420);
    orb.addColorStop(0, 'rgba(46, 230, 197, 0.35)');
    orb.addColorStop(1, 'rgba(46, 230, 197, 0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(70, 70, 940, 940, 44);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2ee6c5';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('AIRNEST • 30-DAY CLEAN-AIR IMPACT', 130, 165);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(snapshot.location.name, 130, 240);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(
      `Outdoor AQI ${outdoorAqiRounded} (PM2.5 ~${outdoorPm25Rounded} µg/m³)`,
      130,
      295,
    );

    const cards = [
      { label: 'PM2.5 AVOIDED (AVG)', val: `~${pm25AvoidedRounded} µg/m³` },
      { label: 'LUNG LOAD SAVED (30D)', val: `~${mgSavedRounded} mg` },
      { label: 'CO₂ SAVED (30 DAYS)', val: `~${co2SavedRounded} kg` },
      { label: 'CLEAN AIR GAINED / YR', val: `+${cleanDaysRounded} days` },
    ];

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 130 + col * 425;
      const y = 370 + row * 205;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(x, y, 395, 170, 28);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(c.label, x + 28, y + 56);

      ctx.fillStyle = '#2ee6c5';
      ctx.font = 'bold 50px system-ui, sans-serif';
      ctx.fillText(c.val, x + 28, y + 128);
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(
      `If ${output.community.households} homes join: ~${Math.round(output.community.co2SavedKg30d)} kg CO₂ saved/mo`,
      130,
      850,
    );

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('AirNest Personal Clean-Air Estimator', 130, 940);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `airnest-impact-${snapshot.location.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    setDownloadNote('Shareable impact PNG downloaded!');
  };

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="simulator" className="scroll-reveal py-16">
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
            onClick={() => setCalcModalOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-base font-semibold text-slate-800 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Calculator className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <span>{t('howWeCalc')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Action Controls */}
          <GlassCard variant="elevated" className={`${cardSurface} space-y-6 p-6 sm:p-8 lg:col-span-5`}>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
              Daily Habit Controls
            </h3>

            <div>
              <div className="mb-2 flex justify-between text-base">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Purifier Runtime
                </span>
                <strong className="text-slate-900 dark:text-white">
                  {input.purifierHoursPerDay} hrs/day
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                value={input.purifierHoursPerDay}
                onChange={(e) => updateInput({ purifierHoursPerDay: Number(e.target.value) })}
                aria-label="Purifier hours per day"
                className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
              />
            </div>

            <div>
              <div className="mb-2 flex justify-between text-base">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  N95 Mask on Trips
                </span>
                <strong className="text-slate-900 dark:text-white">
                  {input.n95CommuteMinutes} mins/day
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={15}
                value={input.n95CommuteMinutes}
                onChange={(e) => updateInput({ n95CommuteMinutes: Number(e.target.value) })}
                aria-label="N95 mask commute minutes per day"
                className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
              />
            </div>

            <div>
              <div className="mb-2 flex justify-between text-base">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Metro / Carpool Commute
                </span>
                <strong className="text-slate-900 dark:text-white">
                  {input.cleanCommuteDaysPerWeek} days/wk
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={7}
                value={input.cleanCommuteDaysPerWeek}
                onChange={(e) => updateInput({ cleanCommuteDaysPerWeek: Number(e.target.value) })}
                aria-label="Clean commute days per week"
                className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
              />
            </div>

            {/* Large accessible toggle switches for habits */}
            <div className="space-y-3 pt-2">
              {[
                { key: 'windowTimingControlled' as const, label: 'Timed Midday Windows' },
                { key: 'inductionSwap' as const, label: 'Induction Cooking' },
                { key: 'wetMoppingDaily' as const, label: 'Daily Wet Mopping' },
                { key: 'zeroIncenseBiomass' as const, label: 'Zero Incense / Coils' },
              ].map((toggle) => {
                const active = input[toggle.key];
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => updateInput({ [toggle.key]: !active })}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-base font-semibold text-slate-800 transition hover:bg-slate-100/80 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <span>{toggle.label}</span>
                    <span
                      aria-hidden="true"
                      className={clsx(
                        'relative inline-flex h-11 w-[68px] shrink-0 items-center rounded-full p-1 transition-colors',
                        active ? 'bg-teal-600 dark:bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700',
                      )}
                    >
                      <span
                        className={clsx(
                          'inline-block h-9 w-9 rounded-full bg-white shadow transition-transform',
                          active ? 'translate-x-6' : 'translate-x-0',
                        )}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Right Outcome Summary + Progressive Disclosure Details */}
          <div className="space-y-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-2">
              <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
                <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                  Daily PM2.5 Avoided
                </p>
                <p className="mt-2 text-3xl font-bold text-teal-700 dark:text-[var(--aqi-accent)]">
                  ~{pm25AvoidedRounded} µg/m³
                </p>
              </GlassCard>

              <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
                <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                  <Activity className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <span>Lung Exposure Saved</span>
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                  ~{mgSavedRounded} mg/mo
                </p>
              </GlassCard>

              <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
                <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                  <CloudSun className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                  <span>Clean Air Days Gained</span>
                </div>
                <p className="mt-2 text-3xl font-bold text-emerald-700 dark:text-emerald-300">
                  +{cleanDaysRounded} days/yr
                </p>
              </GlassCard>

              <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
                <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                  <ShieldCheck className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <span>Exposure Drop Range</span>
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                  {output.respiratoryRiskReductionBand[0]}–{output.respiratoryRiskReductionBand[1]}%
                </p>
              </GlassCard>
            </div>

            <button
              type="button"
              aria-expanded={showSimulatorDetails}
              onClick={() => setShowSimulatorDetails((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-300 bg-slate-50 px-6 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>
                {showSimulatorDetails ? 'Hide Colony & Budget Details' : 'View Full Breakdown & Colony Skyline'}
              </span>
              {showSimulatorDetails ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </button>

            {showSimulatorDetails && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <GlassCard className={`${cardSurface} p-6`}>
                    <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                      <Leaf className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <span>CO₂ Saved (30d)</span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                      ~{co2SavedRounded} kg
                    </p>
                  </GlassCard>

                  <GlassCard className={`${cardSurface} p-6`}>
                    <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                      <Wallet className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <span>Monthly Net Budget</span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                      {moneyDeltaRounded >= 0 ? `+₹${moneyDeltaRounded}` : `−₹${Math.abs(moneyDeltaRounded)}`}
                    </p>
                  </GlassCard>
                </div>

                {/* Colony Multiplier */}
                <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8`}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                        If {output.community.households} nearby homes join
                      </h3>
                    </div>
                    <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-base font-semibold text-[var(--aqi-badge-text)]">
                      ~{Math.round(output.community.co2SavedKg30d).toLocaleString()} kg CO₂/mo
                    </span>
                  </div>

                  <input
                    type="range"
                    min={1}
                    max={500}
                    value={input.householdsCount}
                    onChange={(e) => updateInput({ householdsCount: Number(e.target.value) })}
                    aria-label="Number of participating households in building or colony"
                    className="mb-4 h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
                  />

                  <div className="relative h-36 overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700">
                    <div
                      className="absolute inset-0 transition-all duration-500"
                      style={{
                        background: `linear-gradient(180deg, rgba(16,185,129,${0.1 + (output.community.skylineClearPct / 100) * 0.4}) 0%, rgba(15,23,42,0.58) 100%)`,
                      }}
                    />
                    <svg
                      viewBox="0 0 600 140"
                      className="relative z-10 h-full w-full"
                      preserveAspectRatio="none"
                      aria-label="Colony skyline clarity indicator"
                    >
                      <path
                        d="M0,140 L0,90 L38,90 L38,52 L82,52 L82,95 L112,95 L112,35 L162,35 L162,88 L195,88 L195,60 L248,60 L248,98 L280,98 L280,26 L338,26 L338,84 L375,84 L375,48 L430,48 L430,92 L465,92 L465,38 L525,38 L525,85 L560,85 L560,62 L600,62 L600,140 Z"
                        fill="rgba(8, 18, 28, 0.78)"
                      />
                    </svg>
                    <div className="absolute bottom-2 left-4 right-4 z-20 flex items-center justify-between text-base font-medium text-white">
                      <span>Skyline Clarity: {Math.round(output.community.skylineClearPct)}%</span>
                    </div>
                  </div>
                </GlassCard>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <MagneticButton type="button" size="md" onClick={handleDownloadShareCard}>
                <Download className="h-4 w-4" />
                <span>Shareable Impact PNG</span>
              </MagneticButton>

              <Link
                href="/brief"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <FileText className="h-4 w-4 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <span>One-Tap Family Safety Brief</span>
              </Link>
            </div>

            {downloadNote && (
              <p className="flex items-center gap-2 text-base font-medium text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-4 w-4" /> {downloadNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* How We Calculate Modal */}
      <AnimatePresence>
        {calcModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="How AirNest Calculates Impact"
          >
            <GlassCard className={`${cardSurface} max-h-[86vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8`}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                  How We Calculate These Numbers
                </h3>
                <button
                  type="button"
                  onClick={() => setCalcModalOpen(false)}
                  aria-label="Close methodology modal"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                {CALCULATION_METHODOLOGY.map((m) => (
                  <div
                    key={m.title}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <p className="text-base font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                      {m.title}
                    </p>
                    <p className="mt-1.5 text-base text-slate-800 dark:text-slate-100">
                      {m.formula}
                    </p>
                    <p className="mt-1.5 text-base text-slate-700 dark:text-slate-300">
                      Source: {m.source}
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
