'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Bell,
  CheckCircle2,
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

  const previewPoint = snapshot.hourly[timeOffset] ?? snapshot.hourly[0];
  const previewAqi = previewPoint?.usAqi ?? snapshot.current.usAqi;
  const meta = getAqiMeta(previewAqi);
  const routine = buildCleanAirRoutine(snapshot, profile, timeOffset);

  const previewTimeStr = previewPoint
    ? new Date(previewPoint.time).toLocaleString([], {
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

  return (
    <section id="routine" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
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

          {/* Go / No-Go Traffic-Light Badges */}
          <div className="flex flex-wrap gap-3">
            <GlassCard className="flex items-center gap-3 px-4 py-2.5">
              <Footprints className="h-4 w-4 text-[var(--aqi-accent)]" />
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">{t('outdoorPlay')}</p>
                <p
                  className={clsx(
                    'text-xs font-bold',
                    meta.outdoorPlayStatus === 'GO'
                      ? 'text-emerald-300'
                      : meta.outdoorPlayStatus === 'CAUTION'
                        ? 'text-amber-300'
                        : 'text-rose-300',
                  )}
                >
                  {meta.outdoorPlayStatus === 'GO'
                    ? '● GO (Safe)'
                    : meta.outdoorPlayStatus === 'CAUTION'
                      ? '▲ CAUTION'
                      : '■ NO-GO (Indoors)'}
                </p>
              </div>
            </GlassCard>

            <GlassCard className="flex items-center gap-3 px-4 py-2.5">
              <DoorOpen className="h-4 w-4 text-[var(--aqi-accent)]" />
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">{t('openWindows')}</p>
                <p
                  className={clsx(
                    'text-xs font-bold',
                    meta.openWindowsStatus === 'OPEN'
                      ? 'text-emerald-300'
                      : meta.openWindowsStatus === 'BRIEF'
                        ? 'text-amber-300'
                        : 'text-rose-300',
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

        {/* Smog Time Machine + 48h Chart */}
        <GlassCard variant="elevated" className="mb-6 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
                <History className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Smog Time Machine (Next 48h Forecast)
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Previewing: <strong className="text-[var(--text-primary)]">{previewTimeStr}</strong>{' '}
                  • US AQI <strong>{previewAqi}</strong> • PM2.5{' '}
                  <strong>{previewPoint?.pm25 ?? snapshot.current.pm25} µg/m³</strong> • Wind{' '}
                  {previewPoint?.windSpeed ?? snapshot.current.windSpeed} km/h
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {timeOffset > 0 && (
                <button
                  type="button"
                  onClick={() => setTimeOffset(0)}
                  className="min-h-[38px] rounded-full bg-white/10 px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/20"
                >
                  Reset to Now
                </button>
              )}
              <button
                type="button"
                onClick={handleReminder}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:brightness-110"
              >
                <Bell className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                <span>{t('notifyBtn')}</span>
              </button>
            </div>
          </div>

          {reminderNotice && (
            <p className="mb-3 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-medium text-emerald-200">
              {reminderNotice}
            </p>
          )}

          <div className="mb-4">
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
              className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
            />
            <div className="mt-1 flex justify-between text-[11px] text-[var(--text-muted)]">
              <span>Now (+0h)</span>
              <span>+12h</span>
              <span>+24h</span>
              <span>+36h</span>
              <span>+48h</span>
            </div>
          </div>

          <HourlyForecastChart hourly={snapshot.hourly} selectedOffset={timeOffset} />
        </GlassCard>

        {/* Scroll-driven Horizontal Routine Timeline */}
        <div
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-1"
          role="region"
          aria-label="Daily Clean-Air Routine Timeline"
        >
          {routine.map((item) => {
            const done = completedRoutineIds.includes(item.id);
            const badgeStyle =
              item.status === 'DO'
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                : item.status === 'CAUTION'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                  : 'bg-rose-500/20 text-rose-200 border-rose-400/30';

            return (
              <GlassCard
                key={item.id}
                tilt
                className="w-[290px] shrink-0 snap-start p-5 sm:w-[310px]"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold',
                      badgeStyle,
                    )}
                  >
                    {item.status === 'DO' ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    {item.status}
                  </span>

                  <ExplainWhyPopover
                    title={item.activity}
                    explanation={item.why}
                    metric={`Impact: ${item.impactChip}`}
                  />
                </div>

                <h3 className="text-lg font-semibold text-[var(--text-primary)]">{item.activity}</h3>

                <div className="mt-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>Best:</strong> {item.bestWindow}
                    </span>
                  </div>
                  <p className="text-[var(--text-muted)]">
                    <strong>Avoid:</strong> {item.avoidWindow}
                  </p>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.why}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className="rounded-full bg-[var(--aqi-badge-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--aqi-badge-text)]">
                    {item.impactChip}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      toggleRoutineDone(item.id);
                      if (!done) addCleanAirPoints(15);
                    }}
                    className={clsx(
                      'inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 text-xs font-semibold transition',
                      done
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                        : 'bg-white/10 text-[var(--text-primary)] hover:bg-white/20',
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{done ? 'Logged' : 'Log'}</span>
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
