'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, Copy, ExternalLink, MessageCircle, ShieldAlert } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { isDailyAlertDue } from '@/lib/daily/alertSchedule';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import { getLocalDateKey } from '@/lib/daily/checklist';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

const REMINDER_TAG = 'airnest-daily-reminder';
const PERIODIC_SYNC_TAG = 'airnest-daily-reminder';

type TimestampTriggerWindow = Window & {
  TimestampTrigger?: new (timestamp: number) => unknown;
};

type ScheduledNotificationOptions = NotificationOptions & { showTrigger: unknown };
type AirNestNotificationOptions = NotificationOptions & { vibrate?: number[] };

type PeriodicSyncRegistration = ServiceWorkerRegistration & {
  periodicSync?: {
    register: (tag: string, options: { minInterval: number }) => Promise<void>;
    unregister: (tag: string) => Promise<void>;
  };
};

function nextReminderTimestamp(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  const next = new Date();
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

function reminderTagFor(timestamp: number): string {
  const date = new Date(timestamp);
  const dateKey = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  return `${REMINDER_TAG}-${dateKey}`;
}

async function getReminderRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration(`${window.location.origin}/`);
  return registration ? navigator.serviceWorker.ready : null;
}

function reminderNotificationOptions(body: string, tag = REMINDER_TAG): AirNestNotificationOptions {
  return {
    body,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    tag,
    silent: false,
    vibrate: [160, 80, 160],
    data: { url: '/' },
  };
}

async function scheduleBackgroundReminder(
  time: string,
  title: string,
  body: string,
): Promise<{ mode: 'timestamp' | 'periodic' | 'foreground'; detail?: string }> {
  const registration = await getReminderRegistration();
  if (!registration) return { mode: 'foreground' };

  const nextAt = nextReminderTimestamp(time);
  const tag = reminderTagFor(nextAt);
  registration.active?.postMessage({
    type: 'AIRNEST_SCHEDULE_REMINDER',
    schedule: { time, title, body, nextAt, tag },
  });
  const currentNotifications = await registration.getNotifications({ tag });
  currentNotifications.forEach((notification) => notification.close());

  const Trigger = (window as TimestampTriggerWindow).TimestampTrigger;
  if (Trigger) {
    try {
      await registration.showNotification(title, {
        ...reminderNotificationOptions(body, tag),
        showTrigger: new Trigger(nextAt),
      } as ScheduledNotificationOptions);
      return { mode: 'timestamp' };
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Timestamp scheduling was rejected.';
      const periodicSync = (registration as PeriodicSyncRegistration).periodicSync;
      if (periodicSync) {
        try {
          await periodicSync.register(PERIODIC_SYNC_TAG, { minInterval: 60 * 60 * 1000 });
          return { mode: 'periodic', detail };
        } catch (periodicError) {
          const reason =
            periodicError instanceof Error ? periodicError.message : 'Periodic sync was rejected.';
          return { mode: 'foreground', detail: `${detail} ${reason}` };
        }
      }
      return { mode: 'foreground', detail };
    }
  }

  const periodicSync = (registration as PeriodicSyncRegistration).periodicSync;
  if (periodicSync) {
    try {
      await periodicSync.register(PERIODIC_SYNC_TAG, { minInterval: 60 * 60 * 1000 });
      return { mode: 'periodic' };
    } catch (error) {
      return {
        mode: 'foreground',
        detail: error instanceof Error ? error.message : 'Periodic sync was rejected.',
      };
    }
  }

  return { mode: 'foreground' };
}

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
  const alertRef = useRef(alert);
  alertRef.current = alert;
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
    let checking = false;
    let stopped = false;

    const checkSchedule = async () => {
      if (checking) return;
      checking = true;
      if (timer !== undefined) window.clearTimeout(timer);
      try {
        const now = new Date();
        const currentPermission = Notification.permission;
        if (currentPermission !== notifyPermission) {
          setNotifyPermission(currentPermission);
        }

        if (
          currentPermission === 'granted' &&
          isDailyAlertDue(now, alertNotifyTime, lastNotifiedDateKey)
        ) {
          const currentAlert = alertRef.current;
          const title = `AirNest Morning Alert — ${currentAlert.city}`;
          const body = `AQI ${currentAlert.usAqi} (${currentAlert.categoryLabel}). ${currentAlert.kidsAdvice}`;
          const tag = reminderTagFor(Date.now());
          const registration = await getReminderRegistration();
          const alreadyShown = registration ? await registration.getNotifications({ tag }) : [];
          if (alreadyShown.length === 0) {
            if (registration) {
              await registration.showNotification(title, reminderNotificationOptions(body, tag));
            } else {
              new Notification(title, reminderNotificationOptions(body, tag));
            }
          }
          markNotifiedToday();
          setNotifyHint(`Alert sent for ${formattedAlertTime}.`);
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Notification delivery failed.';
        setNotifyHint(`Could not show the alert: ${detail}`);
      } finally {
        checking = false;
        if (!stopped) {
          timer = window.setTimeout(
            () => void checkSchedule(),
            Math.max(1000, 60_000 - (Date.now() % 60_000)),
          );
        }
      }
    };

    void checkSchedule();
    const catchUp = () => void checkSchedule();
    window.addEventListener('focus', catchUp);
    document.addEventListener('visibilitychange', catchUp);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('focus', catchUp);
      document.removeEventListener('visibilitychange', catchUp);
    };
  }, [
    notifySupported,
    alertNotifyEnabled,
    notifyPermission,
    alertNotifyTime,
    formattedAlertTime,
    lastNotifiedDateKey,
    markNotifiedToday,
  ]);

  useEffect(() => {
    if (!notifySupported || !alertNotifyEnabled || notifyPermission !== 'granted') return;
    let cancelled = false;
    const currentAlert = alertRef.current;
    void scheduleBackgroundReminder(
      alertNotifyTime,
      `AirNest Morning Alert — ${currentAlert.city}`,
      `AQI ${currentAlert.usAqi} (${currentAlert.categoryLabel}). ${currentAlert.kidsAdvice}`,
    )
      .then(({ mode, detail }) => {
        if (cancelled) return;
        if (useDailyStore.getState().lastNotifiedDateKey === getLocalDateKey()) {
          return;
        }
        const backgroundMessage =
          mode === 'timestamp'
            ? 'A background reminder is scheduled. Browser and device settings may affect delivery.'
            : mode === 'periodic'
              ? 'Background checks are enabled; your browser may deliver them later than scheduled.'
              : 'This browser can remind you while AirNest is open; closed-tab delivery is not available here.';
        setNotifyHint(
          detail
            ? `${backgroundMessage} ${detail}`
            : `Reminder set for ${formattedAlertTime}. ${backgroundMessage}`,
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (useDailyStore.getState().lastNotifiedDateKey === getLocalDateKey()) return;
        const detail = error instanceof Error ? error.message : 'Background setup failed.';
        setNotifyHint(`Reminder set for ${formattedAlertTime}. Background setup failed: ${detail}`);
      });

    return () => {
      cancelled = true;
    };
  }, [alertNotifyEnabled, alertNotifyTime, formattedAlertTime, notifyPermission, notifySupported]);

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
      try {
        const registration = await getReminderRegistration();
        registration?.active?.postMessage({ type: 'AIRNEST_CANCEL_REMINDER' });
        if (registration) {
          const notifications = await registration.getNotifications();
          notifications
            .filter((notification) => notification.tag.startsWith(REMINDER_TAG))
            .forEach((notification) => notification.close());
          await (registration as PeriodicSyncRegistration).periodicSync?.unregister(
            PERIODIC_SYNC_TAG,
          );
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Background cancel failed.';
        setNotifyHint(`Reminder turned off, but a scheduled notification may remain: ${detail}`);
      }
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
          ? `${formattedAlertTime} के लिए रिमाइंडर सेट है। बैकग्राउंड सूचना ब्राउज़र और डिवाइस समर्थन पर निर्भर करती है।`
          : `Reminder set for ${formattedAlertTime}. Background delivery depends on browser and device support.`,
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

  const handleTestNotification = async () => {
    if (!notifySupported) return;
    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
        setNotifyPermission(permission);
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Permission request failed.';
        setNotifyHint(`Could not request notification permission: ${detail}`);
        return;
      }
    }
    if (permission !== 'granted') {
      setNotifyHint('Allow notifications in your browser settings to send a test.');
      return;
    }

    try {
      const registration = await getReminderRegistration();
      if (registration) {
        await registration.showNotification(
          'AirNest test notification',
          reminderNotificationOptions(
            'Notifications are working on this device.',
            'airnest-test-notification',
          ),
        );
      } else {
        new Notification(
          'AirNest test notification',
          reminderNotificationOptions(
            'Notifications are working on this device.',
            'airnest-test-notification',
          ),
        );
      }
      setNotifyHint('Test notification sent. Check your device notification center.');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Notification delivery failed.';
      setNotifyHint(`Could not send the test notification: ${detail}`);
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

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleNotify()}
                  aria-pressed={alertNotifyEnabled}
                  className="min-h-[44px] rounded-full border border-[var(--glass-border)] bg-white/15 px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                >
                  {alertNotifyEnabled ? 'Reminder On' : 'Notify Me'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  className="min-h-[44px] rounded-full border border-[var(--glass-border)] bg-white/10 px-3.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                >
                  Test Notification
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              Background delivery depends on browser and device support; AirNest checks again when
              you return.
            </p>
            {notifyHint && (
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{notifyHint}</p>
            )}
          </div>
        )}
      </div>
    </GlassCard>
  );
}
