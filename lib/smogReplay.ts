import { openDB } from 'idb';
import { pm25ToCigarettes } from './aqiMath';

export interface DailyExposureLog {
  date: string; // YYYY-MM-DD
  outdoorPm25: number;
  actualDoseUg: number;
  planDoseUg: number;
  co2SavedKg: number;
  moneySavedInr: number;
  winNote: string;
}

export interface SmogReplaySummary {
  days: number;
  timeline: DailyExposureLog[];
  totalActualDoseUg: number;
  totalPlanDoseUg: number;
  potentialExtraSavingsUg: number;
  actualAvoidedVsUnmitigatedUg: number;
  cigEqDifference: number;
  co2SavedKg: number;
  moneySavedInr: number;
  biggestSingleWin: {
    date: string;
    note: string;
    doseSavedUg: number;
  };
}

const DB_NAME = 'airnest_logs_db';
const STORE_NAME = 'daily_logs';

async function getLogsDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'date' });
      }
    },
  });
}

export async function saveDailyLogsToIdb(logs: DailyExposureLog[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await getLogsDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    for (const log of logs) {
      await tx.store.put(log);
    }
    await tx.done;
    db.close();
  } catch {
    // ignore storage errors
  }
}

export async function loadDailyLogsFromIdb(): Promise<DailyExposureLog[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const db = await getLogsDb();
    const all = (await db.getAll(STORE_NAME)) as DailyExposureLog[];
    db.close();
    return all.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export function buildBaselineLogs(
  baseOutdoorPm25: number,
  days = 30,
  historicalDailyPm?: number[],
): DailyExposureLog[] {
  const safeBase = Math.max(18, baseOutdoorPm25);
  const logs: DailyExposureLog[] = [];
  const today = new Date();

  const winNotes = [
    'Sealed bedroom door gap & skipped evening run',
    'Switched morning commute to closed transit + N95',
    'Ran bedroom filtration overnight & wet-mopped',
    'Shifted kids’ play to 2 PM midday dispersion dip',
    'Kept windows latched during evening inversion peak',
    'Cooked with exhaust fan + zero incense/coils',
  ];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);

    const histVal = historicalDailyPm?.[days - 1 - i];
    const outdoorPm =
      typeof histVal === 'number' && histVal > 0
        ? Math.round(histVal * 10) / 10
        : Math.max(
            16,
            Math.round((safeBase * (0.76 + Math.sin(i * 0.55) * 0.22 + ((i % 4) - 1.5) * 0.05)) * 10) /
              10,
          );

    // Adult typical ~11 m3/day * outdoor baseline infiltration (~0.72)
    const unmitigatedDose = outdoorPm * 0.72 * 11;
    // Partial habit adherence on "What you did" (e.g. 22% to 44% saved on better days)
    const actualAdherence = 0.22 + ((i * 7) % 5) * 0.055;
    const actualDoseUg = Math.round(unmitigatedDose * (1 - actualAdherence));
    // Full plan adherence (purifier + timed ventilation + N95 commute = ~58% drop)
    const planDoseUg = Math.round(unmitigatedDose * 0.42);

    const co2SavedKg = Math.round((0.8 + (i % 3) * 0.7) * 10) / 10;
    const moneySavedInr = 45 + (i % 4) * 35;

    logs.push({
      date: dateStr,
      outdoorPm25: outdoorPm,
      actualDoseUg,
      planDoseUg,
      co2SavedKg,
      moneySavedInr,
      winNote: winNotes[i % winNotes.length],
    });
  }

  return logs;
}

export async function fetchHistoricalDailyPm25(
  lat: number,
  lon: number,
  days = 30,
): Promise<number[] | undefined> {
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&hourly=pm2_5&past_days=${days}&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      hourly?: { time?: string[]; pm2_5?: Array<number | null> };
    };
    const times = json?.hourly?.time ?? [];
    const vals = json?.hourly?.pm2_5 ?? [];
    if (times.length === 0) return undefined;

    const byDay = new Map<string, number[]>();
    for (let i = 0; i < times.length; i++) {
      const v = vals[i];
      if (typeof v !== 'number') continue;
      const day = times[i].slice(0, 10);
      const arr = byDay.get(day) ?? [];
      arr.push(v);
      byDay.set(day, arr);
    }
    const dailyMeans = Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-days)
      .map(([, list]) => list.reduce((s, x) => s + x, 0) / list.length);

    return dailyMeans.length >= 7 ? dailyMeans : undefined;
  } catch {
    return undefined;
  }
}

export function summarizeSmogReplay(
  logs: DailyExposureLog[],
  daysWindow: 7 | 30,
): SmogReplaySummary {
  const slice = logs.slice(-daysWindow);
  if (slice.length === 0) {
    return {
      days: daysWindow,
      timeline: [],
      totalActualDoseUg: 0,
      totalPlanDoseUg: 0,
      potentialExtraSavingsUg: 0,
      actualAvoidedVsUnmitigatedUg: 0,
      cigEqDifference: 0,
      co2SavedKg: 0,
      moneySavedInr: 0,
      biggestSingleWin: {
        date: new Date().toISOString().slice(0, 10),
        note: 'Log your first daily clean-air habit to start tracking wins!',
        doseSavedUg: 0,
      },
    };
  }

  let totalActual = 0;
  let totalPlan = 0;
  let totalUnmitigated = 0;
  let totalCo2 = 0;
  let totalMoney = 0;
  let bestWin = {
    date: slice[0].date,
    note: slice[0].winNote,
    doseSavedUg: 0,
  };

  for (const item of slice) {
    const unmitigated = Math.round(item.outdoorPm25 * 0.72 * 11);
    totalActual += item.actualDoseUg;
    totalPlan += item.planDoseUg;
    totalUnmitigated += unmitigated;
    totalCo2 += item.co2SavedKg;
    totalMoney += item.moneySavedInr;

    const savedOnDay = Math.max(0, unmitigated - item.actualDoseUg);
    if (savedOnDay >= bestWin.doseSavedUg) {
      bestWin = {
        date: item.date,
        note: item.winNote,
        doseSavedUg: savedOnDay,
      };
    }
  }

  const potentialExtraSavingsUg = Math.max(0, Math.round(totalActual - totalPlan));
  const actualAvoidedVsUnmitigatedUg = Math.max(0, Math.round(totalUnmitigated - totalActual));
  // Convert total dose gap (µg across ~11 m³/day) to equivalent daily avg µg/m³ for Berkeley Earth cig-eq
  const avgDailyGapPm = potentialExtraSavingsUg / (slice.length * 11);
  const cigEqDifference = Math.round(pm25ToCigarettes(avgDailyGapPm, 24) * slice.length * 10) / 10;

  return {
    days: slice.length,
    timeline: slice,
    totalActualDoseUg: Math.round(totalActual),
    totalPlanDoseUg: Math.round(totalPlan),
    potentialExtraSavingsUg,
    actualAvoidedVsUnmitigatedUg,
    cigEqDifference,
    co2SavedKg: Math.round(totalCo2 * 10) / 10,
    moneySavedInr: Math.round(totalMoney),
    biggestSingleWin: bestWin,
  };
}
