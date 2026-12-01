'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  Cigarette,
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
import { getAqiMeta, pm25ToCigarettes } from '@/lib/aqiMath';
import { computeSkyState } from '@/lib/skyTime';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAirStore } from '@/store/useAir';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';
import { BreathBudgetRing } from '@/components/ui/BreathBudgetRing';
import { SmogFieldDynamic } from '@/components/hero/SmogFieldDynamic';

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
  const reducedMotion = useReducedMotion();

  const targetAqi = snapshot.current.usAqi;
  const [displayAqi, setDisplayAqi] = useState(targetAqi);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayAqi(targetAqi);
      return;
    }
    let frame = 0;
    const start = 0;
    const durationMs = 950;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayAqi(Math.round(start + (targetAqi - start) * eased));
      if (elapsed < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [targetAqi, reducedMotion]);

  const meta = getAqiMeta(snapshot.current.usAqi);
  const cigCount = pm25ToCigarettes(snapshot.current.pm25, 24);
  const sky = computeSkyState({
    utcOffsetSeconds: snapshot.location.utcOffsetSeconds,
    hourOffset,
    pm25: snapshot.current.pm25,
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

  const weatherChips = [
    {
      label: 'Temp',
      value: `${snapshot.current.temperature}°C`,
      icon: Thermometer,
    },
    {
      label: 'Humidity',
      value: `${snapshot.current.humidity}%`,
      icon: Droplets,
    },
    {
      label: 'Wind',
      value: `${snapshot.current.windSpeed} km/h`,
      icon: Wind,
    },
    {
      label: 'Smog Trap',
      value: snapshot.current.inversionRisk,
      icon: Layers,
    },
    {
      label: 'Visibility',
      value: `${(snapshot.current.visibility / 1000).toFixed(1)} km`,
      icon: Eye,
    },
  ];

  return (
    <section
      id="hero"
      className="hero-parallax-stage relative flex min-h-screen flex-col justify-center px-4 pb-20 pt-24 sm:px-6 lg:px-8"
    >
      <SmogFieldDynamic
        pm25={snapshot.current.pm25}
        usAqi={snapshot.current.usAqi}
        windSpeed={snapshot.current.windSpeed}
        windDirection={snapshot.current.windDirection}
        utcOffsetSeconds={snapshot.location.utcOffsetSeconds}
        hourOffset={hourOffset}
      />

      <div className="hero-parallax-content mx-auto w-full max-w-7xl">
        {isOffline && (
          <div className="liquid-glass mb-5 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('offlineBanner')}</span>
          </div>
        )}

        <div className="grid items-center gap-6 lg:grid-cols-12">
          {/* Left Hero Atmospheric Readout */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="liquid-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <SkyIcon className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span className="capitalize">{sky.phase} Sky</span>
                  <span>• {sky.localTimeLabel}</span>
                </span>

                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="liquid-glass inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                  <span>
                    {snapshot.location.name}
                    {snapshot.location.country ? `, ${snapshot.location.country}` : ''}
                  </span>
                  <span className="text-[var(--aqi-accent)]">• {t('changeLocation')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void detectLiveLocation(true)}
                  disabled={detectingLocation}
                  className="liquid-glass inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--aqi-accent)] hover:bg-[var(--glass-bg-hover)]"
                >
                  {detectingLocation ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Compass className="h-3.5 w-3.5" />
                  )}
                  <span>{detectingLocation ? 'Locating...' : 'Live GPS'}</span>
                </button>
              </div>

              <h1 className="glass-text-safe text-4xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-6xl">
                {t('title')}{' '}
                <span className="font-serif font-normal italic text-[var(--aqi-accent)]">
                  right now.
                </span>
              </h1>
              <p className="glass-text-safe mt-3 max-w-xl text-base text-[var(--text-secondary)] sm:text-lg">
                {t('subtitle')}
              </p>
            </motion.div>

            {/* Hero Main Glass Card with Giant Animated AQI */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="mt-6"
            >
              <GlassCard variant="hero" refraction className="p-6 sm:p-8">
                {loading && !snapshot.hourly.length ? (
                  <div className="space-y-4">
                    <div className="glass-skeleton h-16 w-48 rounded-2xl" />
                    <div className="glass-skeleton h-6 w-3/4 rounded-xl" />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-xs font-semibold text-[var(--aqi-badge-text)]">
                            <TierIcon className="h-4 w-4" aria-hidden="true" />
                            <span>{meta.category}</span>
                          </span>
                          <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                            EU AQI {snapshot.current.euAqi}
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline gap-4">
                          <span
                            aria-live="polite"
                            className="glass-text-safe text-7xl font-bold tracking-tighter text-[var(--text-primary)] sm:text-8xl"
                          >
                            {displayAqi}
                          </span>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                US AQI • {snapshot.source.toUpperCase()}
                              </p>
                              <button
                                type="button"
                                onClick={() => void refreshCurrentCity()}
                                disabled={loading}
                                aria-label="Refresh live AQI from internet"
                                title="Fetch latest live AQI now"
                                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[var(--aqi-accent)] hover:bg-white/20"
                              >
                                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                                <span>
                                  {new Date(snapshot.fetchedAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </button>
                            </div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              Dominant:{' '}
                              <span className="text-[var(--aqi-accent)]">
                                {snapshot.current.dominantPollutant}
                              </span>{' '}
                              ({snapshot.current.pm25} µg/m³)
                            </p>
                            {snapshot.location.stationName && (
                              <p className="text-[11px] text-[var(--text-muted)]">
                                Station: {snapshot.location.stationName}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <ExplainWhyPopover
                        title="PM2.5 in Plain Language"
                        explanation="PM2.5 are tiny smoke and dust bits 30× thinner than a human hair. Because they are so small, they slip deep into the lungs. Safe 24h limit is 15 µg/m³ (WHO)."
                        metric={`Now PM2.5: ${snapshot.current.pm25} µg/m³ • PM10: ${snapshot.current.pm10} µg/m³ • NO₂: ${snapshot.current.no2} µg/m³`}
                      />
                    </div>

                    {/* Emotional Human Impact Sentence */}
                    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-white/15 bg-black/25 px-4 py-3">
                      <Cigarette className="mt-0.5 h-5 w-5 shrink-0 text-[var(--aqi-accent)]" />
                      <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                        {t('cigSentence', { count: cigCount })}
                      </p>
                    </div>

                    {/* Pollution Inversion Early Alert */}
                    {isInversionAlert && (
                      <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-950/60 px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-rose-200">
                              {t('inversionAlert')} ({snapshot.current.inversionRisk})
                            </p>
                            <p className="mt-0.5 text-xs text-rose-100">
                              {snapshot.current.inversionReason}
                            </p>
                          </div>
                        </div>
                        <ExplainWhyPopover
                          title="Why Cold Air Traps Smog"
                          explanation="On calm cold nights, warm air sits like a lid over cool ground air—trapping car and stove smoke near the street until daytime sun warms it up."
                          metric={`Air lid height: ${snapshot.current.boundaryLayerHeight} m`}
                        />
                      </div>
                    )}

                    {/* Floating Weather & Atmospheric Glass Chips */}
                    <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {weatherChips.map((chip) => {
                        const Icon = chip.icon;
                        return (
                          <div
                            key={chip.label}
                            className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5"
                          >
                            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                              <Icon className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                              <span>{chip.label}</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                              {chip.value}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </GlassCard>
            </motion.div>

            {/* Primary CTA Row */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <MagneticButton
                type="button"
                size="lg"
                onClick={() => {
                  document.getElementById('family-risk')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <span>{t('cta')}</span>
                <ArrowDown className="h-4 w-4" />
              </MagneticButton>

              <MagneticButton
                type="button"
                variant="glass"
                size="lg"
                onClick={() => void detectLiveLocation(true)}
                disabled={detectingLocation}
              >
                <Compass className="h-4 w-4 text-[var(--aqi-accent)]" />
                <span>{detectingLocation ? 'Detecting...' : 'Refresh Live Location'}</span>
              </MagneticButton>
            </div>
          </div>

          {/* Right Column: Live Breath Budget + Pollutant Breakdown */}
          <div className="space-y-4 lg:col-span-5">
            <GlassCard variant="elevated" refraction className="p-6">
              <BreathBudgetRing />
            </GlassCard>

            <GlassCard className="p-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Live Pollutant Snapshot
                </h2>
                <span className="text-xs text-[var(--text-secondary)]">WHO vs Today</span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    name: 'PM2.5 (Fine)',
                    val: snapshot.current.pm25,
                    unit: 'µg/m³',
                    who: 15,
                    max: 300,
                  },
                  {
                    name: 'PM10 (Coarse)',
                    val: snapshot.current.pm10,
                    unit: 'µg/m³',
                    who: 45,
                    max: 450,
                  },
                  {
                    name: 'NO₂ (Traffic)',
                    val: snapshot.current.no2,
                    unit: 'µg/m³',
                    who: 25,
                    max: 150,
                  },
                  {
                    name: 'O₃ (Ozone)',
                    val: snapshot.current.o3,
                    unit: 'µg/m³',
                    who: 100,
                    max: 180,
                  },
                ].map((item) => {
                  const pct = Math.min(100, Math.round((item.val / item.max) * 100));
                  return (
                    <div key={item.name}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[var(--text-primary)]">{item.name}</span>
                        <span className="text-[var(--text-secondary)]">
                          <strong>{item.val}</strong> {item.unit}{' '}
                          <span className="text-[var(--text-muted)]">(WHO {item.who})</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[var(--aqi-accent)] to-[var(--aqi-accent-secondary)] transition-all duration-700"
                          style={{ width: `${Math.max(5, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 text-xs text-[var(--text-muted)]">{t('scrollHint')}</p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
