'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Check, Copy, ExternalLink, MessageCircle, ShieldAlert } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { isDailyAlertDue } from '@/lib/daily/alertSchedule';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

function getClockParts(time24: string) {
  const [rawHour, minute = '00'] = time24.split(':');
  const hour24 = Number(rawHour);
  if (!Number.isInteger(hour24) || hour24 < 0 || hour24 > 23) {
    return { hour: '7', minute: '30', period: 'AM' as const };
  }
  return {
    hour: String(hour24 % 12 || 12),
    minute,
    period: hour24 >= 12 ? ('PM' as const) : ('AM' as const),
  };
}

function toClockTime(hour12: string, minute: string, period: 'AM' | 'PM'): string | null {
  const hour = Number(hour12);
  const minutes = Number(minute);
  if (!Number.isInteger(hour) || hour < 1 || hour > 12) return null;
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return null;
  const hour24 = (hour % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function DailyAlertCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const copy = DRAFT_UI_LABELS[locale];

  const alertNotifyEnabled = useDailyStore((s) => s.alertNotifyEnabled);
  const alertNotifyTime = useDailyStore((s) => s.alertNotifyTime);
  const lastNotifiedDateKey = useDailyStore((s) => s.lastNotifiedDateKey);
  const setAlertNotifyEnabled = useDailyStore((s) => s.setAlertNotifyEnabled);
  const setAlertNotifyTime = useDailyStore((s) => s.setAlertNotifyTime);
  const markNotifiedToday = useDailyStore((s) => s.markNotifiedToday);

  const [copied, setCopied] = useState(false);
  const [notifySupported, setNotifySupported] = useState(false);
  const [notifyPermission, setNotifyPermission] = useState<NotificationPermission>('default');
  const [notifyHint, setNotifyHint] = useState<string | null>(null);

  const alert = useMemo(
    () => buildDailyAlertMessage(snapshot, profile, locale),
    [snapshot, profile, locale],
  );
  const clockParts = getClockParts(alertNotifyTime);
  const formattedAlertTime = `${clockParts.hour}:${clockParts.minute} ${clockParts.period}`;

  useEffect(() => {
    const supported = typeof window !== 'undefined' && 'Notification' in window;
    setNotifySupported(supported);
    if (supported) {
      setNotifyPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!notifySupported || !alertNotifyEnabled || notifyPermission !== 'granted') {
      return;
    }

    let timer: number | undefined;

    const checkSchedule = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      const now = new Date();
      const currentPermission = Notification.permission;
      if (currentPermission !== notifyPermission) {
        setNotifyPermission(currentPermission);
      }

      if (
        currentPermission === 'granted' &&
        isDailyAlertDue(now, alertNotifyTime, lastNotifiedDateKey)
      ) {
        try {
          new Notification(`AirNest Morning Alert — ${alert.city}`, {
            body: `AQI ${alert.usAqi} (${alert.categoryLabel}). ${alert.kidsAdvice}`,
          });
          markNotifiedToday();
          setNotifyHint(`Alert sent for ${formattedAlertTime}.`);
        } catch {
          setNotifyHint(
            'Could not show the alert. Check notification settings and keep AirNest open.',
          );
        }
      }

      timer = window.setTimeout(checkSchedule, Math.max(1000, 60_000 - (Date.now() % 60_000)));
    };

    checkSchedule();
    window.addEventListener('focus', checkSchedule);
    document.addEventListener('visibilitychange', checkSchedule);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('focus', checkSchedule);
      document.removeEventListener('visibilitychange', checkSchedule);
    };
  }, [
    notifySupported,
    alertNotifyEnabled,
    notifyPermission,
    alertNotifyTime,
    formattedAlertTime,
    alert,
    lastNotifiedDateKey,
    markNotifiedToday,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(alert.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleNotify = async () => {
    if (!notifySupported) return;
    if (alertNotifyEnabled) {
      setAlertNotifyEnabled(false);
      setNotifyHint(null);
      return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
        setNotifyPermission(perm);
      } catch {
        setNotifyHint('Browser notification permission request failed.');
        return;
      }
    }

    if (perm === 'granted') {
      setAlertNotifyEnabled(true);
      setNotifyHint(
        locale === 'hi'
          ? `यह टैब खुला रहने पर ${formattedAlertTime} बजे सूचना दी जाएगी।`
          : `Reminder set for ${formattedAlertTime}. Keep AirNest open in a browser tab.`,
      );
    } else {
      setAlertNotifyEnabled(false);
      setNotifyHint(
        locale === 'hi'
          ? 'ब्राउज़र में सूचना की अनुमति बंद है।'
          : 'Notification permission was denied in browser settings.',
      );
    }
  };

  const kidsBadgeClass =
    alert.kidsOutdoorAllowed === 'yes'
      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
      : alert.kidsOutdoorAllowed === 'caution'
        ? 'border-amber-400/40 bg-amber-500/15 text-amber-800 dark:text-amber-200'
        : 'border-rose-400/40 bg-rose-500/15 text-rose-700 dark:text-rose-200';

  return (
    <GlassCard className="p-4 sm:p-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              D1 · Daily Alert Message
            </p>
            <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">
              {copy.alertTitle}
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border)] bg-white/10 px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
            AQI {alert.usAqi} · {alert.categoryLabel}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${kidsBadgeClass}`}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Kids outdoor:{' '}
            {alert.kidsOutdoorAllowed === 'yes'
              ? 'Yes'
              : alert.kidsOutdoorAllowed === 'caution'
                ? 'Caution'
                : 'No'}
          </span>
          <span className="inline-flex items-center rounded-full border border-[var(--glass-border)] bg-white/10 px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
            Window: {alert.bestWindowLabel}
          </span>
        </div>

        <pre
          data-testid="d1-alert-message"
          className="mt-3 max-w-full whitespace-pre-wrap break-words rounded-2xl border border-[var(--glass-border)] bg-black/5 p-3 font-sans text-xs leading-relaxed text-[var(--text-primary)] dark:bg-white/5 sm:text-sm"
        >
          {alert.message}
        </pre>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <a
            href={alert.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="d1-whatsapp-link"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Share on WhatsApp</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {notifySupported && (
          <div className="rounded-2xl border border-[var(--glass-border)] bg-black/5 p-3 dark:bg-white/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Bell className="h-4 w-4 text-[var(--aqi-accent)]" aria-hidden="true" />
                <span>Local reminder:</span>
                <div
                  role="group"
                  aria-label="Daily morning alert notification time"
                  className="flex items-center gap-1.5"
                >
                  <select
                    aria-label="Alert hour"
                    value={clockParts.hour}
                    onChange={(event) => {
                      const nextTime = toClockTime(
                        event.target.value,
                        clockParts.minute,
                        clockParts.period,
                      );
                      if (nextTime) setAlertNotifyTime(nextTime);
                    }}
                    className="min-h-10 rounded-lg border border-[var(--glass-border)] bg-transparent px-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {Array.from({ length: 12 }, (_, index) => String(index + 1)).map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                  <span aria-hidden="true">:</span>
                  <select
                    aria-label="Alert minute"
                    value={clockParts.minute}
                    onChange={(event) => {
                      const nextTime = toClockTime(
                        clockParts.hour,
                        event.target.value,
                        clockParts.period,
                      );
                      if (nextTime) setAlertNotifyTime(nextTime);
                    }}
                    className="min-h-10 rounded-lg border border-[var(--glass-border)] bg-transparent px-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map(
                      (minute) => (
                        <option key={minute} value={minute}>
                          {minute}
                        </option>
                      ),
                    )}
                  </select>
                  <select
                    aria-label="Alert AM or PM"
                    value={clockParts.period}
                    onChange={(event) => {
                      const nextTime = toClockTime(
                        clockParts.hour,
                        clockParts.minute,
                        event.target.value as 'AM' | 'PM',
                      );
                      if (nextTime) setAlertNotifyTime(nextTime);
                    }}
                    className="min-h-10 rounded-lg border border-[var(--glass-border)] bg-transparent px-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <option>AM</option>
                    <option>PM</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleToggleNotify()}
                aria-pressed={alertNotifyEnabled}
                className="min-h-[44px] rounded-full border border-[var(--glass-border)] bg-white/15 px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
              >
                {alertNotifyEnabled ? 'Reminder On' : 'Notify Me'}
              </button>
            </div>
            {notifyHint && (
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{notifyHint}</p>
            )}
          </div>
        )}
      </div>
    </GlassCard>
  );
}
