import type { AqiTier, InversionLevel, UserProfile } from './schema';

/**
 * Convert PM2.5 concentration (µg/m³) to US EPA AQI (2024 updated breakpoints).
 */
export function pm25ToUsAqi(pm25: number): number {
  const c = Math.max(0, Math.round(pm25 * 10) / 10);
  const breakpoints: Array<[number, number, number, number]> = [
    [0.0, 9.0, 0, 50],
    [9.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 125.4, 151, 200],
    [125.5, 225.4, 201, 300],
    [225.5, 325.4, 301, 400],
    [325.5, 500.4, 401, 500],
  ];

  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (c <= cHigh) {
      const aqi = ((iHigh - iLow) / (cHigh - cLow)) * (c - cLow) + iLow;
      return Math.round(aqi);
    }
  }
  return 500;
}

/**
 * Map US AQI to AirNest's four atmospheric theme tiers.
 */
export function getAqiTier(usAqi: number): AqiTier {
  if (usAqi <= 50) return 'good';
  if (usAqi <= 100) return 'moderate';
  if (usAqi <= 200) return 'unhealthy';
  return 'hazardous';
}

export interface AqiMeta {
  tier: AqiTier;
  category: string;
  shortLabel: string;
  advisory: string;
  outdoorPlayStatus: 'GO' | 'CAUTION' | 'NO-GO';
  openWindowsStatus: 'OPEN' | 'BRIEF' | 'SEAL';
}

export function getAqiMeta(usAqi: number): AqiMeta {
  if (usAqi <= 50) {
    return {
      tier: 'good',
      category: 'Good',
      shortLabel: 'Fresh Air',
      advisory: 'Air is clean. Great for outdoor play, exercise, and opening windows.',
      outdoorPlayStatus: 'GO',
      openWindowsStatus: 'OPEN',
    };
  }
  if (usAqi <= 100) {
    return {
      tier: 'moderate',
      category: 'Moderate',
      shortLabel: 'Light Haze',
      advisory: 'Fair air for most people; kids and asthma patients should watch busy hours.',
      outdoorPlayStatus: 'GO',
      openWindowsStatus: 'BRIEF',
    };
  }
  if (usAqi <= 150) {
    return {
      tier: 'unhealthy',
      category: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Alert',
      advisory: 'Do hard exercise indoors; wear an N95 mask near heavy road traffic.',
      outdoorPlayStatus: 'CAUTION',
      openWindowsStatus: 'BRIEF',
    };
  }
  if (usAqi <= 200) {
    return {
      tier: 'unhealthy',
      category: 'Unhealthy',
      shortLabel: 'Smog Haze',
      advisory: 'Cut down outdoor time. Open windows only when the afternoon breeze picks up.',
      outdoorPlayStatus: 'NO-GO',
      openWindowsStatus: 'SEAL',
    };
  }
  if (usAqi <= 300) {
    return {
      tier: 'hazardous',
      category: 'Very Unhealthy',
      shortLabel: 'Thick Smog',
      advisory: 'Stay indoors with clean air running; wear a tight N95/FFP2 mask outside.',
      outdoorPlayStatus: 'NO-GO',
      openWindowsStatus: 'SEAL',
    };
  }
  return {
    tier: 'hazardous',
    category: 'Hazardous',
    shortLabel: 'Severe Smog',
    advisory: 'Very heavy smog today. Seal door gaps, run an indoor filter, and avoid outdoor exercise.',
    outdoorPlayStatus: 'NO-GO',
    openWindowsStatus: 'SEAL',
  };
}

/**
 * Berkeley Earth rule-of-thumb approximation:
 * ~22 µg/m³ of PM2.5 over 24 hours ≈ 1 cigarette worth of particulate health burden.
 * Clearly labeled in UI as an educational approximation, not a literal equivalence.
 */
export function pm25ToCigarettes(pm25: number, hours = 24): number {
  const safePm = Math.max(0, pm25);
  const safeHours = Math.max(0, hours);
  const raw = (safePm / 22) * (safeHours / 24);
  return Math.round(raw * 10) / 10;
}

export interface InversionAssessment {
  level: InversionLevel;
  score: number;
  reason: string;
}

/**
 * Assess atmospheric thermal inversion trapping risk using planetary boundary-layer height,
 * surface wind speed, and ambient air temperature.
 */
export function calculateInversionRisk(params: {
  boundaryLayerHeight: number;
  windSpeed: number;
  temperature: number;
  hourLocal?: number;
}): InversionAssessment {
  const { boundaryLayerHeight, windSpeed, temperature, hourLocal = 8 } = params;
  let score = 0;

  if (boundaryLayerHeight < 180) score += 48;
  else if (boundaryLayerHeight < 350) score += 34;
  else if (boundaryLayerHeight < 600) score += 18;
  else score += 5;

  if (windSpeed < 5) score += 32;
  else if (windSpeed < 10) score += 20;
  else if (windSpeed < 16) score += 8;

  if (temperature < 14) score += 12;
  else if (temperature < 20) score += 6;

  if (hourLocal >= 20 || hourLocal <= 8) score += 8;

  const clamped = Math.min(100, score);

  if (clamped >= 75) {
    return {
      level: 'Severe',
      score: clamped,
      reason: `Low ${Math.round(boundaryLayerHeight)} m cool-air lid + calm ${windSpeed.toFixed(1)} km/h wind are trapping smoke near the street.`,
    };
  }
  if (clamped >= 52) {
    return {
      level: 'High',
      score: clamped,
      reason: `Low ${Math.round(boundaryLayerHeight)} m air lid holds smoke close to the ground, so smog builds up fast after dusk.`,
    };
  }
  if (clamped >= 30) {
    return {
      level: 'Moderate',
      score: clamped,
      reason: `Light ${windSpeed.toFixed(1)} km/h wind; afternoon sunshine should help lift trapped haze.`,
    };
  }
  return {
    level: 'Low',
    score: clamped,
    reason: `Open ${Math.round(boundaryLayerHeight)} m air height and ${windSpeed.toFixed(1)} km/h breeze help clear out smoke.`,
  };
}

export interface VulnerabilityResult {
  score: number;
  level: 'Low' | 'Moderate' | 'Elevated' | 'High';
  factors: Array<{ label: string; points: number }>;
}

/**
 * Compute Personal Vulnerability Score (0-100) from household profile.
 */
export function calculateVulnerabilityScore(profile: UserProfile): VulnerabilityResult {
  const factors: Array<{ label: string; points: number }> = [];
  let score = 15; // urban baseline

  if (profile.members.includes('asthma')) {
    score += 22;
    factors.push({ label: 'Asthma / breathing trouble', points: 22 });
  }
  if (profile.members.includes('pregnant')) {
    score += 15;
    factors.push({ label: 'Pregnancy extra care', points: 15 });
  }
  if (profile.members.includes('elderly')) {
    score += 14;
    factors.push({ label: 'Elderly family member (65+)', points: 14 });
  }
  if (profile.members.includes('kids')) {
    score += 13;
    factors.push({ label: 'Kids (breathe faster)', points: 13 });
  }
  if (profile.members.includes('pets')) {
    score += 4;
    factors.push({ label: 'Pets near floor dust', points: 4 });
  }

  if (profile.cookingFuel === 'biomass') {
    score += 16;
    factors.push({ label: 'Wood / chulha cooking smoke', points: 16 });
  } else if (profile.cookingFuel === 'lpg') {
    score += 5;
    factors.push({ label: 'Gas stove indoor fumes', points: 5 });
  }

  if (['walk', 'bike', 'two-wheeler'].includes(profile.commuteMode)) {
    score += 12;
    factors.push({ label: 'Open-road daily travel', points: 12 });
  } else if (profile.commuteMode === 'bus') {
    score += 6;
    factors.push({ label: 'Busy road bus travel', points: 6 });
  }

  if (profile.devices.includes('none') || !profile.devices.includes('purifier')) {
    score += 10;
    factors.push({ label: 'No indoor air filter yet', points: 10 });
  }

  if (profile.homeType === 'independent') {
    score += 4;
    factors.push({ label: 'Ground-floor road dust', points: 4 });
  }

  const finalScore = Math.min(100, Math.max(10, score));
  const level =
    finalScore >= 75
      ? 'High'
      : finalScore >= 52
        ? 'Elevated'
        : finalScore >= 32
          ? 'Moderate'
          : 'Low';

  return { score: finalScore, level, factors };
}

export function getDominantPollutant(vals: {
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  co: number;
}): string {
  // Normalize relative to WHO 24h / 8h guideline benchmarks
  const ratios: Array<[string, number]> = [
    ['PM2.5', vals.pm25 / 15],
    ['PM10', vals.pm10 / 45],
    ['NO₂', vals.no2 / 25],
    ['O₃', vals.o3 / 100],
    ['CO', vals.co / 4000],
  ];
  ratios.sort((a, b) => b[1] - a[1]);
  return ratios[0][0];
}

export interface BreathBudgetSummary {
  dailyLimitUgHrs: number;
  baselineExposureUgHrs: number;
  savedUgHrs: number;
  netExposureUgHrs: number;
  percentUsed: number;
  status: 'Safe' | 'Tight' | 'Exceeded';
}

/**
 * Compute daily Breath Budget (anchored to WHO 24h guideline of 15 µg/m³ = 360 µg·h/m³,
 * tightened slightly for higher-vulnerability households).
 */
export function computeBreathBudget(
  outdoorPm25: number,
  vulnerabilityScore: number,
  savedUgHrs: number,
  extraSpentUgHrs = 0,
): BreathBudgetSummary {
  const sensitivityMultiplier = vulnerabilityScore >= 70 ? 0.8 : vulnerabilityScore >= 45 ? 0.9 : 1;
  const dailyLimitUgHrs = Math.round(360 * sensitivityMultiplier);
  // Typical urban baseline indoor infiltration (~0.70 of outdoor across 24h)
  const baselineExposureUgHrs = Math.round(outdoorPm25 * 0.72 * 24);
  const netExposureUgHrs = Math.max(
    40,
    Math.round(baselineExposureUgHrs - savedUgHrs + extraSpentUgHrs),
  );
  const percentUsed = Math.min(200, Math.round((netExposureUgHrs / dailyLimitUgHrs) * 100));
  const status = percentUsed <= 85 ? 'Safe' : percentUsed <= 105 ? 'Tight' : 'Exceeded';

  return {
    dailyLimitUgHrs,
    baselineExposureUgHrs,
    savedUgHrs: Math.round(savedUgHrs),
    netExposureUgHrs,
    percentUsed,
    status,
  };
}
