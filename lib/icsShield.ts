import ICAL from 'ical.js';
import type { HourlyForecastPoint } from './schema';

export interface ParsedCalendarEvent {
  id: string;
  summary: string;
  location?: string;
  startIso: string;
  endIso: string;
  isOutdoorLikely: boolean;
}

export interface CalendarClash {
  event: ParsedCalendarEvent;
  forecastAqi: number;
  forecastPm25: number;
  severity: 'High' | 'Moderate';
  reason: string;
  suggestedAction: string;
  suggestedTimeLabel: string;
  doseReductionPct: number;
}

export interface CalendarShieldReport {
  totalScannedEvents: number;
  clashes: CalendarClash[];
  whatsappDraft: string;
  notificationAdvice: string;
}

const OUTDOOR_KEYWORDS =
  /school|run|cricket|football|soccer|walk|park|jog|cycle|bike|practice|pt|assembly|commute|pickup|drop|market|errand|outdoor|play|sport/i;

function formatIcsDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

export function buildSampleFamilyIcs(): string {
  const now = new Date();
  const tomorrowMorning = new Date(now.getTime() + 18 * 3600 * 1000);
  tomorrowMorning.setHours(7, 30, 0, 0);
  if (tomorrowMorning.getTime() < now.getTime()) {
    tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  }
  const schoolEnd = new Date(tomorrowMorning.getTime() + 45 * 60 * 1000);

  const cricketStart = new Date(tomorrowMorning);
  cricketStart.setHours(17, 0, 0, 0);
  const cricketEnd = new Date(cricketStart.getTime() + 75 * 60 * 1000);

  const eveningErrand = new Date(tomorrowMorning);
  eveningErrand.setHours(20, 0, 0, 0);
  const errandEnd = new Date(eveningErrand.getTime() + 45 * 60 * 1000);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AirNest//CalendarAutoShield//EN',
    'BEGIN:VEVENT',
    'UID:airnest-sample-1',
    `DTSTART:${formatIcsDateTime(tomorrowMorning)}`,
    `DTEND:${formatIcsDateTime(schoolEnd)}`,
    'SUMMARY:Morning School Run',
    'LOCATION:Main Gate Road',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:airnest-sample-2',
    `DTSTART:${formatIcsDateTime(cricketStart)}`,
    `DTEND:${formatIcsDateTime(cricketEnd)}`,
    'SUMMARY:Kids Outdoor Cricket Practice',
    'LOCATION:Sector Park Ground',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:airnest-sample-3',
    `DTSTART:${formatIcsDateTime(eveningErrand)}`,
    `DTEND:${formatIcsDateTime(errandEnd)}`,
    'SUMMARY:Evening Grocery & Park Walk',
    'LOCATION:Local Market',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function parseIcsCalendarOnDevice(icsText: string): ParsedCalendarEvent[] {
  const parsed = ICAL.parse(icsText);
  const comp = new ICAL.Component(parsed);
  const vevents = comp.getAllSubcomponents('vevent');

  const nowMs = Date.now() - 3600 * 1000;
  const maxMs = Date.now() + 48 * 3600 * 1000;
  const events: ParsedCalendarEvent[] = [];

  for (let i = 0; i < vevents.length; i++) {
    const ev = new ICAL.Event(vevents[i]);
    if (!ev.startDate) continue;
    const startDate = ev.startDate.toJSDate();
    const endDate = ev.endDate ? ev.endDate.toJSDate() : new Date(startDate.getTime() + 3600_000);
    const ms = startDate.getTime();
    if (ms < nowMs || ms > maxMs) continue;

    const summary = ev.summary || 'Scheduled Event';
    const location = ev.location || undefined;
    const isOutdoorLikely = OUTDOOR_KEYWORDS.test(`${summary} ${location ?? ''}`);

    events.push({
      id: ev.uid || `ev-${i}`,
      summary,
      location,
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
      isOutdoorLikely,
    });
  }

  return events.sort((a, b) => a.startIso.localeCompare(b.startIso));
}

export function analyzeCalendarClashes(
  icsText: string,
  hourly: HourlyForecastPoint[],
  cityName: string,
): CalendarShieldReport {
  const events = parseIcsCalendarOnDevice(icsText);
  const clashes: CalendarClash[] = [];

  for (const ev of events) {
    const evMs = new Date(ev.startIso).getTime();
    // Match closest hourly forecast point
    const closest =
      hourly.reduce<HourlyForecastPoint | null>((best, pt) => {
        if (!best) return pt;
        return Math.abs(new Date(pt.time).getTime() - evMs) <
          Math.abs(new Date(best.time).getTime() - evMs)
          ? pt
          : best;
      }, null) ?? hourly[0];

    if (!closest) continue;

    const thresholdAqi = ev.isOutdoorLikely ? 110 : 185;
    if (closest.usAqi < thresholdAqi) continue;

    // Look within +/- 6 hours (or daytime) for the lowest PM2.5 alternative
    const sameDayCandidates = hourly.filter((pt) => {
      const diffHrs = Math.abs(new Date(pt.time).getTime() - evMs) / 3600_000;
      const hr = new Date(pt.time).getHours();
      return diffHrs <= 8 && hr >= 8 && hr <= 19;
    });
    const pool = sameDayCandidates.length > 0 ? sameDayCandidates : hourly.slice(0, 24);
    const bestAlt = [...pool].sort((a, b) => a.pm25 - b.pm25)[0] ?? closest;

    const doseReductionPct =
      closest.pm25 > bestAlt.pm25
        ? Math.max(15, Math.round(((closest.pm25 - bestAlt.pm25) / closest.pm25) * 100))
        : 65;

    const altTime = new Date(bestAlt.time).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });

    const isSchool = /school/i.test(ev.summary);
    const isSport = /cricket|football|run|practice|walk|play|park/i.test(ev.summary);

    const suggestedAction = isSchool
      ? `Leave 30–60 min later if possible, or travel with closed windows + child KF94/N95 mask.`
      : isSport
        ? `Move indoors or shift to ${altTime} (${Math.round(bestAlt.pm25)} µg/m³) when air clears up.`
        : `Shift to ${altTime} (${Math.round(bestAlt.pm25)} µg/m³) or wear a tight N95 mask.`;

    clashes.push({
      event: ev,
      forecastAqi: closest.usAqi,
      forecastPm25: closest.pm25,
      severity: closest.usAqi >= 200 ? 'High' : 'Moderate',
      reason: `Expected US AQI ${closest.usAqi} (PM2.5 ${closest.pm25} µg/m³) overlaps with ${ev.isOutdoorLikely ? 'outdoor time or road travel' : 'evening smog peak'}.`,
      suggestedAction,
      suggestedTimeLabel: altTime,
      doseReductionPct,
    });
  }

  const firstClash = clashes[0];
  const notificationAdvice = firstClash
    ? `AirNest Calendar Shield: "${firstClash.event.summary}" hits AQI ${firstClash.forecastAqi}. ${firstClash.suggestedAction}`
    : `Next 48 hours look clear for your ${events.length} scheduled events in ${cityName}.`;

  const whatsappDraft =
    clashes.length > 0
      ? [
          `👋 Hi Parents/Group — quick air-safety check for *${cityName}* over the next 48h:`,
          ...clashes.slice(0, 3).map((c) => {
            const when = new Date(c.event.startIso).toLocaleString([], {
              weekday: 'short',
              hour: 'numeric',
              minute: '2-digit',
            });
            return `• *${c.event.summary}* (${when}): Forecast AQI ${c.forecastAqi} (PM2.5 ${c.forecastPm25} µg/m³). Suggest shifting to *${c.suggestedTimeLabel}* or moving indoors / wearing fitted KF94/N95.`;
          }),
          `Shared from AirNest Calendar Auto-Shield (100% local, zero tracking).`,
        ].join('\n')
      : `Good news for ${cityName}: No severe air quality clashes flagged for your upcoming events over the next 48 hours.`;

  return {
    totalScannedEvents: events.length,
    clashes,
    whatsappDraft,
    notificationAdvice,
  };
}
