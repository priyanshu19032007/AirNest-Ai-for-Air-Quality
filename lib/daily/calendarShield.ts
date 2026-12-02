import ICAL from 'ical.js';
import { AQI_THRESHOLDS, CALENDAR_SHIELD_CONFIG } from '@/lib/constants';
import type { AirSnapshot, HourlyForecastPoint, Locale } from '@/lib/schema';

export interface CalendarEventLite {
  uid: string;
  summary: string;
  location: string;
  startIso: string;
  endIso: string;
}

export interface CalendarClashItem {
  event: CalendarEventLite;
  peakAqi: number;
  peakPm25: number;
  severity: 'caution' | 'nogo';
  betterSlotLabel: string;
  betterSlotAqi: number;
  parentsMessage: string;
}

export interface CalendarShieldResult {
  totalParsed: number;
  next48hCount: number;
  clashes: CalendarClashItem[];
  safeEvents: CalendarEventLite[];
  parentsGroupMessage: string;
  error: string | null;
}

function formatSlotRange(start: Date, end: Date): string {
  const day = start.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const sTime = start.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  const eTime = end.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
  return `${day}, ${sTime} – ${eTime}`;
}

function findBestDaytimeSlot(hourly48h: HourlyForecastPoint[], currentPeakAqi: number): {
  label: string;
  aqi: number;
} {
  if (hourly48h.length === 0) {
    return { label: 'Check updated hourly forecast', aqi: currentPeakAqi };
  }

  const daytime = hourly48h.filter((pt) => {
    const dt = new Date(pt.time);
    const hr = dt.getHours();
    return hr >= 7 && hr <= 19;
  });
  const candidates = daytime.length > 0 ? daytime : hourly48h;
  const cleanest = [...candidates].sort((a, b) => a.usAqi - b.usAqi)[0];
  const start = new Date(cleanest.time);
  const end = new Date(start.getTime() + 3600_000);
  return {
    label: formatSlotRange(start, end),
    aqi: Math.round(cleanest.usAqi),
  };
}

export function formatIcalUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

/**
 * Builds a small deterministic sample .ics calendar from the active hourly forecast
 * so offline/demo testing always inspects real forecast timestamps within 48 hours.
 */
export function buildSampleFamilyIcs(snapshot: AirSnapshot): string {
  const hourly = snapshot.hourly.slice(0, CALENDAR_SHIELD_CONFIG.LOOKAHEAD_HOURS);
  const fallbackStart = new Date(Date.now() + 2 * 3600_000);

  const daytimePeakPool = hourly.filter((pt) => {
    const hr = new Date(pt.time).getHours();
    return hr >= 7 && hr <= 20;
  });
  const badPool = (daytimePeakPool.length > 0 ? daytimePeakPool : hourly).slice().sort(
    (a, b) => b.usAqi - a.usAqi,
  );
  const cleanPool = (daytimePeakPool.length > 0 ? daytimePeakPool : hourly).slice().sort(
    (a, b) => a.usAqi - b.usAqi,
  );

  const clashStart = badPool[0] ? new Date(badPool[0].time) : fallbackStart;
  const clashEnd = new Date(clashStart.getTime() + 60 * 60_000);

  const safeStart = cleanPool[0]
    ? new Date(cleanPool[0].time)
    : new Date(fallbackStart.getTime() + 5 * 3600_000);
  const safeEnd = new Date(safeStart.getTime() + 60 * 60_000);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AirNest//DailyShieldDemo//EN',
    'BEGIN:VEVENT',
    'UID:airnest-demo-kids-practice@local',
    `DTSTAMP:${formatIcalUtcTimestamp(new Date())}`,
    `DTSTART:${formatIcalUtcTimestamp(clashStart)}`,
    `DTEND:${formatIcalUtcTimestamp(clashEnd)}`,
    'SUMMARY:Kids Outdoor Sports Practice',
    'LOCATION:Society Ground',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:airnest-demo-indoor-reading@local',
    `DTSTAMP:${formatIcalUtcTimestamp(new Date())}`,
    `DTSTART:${formatIcalUtcTimestamp(safeStart)}`,
    `DTEND:${formatIcalUtcTimestamp(safeEnd)}`,
    'SUMMARY:Indoor Story & Art Hour',
    'LOCATION:Community Room',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function analyzeIcsForAirClashes(
  icsText: string,
  snapshot: AirSnapshot,
  locale: Locale = 'en',
  referenceNow = new Date(),
): CalendarShieldResult {
  const hourly48h = snapshot.hourly.slice(0, CALENDAR_SHIELD_CONFIG.LOOKAHEAD_HOURS);
  const earliestForecastMs = hourly48h[0] ? new Date(hourly48h[0].time).getTime() : referenceNow.getTime();
  const windowStartMs = Math.min(referenceNow.getTime(), earliestForecastMs) - 3600_000;
  const windowEndMs = referenceNow.getTime() + CALENDAR_SHIELD_CONFIG.LOOKAHEAD_HOURS * 3600_000;

  let events: CalendarEventLite[] = [];
  try {
    const jcal = ICAL.parse(icsText);
    const comp = new ICAL.Component(jcal);
    const vevents = comp.getAllSubcomponents('vevent');
    events = vevents
      .map((vevent, idx) => {
        const ev = new ICAL.Event(vevent);
        const start = ev.startDate?.toJSDate();
        const end = ev.endDate?.toJSDate() ?? (start ? new Date(start.getTime() + 3600_000) : null);
        if (!start || !end || Number.isNaN(start.getTime())) return null;
        return {
          uid: ev.uid || `event-${idx}`,
          summary: (ev.summary || 'Untitled Event').trim(),
          location: (ev.location || '').trim(),
          startIso: start.toISOString(),
          endIso: end.toISOString(),
        };
      })
      .filter((item): item is CalendarEventLite => item !== null);
  } catch {
    return {
      totalParsed: 0,
      next48hCount: 0,
      clashes: [],
      safeEvents: [],
      parentsGroupMessage: '',
      error: 'Could not read this .ics file. Please check that it is a valid iCalendar (.ics) export.',
    };
  }

  const upcoming48h = events.filter((ev) => {
    const s = new Date(ev.startIso).getTime();
    const e = new Date(ev.endIso).getTime();
    return e >= windowStartMs && s <= windowEndMs;
  });

  const clashes: CalendarClashItem[] = [];
  const safeEvents: CalendarEventLite[] = [];

  for (const ev of upcoming48h) {
    const evStartMs = new Date(ev.startIso).getTime();
    const evEndMs = new Date(ev.endIso).getTime();

    const overlapping = hourly48h.filter((pt) => {
      const slotStart = new Date(pt.time).getTime();
      const slotEnd = slotStart + 3600_000;
      return slotStart < evEndMs && slotEnd > evStartMs;
    });

    const slotsToCheck =
      overlapping.length > 0
        ? overlapping
        : hourly48h.length > 0
          ? [
              hourly48h.reduce((closest, pt) =>
                Math.abs(new Date(pt.time).getTime() - evStartMs) <
                Math.abs(new Date(closest.time).getTime() - evStartMs)
                  ? pt
                  : closest,
              ),
            ]
          : [];

    if (slotsToCheck.length === 0) {
      safeEvents.push(ev);
      continue;
    }

    const worstSlot = slotsToCheck.reduce((w, pt) => (pt.usAqi > w.usAqi ? pt : w), slotsToCheck[0]);
    const peakAqi = Math.round(worstSlot.usAqi);
    const peakPm25 = Math.round(worstSlot.pm25);

    if (peakAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION) {
      const severity = peakAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO ? 'nogo' : 'caution';
      const better = findBestDaytimeSlot(hourly48h, peakAqi);
      const timeRange = formatSlotRange(new Date(ev.startIso), new Date(ev.endIso));

      const parentsMessage =
        locale === 'hi'
          ? `अभिभावकों के लिए सूचना (${snapshot.location.name}): "${ev.summary}" (${timeRange}) के समय पूर्वानुमानित AQI ~${peakAqi} (PM2.5 ~${peakPm25} µg/m³) है, जो बच्चों की सीमा (${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION}) से अधिक है। क्या हम इसे ${better.label} (~${better.aqi} AQI) पर या घर के अंदर रख सकते हैं?`
          : locale === 'hinglish'
            ? `Parents group note (${snapshot.location.name}): "${ev.summary}" (${timeRange}) ke time forecast AQI ~${peakAqi} hai (kids limit ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION} se upar). Kya hum isko ${better.label} (~${better.aqi} AQI) par ya indoor shift kar sakte hain?`
            : `Parents group note (${snapshot.location.name}): "${ev.summary}" (${timeRange}) overlaps forecast AQI ~${peakAqi} (PM2.5 ~${peakPm25} µg/m³), above kids threshold (${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION}). Cleaner slot: ${better.label} (~${better.aqi} AQI) or indoor option.`;

      clashes.push({
        event: ev,
        peakAqi,
        peakPm25,
        severity,
        betterSlotLabel: better.label,
        betterSlotAqi: better.aqi,
        parentsMessage,
      });
    } else {
      safeEvents.push(ev);
    }
  }

  const parentsGroupMessage = clashes.map((c) => c.parentsMessage).join('\n\n');

  return {
    totalParsed: events.length,
    next48hCount: upcoming48h.length,
    clashes,
    safeEvents,
    parentsGroupMessage,
    error: null,
  };
}
