import { getLocalDateKey } from '@/lib/daily/checklist';

export function getReminderTargetTimestamp(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM',
  nowEpochMs = Date.now(),
): number {
  if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) {
    throw new RangeError('Hour must be between 1 and 12.');
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new RangeError('Minute must be between 0 and 59.');
  }

  const hour24 = (hour12 % 12) + (period === 'PM' ? 12 : 0);
  const target = new Date(nowEpochMs);
  target.setHours(hour24, minute, 0, 0);
  const targetEpochMs = target.getTime();
  return targetEpochMs <= nowEpochMs && nowEpochMs - targetEpochMs > 59_000
    ? targetEpochMs + 24 * 60 * 60 * 1000
    : targetEpochMs;
}

export function scheduleAtTimestamp(targetEpochMs: number, callback: () => void): () => void {
  const timeout = globalThis.setTimeout(callback, Math.max(0, targetEpochMs - Date.now()));
  return () => globalThis.clearTimeout(timeout);
}

export function isDailyAlertDue(
  now: Date,
  scheduledTime: string,
  lastNotifiedDateKey: string | null,
): boolean {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(scheduledTime);
  if (!match) return false;

  const scheduledMinutes = Number(match[1]) * 60 + Number(match[2]);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return getLocalDateKey(now) !== lastNotifiedDateKey && currentMinutes >= scheduledMinutes;
}
