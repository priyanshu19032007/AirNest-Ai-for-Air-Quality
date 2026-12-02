'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Check, Copy, ExternalLink, MessageCircle, ShieldAlert } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { isDailyAlertDue } from '@/lib/daily/alertSchedule';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';

export function DailyAlertCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);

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
          setNotifyHint(`Alert sent for ${alertNotifyTime}.`);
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
          ? `यह टैब खुला रहने पर ${alertNotifyTime} बजे सूचना दी जाएगी।`
          : `Reminder set for ${alertNotifyTime}. Keep AirNest open in a browser tab.`,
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
    <GlassCard className="flex h-full flex-col justify-between p-4 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              D1 · Daily Alert Message
            </p>
            <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">
              {locale === 'hi'
                ? 'सुबह का एयर अलर्ट'
                : locale === 'hinglish'
                  ? 'Morning Air Alert'
                  : 'Morning Air Alert'}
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
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                <Bell className="h-4 w-4 text-[var(--aqi-accent)]" aria-hidden="true" />
                <span>Local reminder:</span>
                <input
                  type="time"
                  value={alertNotifyTime}
                  onChange={(e) => setAlertNotifyTime(e.target.value)}
                  aria-label="Daily morning alert notification time"
                  className="min-h-[44px] rounded-xl border border-[var(--glass-border)] bg-transparent px-2 text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                />
              </label>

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
