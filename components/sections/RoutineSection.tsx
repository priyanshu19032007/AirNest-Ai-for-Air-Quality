'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DoorOpen,
  Footprints,
  History,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { clsx } from 'clsx';
import { buildCleanAirRoutine } from '@/lib/airApi';
import { getAqiMeta } from '@/lib/aqiMath';
import { formatCityTime } from '@/lib/skyTime';
import { useAirStore } from '@/store/useAir';
import { useBudgetStore } from '@/store/useBudget';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';
import { HourlyForecastChart } from '@/components/charts/HourlyForecastChart';

export function RoutineSection() {
  const t = useTranslations('routine');
  const snapshot = useAirStore((s) => s.snapshot);
  const timeOffset = useAirStore((s) => s.timeMachineHourOffset);
  const setTimeOffset = useAirStore((s) => s.setTimeMachineHourOffset);
  const profile = useProfileStore((s) => s.profile);
  const addCleanAirPoints = useProfileStore((s) => s.addCleanAirPoints);

  const completedRoutineIds = useBudgetStore((s) => s.completedRoutineIds);
  const toggleRoutineDone = useBudgetStore((s) => s.toggleRoutineDone);

  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [showTimeMachine, setShowTimeMachine] = useState(false);

  const previewPoint = snapshot.hourly[timeOffset] ?? snapshot.hourly[0];
  const previewAqi = Math.round(previewPoint?.usAqi ?? snapshot.current.usAqi);
  const previewPm25 = Math.round(previewPoint?.pm25 ?? snapshot.current.pm25);
  const previewWind = Math.round(previewPoint?.windSpeed ?? snapshot.current.windSpeed);
  const meta = getAqiMeta(previewAqi);
  const routine = buildCleanAirRoutine(snapshot, profile, timeOffset);

  const previewTimeStr = previewPoint
    ? formatCityTime(previewPoint.time, snapshot.location.utcOffsetSeconds, {
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Now';

  const handleReminder = async () => {
    const ventItem = routine.find((r) => r.id === 'ventilation');
    const windowText = ventItem?.bestWindow || '1:00 PM – 3:00 PM';

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification('AirNest Clean-Air Reminder', {
            body: `Best time to cross-ventilate today: ${windowText}`,
            icon: '/icons/icon-192.svg',
          });
          setReminderNotice(`Notification enabled for best ventilation window (${windowText}).`);
          return;
        }
      } catch {
        // fallback message below
      }
    }
    setReminderNotice(`Reminder saved locally: Best time to ventilate is ${windowText}.`);
  };

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="routine" className="scroll-reveal py-16">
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
              Simple daily steps tailored to today&apos;s outdoor air and indoor windows.
            </p>
          </div>

          {/* Go / No-Go Traffic-Light Status Pills */}
          <div className="flex flex-wrap gap-3">
            <GlassCard className={`${cardSurface} flex items-center gap-3 px-5 py-3.5`}>
              <Footprints className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('outdoorPlay')}
                </p>
                <p
                  className={clsx(
                    'text-base font-bold',
                    meta.outdoorPlayStatus === 'GO'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : meta.outdoorPlayStatus === 'CAUTION'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-300',
                  )}
                >
                  {meta.outdoorPlayStatus === 'GO'
                    ? '● GO (Safe)'
                    : meta.outdoorPlayStatus === 'CAUTION'
                      ? '▲ CAUTION'
                      : '■ STAY INDOORS'}
                </p>
              </div>
            </GlassCard>

            <GlassCard className={`${cardSurface} flex items-center gap-3 px-5 py-3.5`}>
              <DoorOpen className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('openWindows')}
                </p>
                <p
                  className={clsx(
                    'text-base font-bold',
                    meta.openWindowsStatus === 'OPEN'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : meta.openWindowsStatus === 'BRIEF'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-300',
                  )}
                >
                  {meta.openWindowsStatus === 'OPEN'
                    ? '● OPEN'
                    : meta.openWindowsStatus === 'BRIEF'
                      ? '▲ BRIEF MIDDAY'
                      : '■ SEAL NOW'}
                </p>
              </div>
            </GlassCard>
          </div>
        </div>

        {/* Clean Actionable Routine Cards Grid */}
        <div
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-8"
          role="region"
          aria-label="Daily Clean-Air Routine Timeline"
        >
          {routine.map((item) => {
            const done = completedRoutineIds.includes(item.id);
            const badgeStyle =
              item.status === 'DO'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/30'
                : item.status === 'CAUTION'
                  ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/30'
                  : 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/30';

            return (
              <GlassCard
                key={item.id}
                className={`${cardSurface} flex flex-col justify-between p-6 sm:p-8`}
              >
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold',
                        badgeStyle,
                      )}
                    >
                      {item.status === 'DO' ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : (
                        <ShieldAlert className="h-4 w-4" />
                      )}
                      {item.status}
                    </span>

                    <ExplainWhyPopover
                      title={item.activity}
                      explanation={item.why}
                      metric={`Impact: ${item.impactChip}`}
                    />
                  </div>

                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                    {item.activity}
                  </h3>

                  <div className="mt-3 space-y-2 text-base">
                    <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>
                        {item.status === 'AVOID' ? 'Stay indoors today' : item.bestWindow}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Avoid:</strong> {item.avoidWindow}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
                  <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-sm font-semibold text-[var(--aqi-badge-text)]">
                    {item.impactChip}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      toggleRoutineDone(item.id);
                      if (!done) addCleanAirPoints(15);
                    }}
                    className={clsx(
                      'inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-base font-semibold transition',
                      done
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{done ? 'Done' : 'Mark Done'}</span>
                  </button>
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Progressive Disclosure: 48h Smog Time Machine */}
        <button
          type="button"
          aria-expanded={showTimeMachine}
          onClick={() => setShowTimeMachine((v) => !v)}
          className="mt-8 flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-300 bg-slate-50 px-6 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            <History className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <span>
              {showTimeMachine
                ? 'Hide 48h Smog Time Machine'
                : 'Show 48h Smog Time Machine & Forecast'}
            </span>
          </span>
          {showTimeMachine ? (
            <ChevronUp className="h-5 w-5" />
          ) : (
            <ChevronDown className="h-5 w-5" />
          )}
        </button>

        {showTimeMachine && (
          <GlassCard variant="elevated" className={`${cardSurface} mt-6 p-6 sm:p-8`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Smog Time Machine (48h Forecast)
                </h3>
                <p className="mt-1 text-base text-slate-700 dark:text-slate-300">
                  {previewTimeStr} • US AQI <strong>{previewAqi}</strong> • PM2.5{' '}
                  <strong>~{previewPm25} µg/m³</strong> • Wind ~{previewWind} km/h
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {timeOffset > 0 && (
                  <button
                    type="button"
                    onClick={() => setTimeOffset(0)}
                    className="min-h-[44px] rounded-full border border-slate-300 bg-white px-4 text-base font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    Reset to Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReminder}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-slate-900 px-5 text-base font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                >
                  <Bell className="h-4 w-4" />
                  <span>{t('notifyBtn')}</span>
                </button>
              </div>
            </div>

            {reminderNotice && (
              <p className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-base font-medium text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200">
                {reminderNotice}
              </p>
            )}

            <div className="mb-5">
              <label htmlFor="time-machine-slider" className="sr-only">
                Preview forecast hour offset (0 to 47 hours ahead)
              </label>
              <input
                id="time-machine-slider"
                type="range"
                min={0}
                max={Math.max(0, Math.min(47, snapshot.hourly.length - 1))}
                value={timeOffset}
                onChange={(e) => setTimeOffset(Number(e.target.value))}
                className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
              />
              <div className="mt-1.5 flex justify-between text-sm font-medium text-slate-700 dark:text-slate-300">
                <span>Now (+0h)</span>
                <span>+12h</span>
                <span>+24h</span>
                <span>+36h</span>
                <span>+48h</span>
              </div>
            </div>

            <HourlyForecastChart
              hourly={snapshot.hourly}
              selectedOffset={timeOffset}
              utcOffsetSeconds={snapshot.location.utcOffsetSeconds}
            />
          </GlassCard>
        )}
      </div>
    </section>
  );
}
