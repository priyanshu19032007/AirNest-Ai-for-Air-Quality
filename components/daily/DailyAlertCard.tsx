'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Check, Copy, ExternalLink, MessageCircle, ShieldAlert, X } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  getReminderTargetTimestamp,
  isDailyAlertDue,
  scheduleAtTimestamp,
} from '@/lib/daily/alertSchedule';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import { getLocalDateKey } from '@/lib/daily/checklist';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

const REMINDER_TAG = 'airnest-daily-reminder';
const PERIODIC_SYNC_TAG = 'airnest-daily-reminder';
const REMINDER_TARGET_KEY = 'airnest-daily-reminder-target-epoch-ms';
const REMINDER_DELIVERED_KEY = 'airnest-daily-reminder-delivered-epoch-ms';
const REMINDER_SCHEDULE_KEY = 'airnest-daily-reminder-schedule';

type StoredReminderSchedule = {
  active: boolean;
  hour: number;
  minute: number;
  period: 'AM' | 'PM';
  targetEpochMs: number;
};

type TimestampTriggerWindow = Window & {
  TimestampTrigger?: new (timestamp: number) => unknown;
};

type ScheduledNotificationOptions = NotificationOptions & { showTrigger: unknown };
type AirNestNotificationOptions = NotificationOptions & {
  renotify?: boolean;
  vibrate?: number[];
};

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

async function getReminderRegistration(
  cachedRegistration: ServiceWorkerRegistration | null = null,
): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (registration?.active) return registration;
  const readyRegistration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4000)),
  ]);
  return readyRegistration ?? registration ?? cachedRegistration;
}

async function waitForActiveRegistration(
  registration: ServiceWorkerRegistration | null,
): Promise<ServiceWorkerRegistration | null> {
  if (registration?.active) return registration;
  const readyRegistration = await getReminderRegistration(registration);
  return readyRegistration?.active ? readyRegistration : null;
}

async function showReminderNotification(
  title: string,
  options: NotificationOptions,
): Promise<void> {
  if (Notification.permission === 'default') {
    await Notification.requestPermission();
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Notification permission is not granted.');
  }

  const body = typeof options.body === 'string' ? options.body : '';
  const icon = '/icons/icon-192.svg';
  const tag = options.tag ?? 'airnest-reminder';
  const isTouchDevice = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const registration = await getReminderRegistration().catch(() => null);
  if (registration && typeof registration.showNotification === 'function') {
    const notificationOptions: AirNestNotificationOptions = {
      ...options,
      body,
      icon,
      badge: icon,
      tag,
      renotify: true,
    };
    await registration.showNotification(title, notificationOptions);
    return;
  }

  if (isTouchDevice) {
    throw new Error('System notifications are unavailable on this device.');
  }
  new Notification(title, { body, icon, tag });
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

function activateReminderAudio(audioContextRef: React.MutableRefObject<AudioContext | null>): void {
  if (!('AudioContext' in window)) return;
  try {
    const context = audioContextRef.current ?? new window.AudioContext();
    audioContextRef.current = context;
    void context.resume().catch(() => false);
  } catch {
    return;
  }
}

async function playReminderChime(
  audioContextRef: React.MutableRefObject<AudioContext | null>,
): Promise<boolean> {
  if (!('AudioContext' in window)) return false;
  try {
    const context = audioContextRef.current ?? new window.AudioContext();
    audioContextRef.current = context;
    await context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(660, start);
    oscillator.frequency.setValueAtTime(880, start + 0.14);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.035, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.5);
    return true;
  } catch {
    return false;
  }
}

function reminderTargetTimestamp(time: string, lastNotifiedDateKey: string | null): number {
  const [hour, minute] = time.split(':').map(Number);
  const now = new Date();
  if (isDailyAlertDue(now, time, lastNotifiedDateKey)) {
    const target = new Date(now);
    target.setHours(hour, minute, 0, 0);
    return target.getTime();
  }
  return nextReminderTimestamp(time);
}

function getStoredReminderTarget(time: string, lastNotifiedDateKey: string | null): number {
  const storedSchedule = window.localStorage.getItem(REMINDER_SCHEDULE_KEY);
  if (storedSchedule) {
    try {
      const schedule = JSON.parse(storedSchedule) as StoredReminderSchedule;
      const [hour, minute] = time.split(':').map(Number);
      if (
        schedule.active &&
        Number.isSafeInteger(schedule.targetEpochMs) &&
        new Date(schedule.targetEpochMs).getHours() === hour &&
        new Date(schedule.targetEpochMs).getMinutes() === minute
      ) {
        return schedule.targetEpochMs;
      }
    } catch {
      window.localStorage.removeItem(REMINDER_SCHEDULE_KEY);
    }
  }

  const storedTarget = window.localStorage.getItem(REMINDER_TARGET_KEY);
  const targetEpochMs = Number(storedTarget);
  const [hour, minute] = time.split(':').map(Number);
  if (storedTarget && Number.isSafeInteger(targetEpochMs) && targetEpochMs > 0) {
    const target = new Date(targetEpochMs);
    const alreadyDelivered = window.localStorage.getItem(REMINDER_DELIVERED_KEY) === storedTarget;
    const isPastReminderForToday =
      targetEpochMs <= Date.now() && lastNotifiedDateKey === getLocalDateKey();
    if (
      target.getHours() === hour &&
      target.getMinutes() === minute &&
      !alreadyDelivered &&
      !isPastReminderForToday
    ) {
      return targetEpochMs;
    }
  }

  const nextTarget = reminderTargetTimestamp(time, lastNotifiedDateKey);
  window.localStorage.setItem(REMINDER_TARGET_KEY, String(nextTarget));
  return nextTarget;
}

function persistReminderSchedule(schedule: StoredReminderSchedule): void {
  window.localStorage.setItem(REMINDER_SCHEDULE_KEY, JSON.stringify(schedule));
  window.localStorage.setItem(REMINDER_TARGET_KEY, String(schedule.targetEpochMs));
}

function postReminderSchedule(
  registration: ServiceWorkerRegistration,
  time: string,
  title: string,
  body: string,
  targetEpochMs: number,
): void {
  registration.active?.postMessage({
    type: 'AIRNEST_SCHEDULE_REMINDER',
    schedule: {
      time,
      title,
      body,
      targetEpochMs,
      nextAt: targetEpochMs,
      tag: reminderTagFor(targetEpochMs),
    },
  });
}

async function scheduleBackgroundReminder(
  time: string,
  title: string,
  body: string,
  cachedRegistration: ServiceWorkerRegistration | null,
): Promise<{ mode: 'timestamp' | 'periodic' | 'foreground'; detail?: string }> {
  const targetEpochMs = getStoredReminderTarget(time, useDailyStore.getState().lastNotifiedDateKey);
  const registration = await getReminderRegistration(cachedRegistration);
  if (!registration) return { mode: 'foreground' };
  const activeRegistration = await waitForActiveRegistration(registration);
  if (!activeRegistration) return { mode: 'foreground' };

  const tag = reminderTagFor(targetEpochMs);
  postReminderSchedule(activeRegistration, time, title, body, targetEpochMs);
  const currentNotifications = await activeRegistration.getNotifications({ tag });
  currentNotifications.forEach((notification) => notification.close());

  const Trigger = (window as TimestampTriggerWindow).TimestampTrigger;
  if (Trigger && targetEpochMs > Date.now()) {
    try {
      await activeRegistration.showNotification(title, {
        ...reminderNotificationOptions(body, tag),
        showTrigger: new Trigger(targetEpochMs),
      } as ScheduledNotificationOptions);
      return { mode: 'timestamp' };
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Timestamp scheduling was rejected.';
      const periodicSync = (activeRegistration as PeriodicSyncRegistration).periodicSync;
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

  const periodicSync = (activeRegistration as PeriodicSyncRegistration).periodicSync;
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
  const [testNotificationStatus, setTestNotificationStatus] = useState<string | null>(null);
  const reminderRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reminderTargetEpochMsRef = useRef<number | null>(null);

  const alert = useMemo(
    () => buildDailyAlertMessage(snapshot, profile, locale),
    [snapshot, profile, locale],
  );
  const alertRef = useRef(alert);
  alertRef.current = alert;
  const audioContextRef = useRef<AudioContext | null>(null);
  const clockParts = getClockParts(alertNotifyTime);
  const formattedAlertTime = `${clockParts.hour}:${clockParts.minute} ${clockParts.period}`;
  const [reminderBanner, setReminderBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    void getReminderRegistration()
      .then((registration) => {
        if (registration) reminderRegistrationRef.current = registration;
      })
      .catch(() =>
        setNotifyHint('Background notification support is unavailable; in-app reminders remain active.'),
      );
  }, []);

  useEffect(() => {
    const supported = typeof window !== 'undefined' && 'Notification' in window;
    setNotifySupported(supported);
    if (supported) {
      setNotifyPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!notifySupported || !alertNotifyEnabled) return;
    let checking = false;
    const [hour24, minute] = alertNotifyTime.split(':').map(Number);
    const hour12 = String(hour24 % 12 || 12);
    const period = hour24 >= 12 ? 'PM' : 'AM';
    const storedScheduleRaw = window.localStorage.getItem(REMINDER_SCHEDULE_KEY);
    let storedSchedule: StoredReminderSchedule | null = null;
    if (storedScheduleRaw) {
      try {
        storedSchedule = JSON.parse(storedScheduleRaw) as StoredReminderSchedule;
      } catch {
        window.localStorage.removeItem(REMINDER_SCHEDULE_KEY);
      }
    }

    const matchingSchedule =
      storedSchedule?.active &&
      storedSchedule.hour === Number(hour12) &&
      storedSchedule.minute === minute &&
      storedSchedule.period === period
        ? storedSchedule
        : null;
    let targetEpochMs = matchingSchedule
      ? matchingSchedule.targetEpochMs
      : getReminderTargetTimestamp(Number(hour12), minute, period);
    if (
      !matchingSchedule &&
      lastNotifiedDateKey === getLocalDateKey() &&
      targetEpochMs <= Date.now()
    ) {
      targetEpochMs += 24 * 60 * 60 * 1000;
    }
    reminderTargetEpochMsRef.current = targetEpochMs;
    persistReminderSchedule({
      active: true,
      hour: Number(hour12),
      minute,
      period,
      targetEpochMs,
    });

    const checkSchedule = async () => {
      if (checking) return;
      checking = true;
      try {
        const now = new Date();
        const currentPermission = Notification.permission;
        if (currentPermission !== notifyPermission) {
          setNotifyPermission(currentPermission);
        }

        const targetEpochMs = reminderTargetEpochMsRef.current;
        if (targetEpochMs === null) return;
        const targetValue = String(targetEpochMs);
        if (now.getTime() < targetEpochMs) return;
        if (window.localStorage.getItem(REMINDER_DELIVERED_KEY) === targetValue) {
          let nextTargetEpochMs = targetEpochMs + 24 * 60 * 60 * 1000;
          while (nextTargetEpochMs <= now.getTime()) {
            nextTargetEpochMs += 24 * 60 * 60 * 1000;
          }
          reminderTargetEpochMsRef.current = nextTargetEpochMs;
          persistReminderSchedule({
            active: true,
            hour: Number(hour12),
            minute,
            period,
            targetEpochMs: nextTargetEpochMs,
          });
          return;
        }

        {
          const currentAlert = alertRef.current;
          const title = `AirNest Morning Alert — ${currentAlert.city}`;
          const body = `AQI ${currentAlert.usAqi} (${currentAlert.categoryLabel}). ${currentAlert.kidsAdvice}`;
          const tag = reminderTagFor(targetEpochMs);
          let alreadyShown = false;
          try {
            const registration = await getReminderRegistration(reminderRegistrationRef.current);
            if (registration) reminderRegistrationRef.current = registration;
            alreadyShown = Boolean(
              registration && (await registration.getNotifications({ tag })).length > 0,
            );
          } catch {
            alreadyShown = false;
          }
          await announceReminder(
            title,
            body,
            reminderNotificationOptions(body, tag),
            !alreadyShown,
          );
          window.localStorage.setItem(REMINDER_DELIVERED_KEY, targetValue);
          markNotifiedToday();
          let nextTargetEpochMs = targetEpochMs + 24 * 60 * 60 * 1000;
          while (nextTargetEpochMs <= Date.now()) {
            nextTargetEpochMs += 24 * 60 * 60 * 1000;
          }
          reminderTargetEpochMsRef.current = nextTargetEpochMs;
          persistReminderSchedule({
            active: true,
            hour: Number(hour12),
            minute,
            period,
            targetEpochMs: nextTargetEpochMs,
          });
          if (Notification.permission === 'denied') {
            setNotifyHint(
              'Reminder delivered! Notification permission is blocked in browser settings.',
            );
          } else {
            setNotifyHint('Reminder delivered!');
          }
          try {
            await scheduleBackgroundReminder(
              alertNotifyTime,
              title,
              body,
              reminderRegistrationRef.current,
            );
          } catch {
            setNotifyHint(
              Notification.permission === 'denied'
                ? 'Reminder delivered! Notification permission is blocked in browser settings.'
                : 'Reminder delivered!',
            );
          }
        }
      } catch {
        setTestNotificationStatus(null);
        setReminderBanner('Reminder delivered!');
        void playReminderChime(audioContextRef);
        setNotifyHint(
          Notification.permission === 'denied'
            ? 'Reminder delivered! Notification permission is blocked in browser settings.'
            : 'Reminder delivered!',
        );
      } finally {
        checking = false;
      }
    };

    void checkSchedule();
    const cancelExactTimeout = scheduleAtTimestamp(targetEpochMs, () => void checkSchedule());
    const interval = window.setInterval(() => void checkSchedule(), 1_000);
    const catchUp = () => void checkSchedule();
    window.addEventListener('focus', catchUp);
    document.addEventListener('visibilitychange', catchUp);
    return () => {
      cancelExactTimeout();
      window.clearInterval(interval);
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
    if (getStoredReminderTarget(alertNotifyTime, lastNotifiedDateKey) <= Date.now()) return;
    void scheduleBackgroundReminder(
      alertNotifyTime,
      `AirNest Morning Alert — ${currentAlert.city}`,
      `AQI ${currentAlert.usAqi} (${currentAlert.categoryLabel}). ${currentAlert.kidsAdvice}`,
      reminderRegistrationRef.current,
    )
      .then(({ mode }) => {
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
        setNotifyHint(`Reminder set for ${formattedAlertTime}. ${backgroundMessage}`);
      })
      .catch(() => {
        if (cancelled) return;
        if (useDailyStore.getState().lastNotifiedDateKey === getLocalDateKey()) return;
        setNotifyHint(`Reminder set for ${formattedAlertTime}.`);
      });

    return () => {
      cancelled = true;
    };
  }, [
    alertNotifyEnabled,
    alertNotifyTime,
    formattedAlertTime,
    lastNotifiedDateKey,
    notifyPermission,
    notifySupported,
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

  const announceReminder = async (
    title: string,
    body: string,
    options: NotificationOptions,
    sendSystemNotification = true,
  ): Promise<void> => {
    if (sendSystemNotification) {
      try {
        await showReminderNotification(title, options);
      } catch {
        setNotifyHint(
          Notification.permission === 'denied'
            ? 'Reminder delivered! Notification permission is blocked in browser settings.'
            : 'Reminder delivered!',
        );
      }
    }

    setReminderBanner('Reminder delivered!');
    const played = await playReminderChime(audioContextRef);
    setTestNotificationStatus(null);
    setNotifyHint(
      Notification.permission === 'denied'
        ? 'Reminder delivered! Notification permission is blocked in browser settings.'
        : 'Reminder delivered!',
    );
    if (!played && Notification.permission === 'denied') {
      setNotifyHint('Reminder delivered! Notification permission is blocked in browser settings.');
    }
  };

  const handleToggleNotify = async () => {
    if (!notifySupported) return;
    setTestNotificationStatus(null);
    if (alertNotifyEnabled) {
      setAlertNotifyEnabled(false);
      reminderTargetEpochMsRef.current = null;
      setNotifyHint(null);
      try {
        window.localStorage.removeItem(REMINDER_TARGET_KEY);
        window.localStorage.removeItem(REMINDER_DELIVERED_KEY);
        window.localStorage.removeItem(REMINDER_SCHEDULE_KEY);
        const registration = await getReminderRegistration(reminderRegistrationRef.current);
        if (registration) reminderRegistrationRef.current = registration;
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
      } catch {
        setNotifyHint('Reminder turned off. A background notification may still appear.');
      }
      return;
    }

    activateReminderAudio(audioContextRef);
    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch {
        setNotifyHint('Browser notification permission request failed.');
        return;
      }
    }
    setNotifyPermission(perm);

    if (perm === 'granted') {
      let targetEpochMs = getReminderTargetTimestamp(
        Number(clockParts.hour),
        Number(clockParts.minute),
        clockParts.period,
      );
      if (lastNotifiedDateKey === getLocalDateKey() && targetEpochMs <= Date.now()) {
        targetEpochMs += 24 * 60 * 60 * 1000;
      }
      reminderTargetEpochMsRef.current = targetEpochMs;
      persistReminderSchedule({
        active: true,
        hour: Number(clockParts.hour),
        minute: Number(clockParts.minute),
        period: clockParts.period,
        targetEpochMs,
      });
      setAlertNotifyEnabled(true);
      setNotifyHint(
        locale === 'hi'
          ? `${formattedAlertTime} के लिए रिमाइंडर सेट है। बैकग्राउंड सूचना ब्राउज़र और डिवाइस समर्थन पर निर्भर करती है।`
          : `Reminder set for ${formattedAlertTime}. Background delivery depends on browser and device support.`,
      );
    } else {
      setAlertNotifyEnabled(false);
      setNotifyHint('Notification permission is blocked in browser settings.');
    }
  };

  const handleTestNotification = async () => {
    if (!notifySupported) return;
    activateReminderAudio(audioContextRef);
    setTestNotificationStatus('Sending test notification…');
    const body = 'Notifications are active!';
    await announceReminder('AirNest Test', body, {
      body,
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      tag: 'airnest-test',
    });
    setTestNotificationStatus(
      Notification.permission === 'denied'
        ? 'Reminder delivered! Notification permission is blocked in browser settings.'
        : 'Reminder delivered!',
    );
    if (Notification.permission !== notifyPermission) {
      setNotifyPermission(Notification.permission);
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
      {reminderBanner &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="alert"
            aria-live="assertive"
            className="fixed inset-x-4 top-4 z-[10001] mx-auto flex max-w-xl items-start justify-between gap-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-primary)] shadow-2xl backdrop-blur-xl"
          >
            <p className="min-w-0 flex-1">{reminderBanner}</p>
            <button
              type="button"
              aria-label="Dismiss reminder alert"
              onClick={() => setReminderBanner(null)}
              className="shrink-0 rounded-full p-1 text-[var(--text-secondary)] hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>,
          document.body,
        )}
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

              <div className="flex flex-nowrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleToggleNotify()}
                  aria-pressed={alertNotifyEnabled}
                  className="inline-flex h-10 min-w-[130px] items-center justify-center whitespace-nowrap rounded-full border border-[var(--glass-border)] bg-white/15 px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                >
                  {alertNotifyEnabled ? 'Reminder On' : 'Notify Me'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  className="inline-flex h-10 min-w-[130px] items-center justify-center whitespace-nowrap rounded-full border border-[var(--glass-border)] bg-white/10 px-3.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                >
                  Test Notification
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              Fires automatically while AirNest is open or in the background; if fully closed,
              delivers as soon as you reopen.
            </p>
            <p
              role="status"
              aria-live="polite"
              className="mt-1.5 min-h-[20px] text-[11px] text-[var(--text-muted)]"
            >
              {testNotificationStatus ?? notifyHint ?? ' '}
            </p>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
