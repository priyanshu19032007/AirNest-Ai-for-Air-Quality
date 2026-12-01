'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Building2,
  Calculator,
  Cigarette,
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
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const output = simulate30DayImpact(input, snapshot.current.pm25);

  const handleDownloadShareCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Rich Liquid-Glass Aesthetic Gradient Card for WhatsApp / Instagram
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#072c38');
    grad.addColorStop(0.5, '#0a4b52');
    grad.addColorStop(1, '#0d2b45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle glowing orb
    const orb = ctx.createRadialGradient(840, 220, 40, 840, 220, 420);
    orb.addColorStop(0, 'rgba(46, 230, 197, 0.35)');
    orb.addColorStop(1, 'rgba(46, 230, 197, 0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, 1080, 1080);

    // Inner glass card frame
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

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(
      `Outdoor AQI ${snapshot.current.usAqi} (PM2.5 ${snapshot.current.pm25} µg/m³)`,
      130,
      295,
    );

    const cards = [
      { label: 'PM2.5 AVOIDED (AVG)', val: `−${output.pm25AvoidedDailyAvg} µg/m³` },
      { label: 'CIGARETTE-EQ AVOIDED*', val: `${output.cigarettesAvoided30d} cigs` },
      { label: 'CO₂ SAVED (30 DAYS)', val: `${output.co2SavedKg30d} kg` },
      { label: 'CLEAN AIR GAINED / YR', val: `+${output.cleanAirDaysGainedPerYear} days` },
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

      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(c.label, x + 28, y + 56);

      ctx.fillStyle = '#2ee6c5';
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.fillText(c.val, x + 28, y + 128);
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(
      `If ${output.community.households} homes join: ${output.community.co2SavedKg30d} kg CO₂ saved/mo`,
      130,
      850,
    );

    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(
      '*Berkeley Earth rule-of-thumb approx. (~22 µg/m³ PM2.5 per 24h ≈ 1 cig). AirNest App.',
      130,
      940,
    );

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `airnest-impact-${snapshot.location.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    setDownloadNote('Shareable impact PNG downloaded for WhatsApp / Instagram!');
  };

  return (
    <section id="simulator" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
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
            onClick={() => setCalcModalOpen(true)}
            className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
          >
            <Calculator className="h-4 w-4 text-[var(--aqi-accent)]" />
            <span>{t('howWeCalc')}</span>
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Controls */}
          <GlassCard variant="elevated" className="space-y-5 p-6 lg:col-span-5">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              &ldquo;If I do this for 30 days…&rdquo;
            </h3>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">HEPA / CR-Box Purifier Runtime</span>
                <strong className="text-[var(--aqi-accent)]">{input.purifierHoursPerDay} hrs/day</strong>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                value={input.purifierHoursPerDay}
                onChange={(e) => updateInput({ purifierHoursPerDay: Number(e.target.value) })}
                aria-label="Purifier hours per day"
                className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">N95 / FFP2 Mask During Commute</span>
                <strong className="text-[var(--aqi-accent)]">{input.n95CommuteMinutes} mins/day</strong>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={15}
                value={input.n95CommuteMinutes}
                onChange={(e) => updateInput({ n95CommuteMinutes: Number(e.target.value) })}
                aria-label="N95 mask commute minutes per day"
                className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Metro / Bus / Carpool Commute</span>
                <strong className="text-[var(--aqi-accent)]">{input.cleanCommuteDaysPerWeek} days/wk</strong>
              </div>
              <input
                type="range"
                min={0}
                max={7}
                value={input.cleanCommuteDaysPerWeek}
                onChange={(e) => updateInput({ cleanCommuteDaysPerWeek: Number(e.target.value) })}
                aria-label="Clean commute days per week"
                className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {[
                {
                  key: 'windowTimingControlled' as const,
                  label: 'Timed Midday Ventilation',
                },
                {
                  key: 'inductionSwap' as const,
                  label: 'Induction Cooking Swap',
                },
                {
                  key: 'wetMoppingDaily' as const,
                  label: 'Daily Wet Mopping',
                },
                {
                  key: 'zeroIncenseBiomass' as const,
                  label: 'Zero Incense / Coils',
                },
              ].map((toggle) => {
                const active = input[toggle.key];
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateInput({ [toggle.key]: !active })}
                    className={clsx(
                      'min-h-[46px] rounded-2xl border px-3 py-2 text-left text-xs font-medium transition',
                      active
                        ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                        : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                    )}
                  >
                    {active ? '✓ ' : '+ '}
                    {toggle.label}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Right Animated Metrics + Community Skyline */}
          <div className="space-y-5 lg:col-span-7">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <GlassCard refraction className="p-4">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">PM2.5 Avoided (Avg)</p>
                <p className="mt-1 text-2xl font-bold text-[var(--aqi-accent)]">
                  −{output.pm25AvoidedDailyAvg} µg/m³
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {output.mgInhaledAvoided30d} mg less lung load/mo
                </p>
              </GlassCard>

              <GlassCard refraction className="p-4">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <Cigarette className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>Cigarette-Eq Avoided*</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  {output.cigarettesAvoided30d}
                </p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  *Berkeley Earth ~22 µg/m³ approx.
                </p>
              </GlassCard>

              <GlassCard refraction className="p-4">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <CloudSun className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>Clean Air Gained</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-emerald-300">
                  +{output.cleanAirDaysGainedPerYear} days/yr
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  ≈ {(output.cleanAirDaysGainedPerYear / 365).toFixed(2)} yrs clean equiv.
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <Leaf className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>CO₂ Saved (30d)</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  {output.co2SavedKg30d} kg
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Transport + cleaner cooking
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>Smog Cut Range</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-[var(--aqi-accent)]">
                  {output.respiratoryRiskReductionBand[0]}–{output.respiratoryRiskReductionBand[1]}%
                </p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  Est. dust &amp; smoke breathed less
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                  <Wallet className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>Monthly Net Budget</span>
                </div>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                  {output.moneyDeltaInr30d >= 0
                    ? `+₹${output.moneyDeltaInr30d}`
                    : `−₹${Math.abs(output.moneyDeltaInr30d)}`}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {output.moneyDeltaInr30d >= 0 ? 'Net fuel/coil saved' : 'Filter power cost'}
                </p>
              </GlassCard>
            </div>

            {/* Community Multiplier + Animated Clearing Skyline */}
            <GlassCard variant="elevated" className="p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[var(--aqi-accent)]" />
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    If your building / colony joined in:{' '}
                    <span className="text-[var(--aqi-accent)]">
                      {output.community.households} homes
                    </span>
                  </h3>
                </div>
                <span className="rounded-full bg-[var(--aqi-badge-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--aqi-badge-text)]">
                  {output.community.co2SavedKg30d.toLocaleString()} kg CO₂ saved/mo
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={500}
                value={input.householdsCount}
                onChange={(e) => updateInput({ householdsCount: Number(e.target.value) })}
                aria-label="Number of participating households in building or colony"
                className="mb-4 h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
              />

              {/* Animated SVG Skyline that Clears Up as Participation Increases */}
              <div className="relative h-36 overflow-hidden rounded-2xl border border-white/15">
                <div
                  className="absolute inset-0 transition-all duration-500"
                  style={{
                    background: `linear-gradient(180deg, rgba(46,230,197,${0.08 + (output.community.skylineClearPct / 100) * 0.38}) 0%, rgba(15,23,42,0.5) 100%)`,
                  }}
                />
                {/* Dynamic Smog Cloud Layer */}
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                  style={{
                    opacity: Math.max(0.05, 0.88 - output.community.skylineClearPct / 105),
                    background:
                      'radial-gradient(circle at 30% 45%, rgba(255,140,80,0.45), transparent 55%), radial-gradient(circle at 75% 40%, rgba(180,140,120,0.5), transparent 60%)',
                    filter: 'blur(14px)',
                  }}
                />
                <svg
                  viewBox="0 0 600 140"
                  className="relative z-10 h-full w-full"
                  preserveAspectRatio="none"
                  aria-label="Animated colony skyline clearing as more households adopt clean-air actions"
                >
                  <path
                    d="M0,140 L0,90 L38,90 L38,52 L82,52 L82,95 L112,95 L112,35 L162,35 L162,88 L195,88 L195,60 L248,60 L248,98 L280,98 L280,26 L338,26 L338,84 L375,84 L375,48 L430,48 L430,92 L465,92 L465,38 L525,38 L525,85 L560,85 L560,62 L600,62 L600,140 Z"
                    fill="rgba(8, 18, 28, 0.72)"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.5"
                  />
                  {/* Sun / Clear Sky Indicator */}
                  <circle
                    cx="530"
                    cy="28"
                    r="14"
                    fill="#2ee6c5"
                    opacity={0.25 + (output.community.skylineClearPct / 100) * 0.75}
                  />
                </svg>

                <div className="absolute bottom-2 left-3 right-3 z-20 flex items-center justify-between text-[11px] font-medium text-white">
                  <span>
                    Skyline Clarity: <strong>{output.community.skylineClearPct}%</strong>
                  </span>
                  <span>
                    {output.community.pm25ExposurePersonDaysSaved.toLocaleString()} clean-air
                    person-days/mo
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <MagneticButton type="button" size="sm" onClick={handleDownloadShareCard}>
                  <Download className="h-4 w-4" />
                  <span>Shareable Impact PNG</span>
                </MagneticButton>

                <Link
                  href="/brief"
                  className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
                >
                  <FileText className="h-4 w-4 text-[var(--aqi-accent)]" />
                  <span>One-Tap Family Safety Brief</span>
                </Link>
              </div>

              {downloadNote && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" /> {downloadNote}
                </p>
              )}
            </GlassCard>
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
            <GlassCard variant="elevated" className="max-h-[86vh] w-full max-w-2xl overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  How We Calculate These Numbers
                </h3>
                <button
                  type="button"
                  onClick={() => setCalcModalOpen(false)}
                  aria-label="Close methodology modal"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                {CALCULATION_METHODOLOGY.map((m) => (
                  <div key={m.title} className="rounded-2xl bg-white/10 p-4">
                    <p className="text-sm font-semibold text-[var(--aqi-accent)]">{m.title}</p>
                    <p className="mt-1 text-xs text-[var(--text-primary)]">{m.formula}</p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">Source: {m.source}</p>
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
