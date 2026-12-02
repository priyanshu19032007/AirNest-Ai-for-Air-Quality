'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Compass,
  Droplets,
  Eye,
  Layers,
  Loader2,
  MapPin,
  Moon,
  OctagonAlert,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  WifiOff,
  Wind,
} from 'lucide-react';
import { getAqiMeta } from '@/lib/aqiMath';
import { computeSkyState } from '@/lib/skyTime';
import type { HourlyForecastPoint, Locale } from '@/lib/schema';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';
import { BreathBudgetRing } from '@/components/ui/BreathBudgetRing';
import { CityVoiceSummary } from '@/components/ui/CityVoiceSummary';
import { SmogFieldDynamic } from '@/components/hero/SmogFieldDynamic';

function getForecastHour(isoTime: string, utcOffsetSeconds = 0): number | null {
  const localHour = /^\d{4}-\d{2}-\d{2}T(\d{2})(?::\d{2})?$/.exec(isoTime);
  if (localHour) return Number(localHour[2]);
  const date = new Date(isoTime);
  return Number.isNaN(date.getTime())
    ? null
    : new Date(date.getTime() + utcOffsetSeconds * 1000).getUTCHours();
}

function formatShortHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  return `${normalized % 12 || 12} ${normalized < 12 ? 'AM' : 'PM'}`;
}

function getCleanestDaytimeWindow(
  hourly: HourlyForecastPoint[],
  utcOffsetSeconds?: number,
): string {
  const upcoming = hourly.slice(0, 24);
  if (upcoming.length === 0) return '2 PM - 4 PM';

  const daytime = upcoming.filter((pt) => {
    const hr = getForecastHour(pt.time, utcOffsetSeconds);
    return hr !== null && hr >= 6 && hr <= 19;
  });
  const pool = daytime.length >= 2 ? daytime : upcoming;

  let bestIndex = 0;
  let bestAvg = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pool.length - 1; i += 1) {
    const avg = (pool[i].pm25 + pool[i + 1].pm25) / 2;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestIndex = i;
    }
  }

  const startHour = getForecastHour(pool[bestIndex].time, utcOffsetSeconds);
  const start = formatShortHour(startHour ?? 14);
  const end = formatShortHour((startHour ?? 14) + 2);
  return `${start} - ${end}`;
}

function getHeroActionSentence(
  usAqi: number,
  windowText: string,
  hasKids: boolean,
  locale: Locale,
): string {
  if (locale === 'hi') {
    if (usAqi <= 50) {
      return `हवा सुरक्षित है। ${hasKids ? 'बच्चों के बाहर खेलने' : 'बाहर जाने'} का सबसे अच्छा समय: ${windowText}।`;
    }
    if (usAqi <= 100) {
      return `हवा ठीक है। आज बाहर जाने का सबसे साफ समय: ${windowText}।`;
    }
    if (usAqi <= 200) {
      return `हवा अस्वस्थ है। बाहर कम देर रुकें—सबसे साफ समय: ${windowText}।`;
    }
    return `हवा खतरनाक है। घर के अंदर रहें; सबसे कम जोखिम वाला समय: ${windowText}।`;
  }

  if (locale === 'hinglish') {
    if (usAqi <= 50) {
      return `Hawa abhi safe hai. ${hasKids ? 'Bacchon ke khelne' : 'Bahar walk'} ka best time: ${windowText}.`;
    }
    if (usAqi <= 100) {
      return `Hawa theek hai. Aaj bahar jaane ka best time: ${windowText}.`;
    }
    if (usAqi <= 200) {
      return `Hawa unhealthy hai. Zaroori kaam hi bahar karein—best time: ${windowText}.`;
    }
    return `Hawa hazardous hai. Ghar ke andar rahein; briefest clear window: ${windowText}.`;
  }

  if (usAqi <= 50) {
    return `Air is safe. Best time ${hasKids ? 'for kids to play' : 'to be outdoors'}: ${windowText}.`;
  }
  if (usAqi <= 100) {
    return `Air is fair. Best outdoor window today: ${windowText}.`;
  }
  if (usAqi <= 200) {
    return `Air is unhealthy. Keep outdoor trips brief—cleanest window: ${windowText}.`;
  }
  return `Air is hazardous. Stay indoors with doors sealed; briefest window: ${windowText}.`;
}

export function HeroSection() {
  const t = useTranslations('hero');
  const snapshot = useAirStore((s) => s.snapshot);
  const isOffline = useAirStore((s) => s.isOffline);
  const loading = useAirStore((s) => s.loading);
  const detectingLocation = useAirStore((s) => s.detectingLocation);
  const hourOffset = useAirStore((s) => s.timeMachineHourOffset);
  const setLocationModalOpen = useAirStore((s) => s.setLocationModalOpen);
  const detectLiveLocation = useAirStore((s) => s.detectLiveLocation);
  const refreshCurrentCity = useAirStore((s) => s.refreshCurrentCity);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const reducedMotion = useReducedMotion();

  const targetAqi = Math.round(snapshot.current.usAqi);
  const [displayAqi, setDisplayAqi] = useState(targetAqi);
  const [showDetails, setShowDetails] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayAqi(targetAqi);
      return;
    }
    let frame = 0;
    const durationMs = 750;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayAqi(Math.round(targetAqi * eased));
      if (elapsed < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [targetAqi, reducedMotion]);

  const meta = getAqiMeta(snapshot.current.usAqi);
  const sky = computeSkyState({
    utcOffsetSeconds: snapshot.location.utcOffsetSeconds,
    hourOffset,
    pm25: snapshot.current.pm25,
    now: now ?? new Date(0),
  });

  const SkyIcon =
    sky.phase === 'day'
      ? Sun
      : sky.phase === 'dawn'
        ? Sunrise
        : sky.phase === 'dusk'
          ? Sunset
          : Moon;

  const TierIcon =
    meta.tier === 'good'
      ? ShieldCheck
      : meta.tier === 'moderate'
        ? AlertCircle
        : meta.tier === 'unhealthy'
          ? AlertTriangle
          : OctagonAlert;

  const isInversionAlert =
    snapshot.current.inversionRisk === 'High' || snapshot.current.inversionRisk === 'Severe';

  const cleanestWindow = useMemo(
    () => getCleanestDaytimeWindow(snapshot.hourly, snapshot.location.utcOffsetSeconds),
    [snapshot.hourly, snapshot.location.utcOffsetSeconds],
  );
  const hasKids = profile.members.includes('kids');
  const primaryInsight = getHeroActionSentence(targetAqi, cleanestWindow, hasKids, locale);

  const roundedPm25 = Math.round(snapshot.current.pm25);
  const roundedTemp = Math.round(snapshot.current.temperature);
  const roundedHumidity = Math.round(snapshot.current.humidity);
  const roundedWind = Math.round(snapshot.current.windSpeed);
  const roundedVisibilityKm = Math.max(1, Math.round(snapshot.current.visibility / 1000));
  const updatedAt = new Date(
    new Date(snapshot.fetchedAt).getTime() + (snapshot.location.utcOffsetSeconds ?? 0) * 1000,
  );
  const updatedAtLabel = now
    ? updatedAt.toLocaleTimeString('en-GB', {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : '--:--';

  const pollutantRows = [
    { name: 'PM2.5 (Fine)', val: Math.round(snapshot.current.pm25), who: 15, max: 300 },
    { name: 'PM10 (Coarse)', val: Math.round(snapshot.current.pm10), who: 45, max: 450 },
    { name: 'NO₂ (Traffic)', val: Math.round(snapshot.current.no2), who: 25, max: 150 },
    { name: 'O₃ (Ozone)', val: Math.round(snapshot.current.o3), who: 100, max: 180 },
  ];

  const telemetryChips = [
    { label: 'Temp', value: `~${roundedTemp}°C`, icon: Thermometer },
    { label: 'Humidity', value: `~${roundedHumidity}%`, icon: Droplets },
    { label: 'Wind', value: `~${roundedWind} km/h`, icon: Wind },
    { label: 'Smog Trap', value: snapshot.current.inversionRisk, icon: Layers },
    { label: 'Visibility', value: `~${roundedVisibilityKm} km`, icon: Eye },
  ];

  return (
    <section
      id="hero"
      className="hero-parallax-stage relative flex flex-col justify-center pb-10 pt-20 sm:pb-12 sm:pt-24 lg:min-h-[min(840px,100dvh)]"
    >
      <SmogFieldDynamic
        pm25={snapshot.current.pm25}
        usAqi={snapshot.current.usAqi}
        windSpeed={snapshot.current.windSpeed}
        windDirection={snapshot.current.windDirection}
        utcOffsetSeconds={snapshot.location.utcOffsetSeconds}
        hourOffset={hourOffset}
      />

      <div className="hero-parallax-content mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8">
        {isOffline && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-base font-medium text-amber-950 shadow-sm dark:border-amber-500/40 dark:bg-amber-950/80 dark:text-amber-100">
            <WifiOff className="h-5 w-5 shrink-0" />
            <span>{t('offlineBanner')}</span>
          </div>
        )}

        {/* Top Location & Sky Strip */}
        <div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-5 sm:gap-3">
          <span className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50/95 px-3.5 py-1.5 text-sm font-medium text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 sm:min-h-[44px] sm:px-4 sm:text-base">
            <SkyIcon className="h-4 w-4 text-[var(--aqi-accent)]" />
            <span className="capitalize">{sky.phase} Sky</span>
            <span>• {now ? sky.localTimeLabel : '--:--'}</span>
          </span>

          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50/95 px-3.5 py-1.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-800 sm:min-h-[44px] sm:px-4 sm:text-base"
          >
            <MapPin className="h-4 w-4 text-[var(--aqi-accent)]" />
            <span>
              {snapshot.location.name}
              {snapshot.location.country ? `, ${snapshot.location.country}` : ''}
            </span>
            <span className="text-sky-700 dark:text-[var(--aqi-accent)]">
              • {t('changeLocation')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void detectLiveLocation(true)}
            disabled={detectingLocation}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50/95 px-3.5 py-1.5 text-sm font-semibold text-sky-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/90 dark:text-[var(--aqi-accent)] dark:hover:bg-slate-800 sm:min-h-[44px] sm:px-4 sm:text-base"
          >
            {detectingLocation ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Compass className="h-4 w-4" />
            )}
            <span>{detectingLocation ? 'Locating...' : 'Live GPS'}</span>
          </button>
        </div>

        {/* Main Responsive Hero Grid: 1 col on mobile (<md), 2 cols on desktop (>=lg) */}
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Primary Action Hero Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <GlassCard
              variant="hero"
              refraction
              className="h-full border border-slate-200/90 bg-slate-50/95 p-5 text-slate-800 shadow-xl dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 sm:p-6 lg:p-7"
            >
              {loading && !snapshot.hourly.length ? (
                <div className="space-y-4">
                  <div className="glass-skeleton h-16 w-48 rounded-2xl" />
                  <div className="glass-skeleton h-6 w-3/4 rounded-xl" />
                </div>
              ) : (
                <div className="flex h-full flex-col justify-between gap-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 rounded-full bg-[var(--aqi-badge-bg)] px-4 py-1.5 text-base font-semibold text-[var(--aqi-badge-text)]">
                        <TierIcon className="h-4 w-4" aria-hidden="true" />
                        <span>{meta.category}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => void refreshCurrentCity()}
                        disabled={loading}
                        aria-label="Refresh live AQI from internet"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-base font-medium text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                        <span>{updatedAtLabel}</span>
                      </button>
                    </div>

                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                      {t('title')}
                    </h1>

                    <div className="mt-3 flex flex-wrap items-baseline gap-4">
                      <span
                        aria-live="polite"
                        className="text-6xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-7xl"
                      >
                        {displayAqi}
                      </span>
                      <div className="space-y-1">
                        <p className="text-base font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                          US AQI • {snapshot.source.toUpperCase()}
                        </p>
                        <p className="text-base font-medium text-slate-800 dark:text-slate-200">
                          PM2.5: <span className="font-bold">~{roundedPm25} µg/m³</span>
                        </p>
                      </div>
                    </div>

                    <CityVoiceSummary snapshot={snapshot} variant="hero" />

                    {/* ONE clear action-oriented sentence */}
                    <p className="mt-4 rounded-2xl border border-slate-200 bg-white/90 p-4 text-base font-semibold leading-relaxed text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 dark:text-white sm:p-5 sm:text-lg">
                      {primaryInsight}
                    </p>
                  </div>

                  {/* Primary Action + Progressive Disclosure Toggle */}
                  <div className="flex flex-wrap items-center gap-3">
                    <MagneticButton
                      type="button"
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        document
                          .getElementById('family-risk')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                    >
                      <span>{t('cta')}</span>
                      <ArrowDown className="h-4 w-4" />
                    </MagneticButton>

                    <button
                      type="button"
                      onClick={() => setShowDetails((prev) => !prev)}
                      aria-expanded={showDetails}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 sm:w-auto"
                    >
                      <span>{showDetails ? 'Hide Details' : 'View Full Breakdown'}</span>
                      {showDetails ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </GlassCard>
          </motion.div>

          {/* Right Quick Summary Card (Calm, High-Contrast, Zero Clutter) */}
          <div className="lg:col-span-5">
            <GlassCard
              variant="elevated"
              className="flex h-full flex-col justify-between border border-slate-200/90 bg-slate-50/95 p-5 text-slate-800 shadow-xl dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 sm:p-6 lg:p-7"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                      Best Outdoor Window
                    </p>
                    <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
                      {cleanestWindow}
                    </p>
                  </div>
                  <ExplainWhyPopover
                    title="PM2.5 in Plain Language"
                    explanation="PM2.5 are tiny smoke and dust particles 30× thinner than a human hair. Safe 24-hour guideline is ~15 µg/m³ (WHO)."
                    metric={`Now PM2.5: ~${roundedPm25} µg/m³`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                    <p className="text-base font-medium text-slate-700 dark:text-slate-300">Temp</p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      ~{roundedTemp}°C
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                    <p className="text-base font-medium text-slate-700 dark:text-slate-300">Wind</p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      ~{roundedWind} km/h
                    </p>
                  </div>
                </div>

                {isInversionAlert && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-base font-medium text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/70 dark:text-rose-100">
                    <div className="flex items-center gap-2.5">
                      <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
                      <span>
                        {t('inversionAlert')} ({snapshot.current.inversionRisk})
                      </span>
                    </div>
                    <ExplainWhyPopover
                      title="Why Cold Air Traps Smog"
                      explanation="On calm cold nights, warm air sits like a lid over cool ground air—trapping smoke near street level until daytime sun warms it up."
                      metric={`Air lid height: ~${Math.round(snapshot.current.boundaryLayerHeight)} m`}
                    />
                  </div>
                )}
              </div>

              <p className="mt-6 text-base text-slate-700 dark:text-slate-300">{t('scrollHint')}</p>
            </GlassCard>
          </div>
        </div>

        {/* Progressive Disclosure: Deep Breakdown Drawer (Hidden by Default) */}
        <AnimatePresence>
          {showDetails && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {/* Card 1: Live Pollutant Snapshot (Moved out of default view) */}
              <GlassCard className="border border-slate-200/90 bg-slate-50/95 p-6 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 sm:p-8">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Live Pollutant Snapshot
                  </h2>
                  <span className="text-base font-medium text-slate-700 dark:text-slate-300">
                    WHO vs Now
                  </span>
                </div>
                <div className="space-y-4">
                  {pollutantRows.map((item) => {
                    const pct = Math.min(100, Math.round((item.val / item.max) * 100));
                    return (
                      <div key={item.name}>
                        <div className="mb-1.5 flex justify-between text-base">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {item.name}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">
                            <strong>~{item.val}</strong> µg/m³ (WHO ~{item.who})
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[var(--aqi-accent)] to-[var(--aqi-accent-secondary)] transition-all duration-700"
                            style={{ width: `${Math.max(5, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>

              {/* Card 2: Daily Breath Budget */}
              <GlassCard className="border border-slate-200/90 bg-slate-50/95 p-6 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 sm:p-8">
                <h2 className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
                  Daily Breath Budget
                </h2>
                <BreathBudgetRing />
              </GlassCard>

              {/* Card 3: Atmospheric Telemetry (Rounded Whole Numbers) */}
              <GlassCard className="border border-slate-200/90 bg-slate-50/95 p-6 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 sm:p-8 md:col-span-2 lg:col-span-1">
                <h2 className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
                  Weather & Air Telemetry
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  {telemetryChips.map((chip) => {
                    const Icon = chip.icon;
                    return (
                      <div
                        key={chip.label}
                        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
                      >
                        <div className="flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
                          <Icon className="h-4 w-4 text-[var(--aqi-accent)]" />
                          <span>{chip.label}</span>
                        </div>
                        <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                          {chip.value}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
