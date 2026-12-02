import type { HourlyForecastPoint } from './schema';
import { formatCityTime, getCityHour } from './skyTime';

export type DoseAgeGroup = 'child' | 'adult' | 'elderly';
export type DoseActivity = 'sleeping' | 'sitting' | 'walking' | 'cycling' | 'playing';
export type MaskType = 'none' | 'cloth' | 'surgical' | 'n95';
export type MaskFitQuality = 'loose' | 'standard' | 'snug';

export interface FamilyDoseMember {
  id: string;
  name: string;
  ageGroup: DoseAgeGroup;
  weightKg: number;
  indoorHours: number;
  outdoorHours: number;
  outdoorActivity: DoseActivity;
  indoorActivity: DoseActivity;
  maskType: MaskType;
  maskFit: MaskFitQuality;
  roomId: string;
}

/**
 * Approximate minute ventilation / breathing rates (m³/h) by age group and activity.
 * Derived from US EPA Exposure Factors Handbook age-adjusted inhalation rates (estimates).
 */
export const BREATHING_RATES_M3_PER_HR: Record<DoseAgeGroup, Record<DoseActivity, number>> = {
  child: {
    sleeping: 0.26,
    sitting: 0.38,
    walking: 0.85,
    cycling: 1.45,
    playing: 1.85,
  },
  adult: {
    sleeping: 0.38,
    sitting: 0.54,
    walking: 1.2,
    cycling: 2.1,
    playing: 2.65,
  },
  elderly: {
    sleeping: 0.34,
    sitting: 0.48,
    walking: 1.02,
    cycling: 1.65,
    playing: 1.9,
  },
};

export function getMaskTransmissionFactor(
  maskType: MaskType,
  fitQuality: MaskFitQuality,
): { transmission: number; efficiencyLabel: string; fitCaveat: string } {
  if (maskType === 'none') {
    return {
      transmission: 1,
      efficiencyLabel: '0% (No mask)',
      fitCaveat: 'Unmasked breathing inhales full ambient outdoor PM2.5.',
    };
  }
  if (maskType === 'cloth') {
    return {
      transmission: 0.78,
      efficiencyLabel: '~22% est.',
      fitCaveat: 'Regular cloth lets most tiny 2.5 µm smoke particles pass straight through.',
    };
  }
  if (maskType === 'surgical') {
    return {
      transmission: 0.55,
      efficiencyLabel: '~45% est.',
      fitCaveat: 'Loose gaps near the cheeks let smog sneak in unless you knot the ear loops.',
    };
  }
  // N95 / FFP2 / KF94 — real-world efficiency depends heavily on facial seal
  if (fitQuality === 'snug') {
    return {
      transmission: 0.08,
      efficiencyLabel: '~92% (Tight fit)',
      fitCaveat: 'Works best when the nose clip is pinched tight with zero side gaps.',
    };
  }
  if (fitQuality === 'standard') {
    return {
      transmission: 0.14,
      efficiencyLabel: '~86% (Normal fit)',
      fitCaveat: 'Small nose or cheek gaps drop real-world filtering from 95% to ~86%.',
    };
  }
  return {
    transmission: 0.3,
    efficiencyLabel: '~70% (Loose fit)',
    fitCaveat: 'Loose straps cut N95 safety sharply—press the nose clip snugly.',
  };
}

/**
 * Pure inhaled dose formula:
 * Dose (µg) = PM2.5 (µg/m³) × breathingRate (m³/h) × hoursSpent × maskTransmission
 */
export function calculateActivityDoseUg(params: {
  pm25UgM3: number;
  ageGroup: DoseAgeGroup;
  activity: DoseActivity;
  hours: number;
  maskType?: MaskType;
  maskFit?: MaskFitQuality;
}): number {
  const { pm25UgM3, ageGroup, activity, hours, maskType = 'none', maskFit = 'standard' } = params;

  const rate = BREATHING_RATES_M3_PER_HR[ageGroup][activity];
  const { transmission } = getMaskTransmissionFactor(maskType, maskFit);
  const raw = Math.max(0, pm25UgM3) * rate * Math.max(0, hours) * transmission;
  return Math.round(raw * 10) / 10;
}

export interface MemberDoseBreakdown {
  member: FamilyDoseMember;
  indoorPm25: number;
  outdoorPm25: number;
  indoorDoseUg: number;
  outdoorDoseUg: number;
  unmaskedOutdoorDoseUg: number;
  maskSavedUg: number;
  totalDoseUg: number;
  dosePerKg: number;
  whoReferenceDoseUg: number;
  ratioToWho: number;
  status: 'Safe' | 'Elevated' | 'High';
}

export function calculateMemberDailyDose(params: {
  member: FamilyDoseMember;
  indoorPm25: number;
  outdoorPm25: number;
}): MemberDoseBreakdown {
  const { member, indoorPm25, outdoorPm25 } = params;

  // Split indoor hours realistically into ~8h sleeping + remaining sitting/indoor activity
  const sleepHours = Math.min(8, member.indoorHours * 0.42);
  const awakeIndoorHours = Math.max(0, member.indoorHours - sleepHours);

  const sleepDose = calculateActivityDoseUg({
    pm25UgM3: indoorPm25,
    ageGroup: member.ageGroup,
    activity: 'sleeping',
    hours: sleepHours,
  });
  const awakeIndoorDose = calculateActivityDoseUg({
    pm25UgM3: indoorPm25,
    ageGroup: member.ageGroup,
    activity: member.indoorActivity,
    hours: awakeIndoorHours,
  });
  const indoorDoseUg = Math.round((sleepDose + awakeIndoorDose) * 10) / 10;

  const outdoorDoseUg = calculateActivityDoseUg({
    pm25UgM3: outdoorPm25,
    ageGroup: member.ageGroup,
    activity: member.outdoorActivity,
    hours: member.outdoorHours,
    maskType: member.maskType,
    maskFit: member.maskFit,
  });

  const unmaskedOutdoorDoseUg = calculateActivityDoseUg({
    pm25UgM3: outdoorPm25,
    ageGroup: member.ageGroup,
    activity: member.outdoorActivity,
    hours: member.outdoorHours,
    maskType: 'none',
  });

  const maskSavedUg = Math.max(0, Math.round((unmaskedOutdoorDoseUg - outdoorDoseUg) * 10) / 10);
  const totalDoseUg = Math.round((indoorDoseUg + outdoorDoseUg) * 10) / 10;
  const dosePerKg = Math.round((totalDoseUg / Math.max(8, member.weightKg)) * 100) / 100;

  // WHO 24h benchmark (15 µg/m³ across rest/light daily rate)
  const whoReferenceDoseUg =
    Math.round(
      15 *
        (sleepHours * BREATHING_RATES_M3_PER_HR[member.ageGroup].sleeping +
          (awakeIndoorHours + member.outdoorHours) *
            BREATHING_RATES_M3_PER_HR[member.ageGroup].sitting) *
        10,
    ) / 10;
  const ratioToWho =
    whoReferenceDoseUg > 0 ? Math.round((totalDoseUg / whoReferenceDoseUg) * 10) / 10 : 1;
  const status: MemberDoseBreakdown['status'] =
    ratioToWho <= 1.2 ? 'Safe' : ratioToWho <= 2.4 ? 'Elevated' : 'High';

  return {
    member,
    indoorPm25,
    outdoorPm25,
    indoorDoseUg,
    outdoorDoseUg,
    unmaskedOutdoorDoseUg,
    maskSavedUg,
    totalDoseUg,
    dosePerKg,
    whoReferenceDoseUg,
    ratioToWho,
    status,
  };
}

export function buildDoseComparisonSentence(breakdowns: MemberDoseBreakdown[]): string {
  const child = breakdowns.find((b) => b.member.ageGroup === 'child');
  const adult = breakdowns.find((b) => b.member.ageGroup === 'adult');

  if (child && adult && adult.indoorDoseUg > 0) {
    const oneHrPlayDose = calculateActivityDoseUg({
      pm25UgM3: child.outdoorPm25,
      ageGroup: 'child',
      activity: 'playing',
      hours: 1,
      maskType: child.member.maskType,
      maskFit: child.member.maskFit,
    });
    const afternoonSitDose = calculateActivityDoseUg({
      pm25UgM3: adult.indoorPm25,
      ageGroup: 'adult',
      activity: 'sitting',
      hours: 4,
    });
    if (afternoonSitDose > 0) {
      const ratio = Math.round((oneHrPlayDose / afternoonSitDose) * 10) / 10;
      if (ratio >= 1.2) {
        return `${child.member.name}'s 1 hour of outdoor ${child.member.outdoorActivity} ≈ ${ratio}× the PM2.5 dose ${adult.member.name} gets sitting indoors all afternoon (and ${child.dosePerKg} vs ${adult.dosePerKg} µg/kg body weight).`;
      }
    }
  }

  const highest = [...breakdowns].sort((a, b) => b.dosePerKg - a.dosePerKg)[0];
  if (highest) {
    return `${highest.member.name} carries the highest per-kg exposure today at ${highest.dosePerKg} µg/kg (${highest.totalDoseUg} µg est. total inhaled).`;
  }
  return 'Inhaled dose reflects both PM2.5 concentration and activity breathing rate.';
}

export interface PlayWindowSuggestion {
  bestHourIso: string;
  bestTimeLabel: string;
  worstTimeLabel: string;
  bestDoseUgPerHr: number;
  worstDoseUgPerHr: number;
  savingsPct: number;
  pm25AtBest: number;
}

export function findLowestDosePlayWindow(
  hourly: HourlyForecastPoint[],
  ageGroup: DoseAgeGroup = 'child',
  activity: DoseActivity = 'playing',
  utcOffsetSeconds = 0,
): PlayWindowSuggestion | null {
  const slice = hourly.slice(0, 24);
  if (slice.length === 0) return null;

  // Prefer daytime playable hours (06:00 to 20:00) when available
  const daytime = slice.filter((h) => {
    const hour = getCityHour(h.time, utcOffsetSeconds);
    return hour !== null && hour >= 6 && hour <= 20;
  });
  const candidates = daytime.length >= 3 ? daytime : slice;

  const sorted = [...candidates].sort((a, b) => a.pm25 - b.pm25);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const bestDose = calculateActivityDoseUg({
    pm25UgM3: best.pm25,
    ageGroup,
    activity,
    hours: 1,
  });
  const worstDose = calculateActivityDoseUg({
    pm25UgM3: worst.pm25,
    ageGroup,
    activity,
    hours: 1,
  });
  const savingsPct = worstDose > 0 ? Math.round(((worstDose - bestDose) / worstDose) * 100) : 0;

  const fmt = (iso: string) => formatCityTime(iso, utcOffsetSeconds);

  return {
    bestHourIso: best.time,
    bestTimeLabel: fmt(best.time),
    worstTimeLabel: fmt(worst.time),
    bestDoseUgPerHr: bestDose,
    worstDoseUgPerHr: worstDose,
    savingsPct,
    pm25AtBest: best.pm25,
  };
}
