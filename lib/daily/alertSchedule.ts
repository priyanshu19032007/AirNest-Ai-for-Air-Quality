import { getLocalDateKey } from '@/lib/daily/checklist';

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
