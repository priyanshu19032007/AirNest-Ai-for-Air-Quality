import { pm25ToCigarettes } from './aqiMath';

export interface SimulatorInput {
  purifierHoursPerDay: number; // 0..24 (HEPA or Corsi-Rosenthal box)
  n95CommuteMinutes: number; // 0..180
  windowTimingControlled: boolean;
  inductionSwap: boolean;
  cleanCommuteDaysPerWeek: number; // 0..7 (metro/bus/carpool vs solo fuel vehicle)
  wetMoppingDaily: boolean;
  zeroIncenseBiomass: boolean;
  householdsCount: number; // 1..500 community multiplier
}

export interface SimulatorOutput {
  baselineExposurePm25: number;
  mitigatedExposurePm25: number;
  pm25AvoidedDailyAvg: number;
  mgInhaledAvoided30d: number;
  cigarettesAvoided30d: number;
  cleanAirDaysGainedPerYear: number;
  co2SavedKg30d: number;
  respiratoryRiskReductionBand: [number, number];
  moneyDeltaInr30d: number;
  community: {
    households: number;
    co2SavedKg30d: number;
    pm25ExposurePersonDaysSaved: number;
    skylineClearPct: number;
  };
}

export type IndoorInterventionId =
  | 'seal-doors'
  | 'wet-mop'
  | 'hepa-purifier'
  | 'corsi-rosenthal'
  | 'kitchen-chimney'
  | 'window-timing'
  | 'ac-recirculate'
  | 'no-incense'
  | 'humidity-control';

export const INDOOR_INTERVENTIONS: Record<
  IndoorInterventionId,
  {
    id: IndoorInterventionId;
    title: string;
    hotspotLabel: string;
    reductionPct: number;
    cost: string;
    effort: 'Low' | 'Medium' | 'High';
    why: string;
    action: string;
  }
> = {
  'seal-doors': {
    id: 'seal-doors',
    title: 'Seal Door & Window Gaps',
    hotspotLabel: 'Door Gaps',
    reductionPct: 16,
    cost: '₹150–₹400 (foam strip or rolled damp towel)',
    effort: 'Low',
    why: 'Small gaps under doors and around windows let outside smoke sneak inside even when windows are shut.',
    action: 'Stick foam door strips or put a tight towel/door stopper along main entrance and balcony gaps.',
  },
  'wet-mop': {
    id: 'wet-mop',
    title: 'Wet Mop Instead of Dry Broom',
    hotspotLabel: 'Floor Dust',
    reductionPct: 9,
    cost: '₹0 (uses your mop)',
    effort: 'Low',
    why: 'Dry brooms lift settled fine dust back into the air kids breathe (1–1.5 m high).',
    action: 'Use a damp mop or wet cloth daily, and wipe window sills after busy evening traffic.',
  },
  'hepa-purifier': {
    id: 'hepa-purifier',
    title: 'HEPA Air Purifier Placement',
    hotspotLabel: 'HEPA Purifier',
    reductionPct: 45,
    cost: '₹6,500–₹14,000 + ₹1,500/yr filter',
    effort: 'Low',
    why: 'A True H13 HEPA filter traps 99.95% of fine smoke. Keeping it 30 cm away from walls near your bed cleans room air faster.',
    action: 'Keep the bedroom door shut at night and run the purifier on Medium or Auto mode.',
  },
  'corsi-rosenthal': {
    id: 'corsi-rosenthal',
    title: 'DIY Box Fan Filter (CR-Box)',
    hotspotLabel: 'DIY CR-Box',
    reductionPct: 40,
    cost: '₹2,200–₹3,200 total',
    effort: 'Medium',
    why: 'Four MERV-13 AC filters taped into a box with a regular room fan clean room air as fast as pricey purifiers.',
    action: 'Tape 4 MERV-13 filters into a cube around a cardboard base with a box fan blowing air upward.',
  },
  'kitchen-chimney': {
    id: 'kitchen-chimney',
    title: 'Kitchen Exhaust Fan + Covered Pans',
    hotspotLabel: 'Kitchen Stove',
    reductionPct: 14,
    cost: '₹0–₹300/mo power',
    effort: 'Low',
    why: 'High-heat frying quickly pushes kitchen smoke to 150–400 µg/m³ indoors within minutes.',
    action: 'Turn on your exhaust or chimney 2 minutes before cooking and keep lids on pots and pans.',
  },
  'window-timing': {
    id: 'window-timing',
    title: 'Close Windows During Peak Smog',
    hotspotLabel: 'Windows',
    reductionPct: 18,
    cost: '₹0',
    effort: 'Low',
    why: 'Cool air traps smoke outside from 6–10 AM and 7–11 PM; a quick 20-minute afternoon opening (1–3 PM) brings fresher air in.',
    action: 'Keep windows shut during morning and evening smog peaks, and air out rooms briefly in the afternoon.',
  },
  'ac-recirculate': {
    id: 'ac-recirculate',
    title: 'AC Recirculate Mode (Fresh-Air Vent Shut)',
    hotspotLabel: 'AC Unit',
    reductionPct: 11,
    cost: '₹0 (wash mesh weekly)',
    effort: 'Low',
    why: 'Recirculate mode cools room air without pulling smoky outside air in, while the AC mesh catches coarse dust.',
    action: 'Run AC on indoor/fan-only mode with the outdoor air flap closed, and wash the mesh filter weekly.',
  },
  'no-incense': {
    id: 'no-incense',
    title: 'Skip Incense Sticks & Mosquito Coils',
    hotspotLabel: 'Indoor Smoke',
    reductionPct: 15,
    cost: 'Saves ₹200/mo',
    effort: 'Low',
    why: 'One mosquito coil in a closed room makes as much fine smoke as dozens of cigarettes.',
    action: 'Use window nets, liquid mosquito plug-ins, or fresh flowers instead of indoor coils or smoky sticks.',
  },
  'humidity-control': {
    id: 'humidity-control',
    title: 'Keep Room Dampness Balanced (40–55%)',
    hotspotLabel: 'Indoor Plants / Moisture',
    reductionPct: 5,
    cost: '₹0–₹2,000',
    effort: 'Low',
    why: 'Balanced moisture keeps throats comfortable and helps dust settle without growing mold (>60%). Houseplants add calm, not real smog cleaning.',
    action: 'Dry wet laundry outside or on a balcony instead of inside bedrooms.',
  },
};

/**
 * Estimate live indoor PM2.5 given outdoor concentration and active indoor lab interventions.
 */
export function estimateIndoorPm25(
  outdoorPm25: number,
  activeInterventions: IndoorInterventionId[],
): {
  unmitigatedIndoorPm25: number;
  mitigatedIndoorPm25: number;
  reductionPct: number;
} {
  // Urban housing baseline infiltration factor ~0.72
  const unmitigatedIndoorPm25 = Math.round(outdoorPm25 * 0.72 * 10) / 10;

  // Multiplicative independent survival model capped realistically at 82% max combined reduction
  let remainingFraction = 1;
  for (const id of activeInterventions) {
    const item = INDOOR_INTERVENTIONS[id];
    if (item) {
      remainingFraction *= 1 - item.reductionPct / 100;
    }
  }
  const effectiveSurvival = Math.max(0.18, remainingFraction);
  const mitigatedIndoorPm25 = Math.round(unmitigatedIndoorPm25 * effectiveSurvival * 10) / 10;
  const reductionPct =
    unmitigatedIndoorPm25 > 0
      ? Math.round(((unmitigatedIndoorPm25 - mitigatedIndoorPm25) / unmitigatedIndoorPm25) * 100)
      : 0;

  return {
    unmitigatedIndoorPm25,
    mitigatedIndoorPm25,
    reductionPct,
  };
}

/**
 * 30-Day Personal + Community Impact Simulator with documented assumptions.
 */
export function simulate30DayImpact(
  input: SimulatorInput,
  outdoorPm25: number,
): SimulatorOutput {
  const safeOutdoor = Math.max(5, outdoorPm25);
  // Typical daily time-weighted exposure: ~20h indoors (0.72 infiltration) + ~4h outdoors/commute (1.0)
  const baselineExposurePm25 = Math.round((safeOutdoor * 0.72 * (20 / 24) + safeOutdoor * (4 / 24)) * 10) / 10;

  let indoorFactor = 0.72;
  if (input.windowTimingControlled) indoorFactor *= 0.82;
  if (input.wetMoppingDaily) indoorFactor *= 0.92;
  if (input.purifierHoursPerDay > 0) {
    // Up to 55% indoor reduction at 24h continuous HEPA/CR-box runtime
    const purifierReduction = (Math.min(24, input.purifierHoursPerDay) / 24) * 0.55;
    indoorFactor *= 1 - purifierReduction;
  }

  let indoorBonusAvoided = 0;
  if (input.inductionSwap) indoorBonusAvoided += 12; // daily-averaged indoor cooking spike reduction
  if (input.zeroIncenseBiomass) indoorBonusAvoided += 9;

  const mitigatedIndoorPm = Math.max(4, safeOutdoor * indoorFactor - indoorBonusAvoided);

  // Outdoor commute exposure (4h total outdoor/transit window, N95 reduces inhaled PM during commute minutes)
  const commuteHours = Math.min(4, input.n95CommuteMinutes / 60);
  const unmaskedOutdoorHours = Math.max(0, 4 - commuteHours);
  const effectiveOutdoorPm =
    (safeOutdoor * unmaskedOutdoorHours + safeOutdoor * 0.1 * commuteHours) / 4;

  const mitigatedExposurePm25 =
    Math.round((mitigatedIndoorPm * (20 / 24) + effectiveOutdoorPm * (4 / 24)) * 10) / 10;

  const pm25AvoidedDailyAvg = Math.max(
    0,
    Math.round((baselineExposurePm25 - mitigatedExposurePm25) * 10) / 10,
  );

  // Average adult daily respiratory volume ≈ 11 m³/day -> 330 m³ over 30 days
  const mgInhaledAvoided30d = Math.round(((pm25AvoidedDailyAvg * 11 * 30) / 1000) * 10) / 10;

  // Berkeley Earth approximation: 22 µg/m³ for 24h ≈ 1 cigarette
  const cigarettesAvoided30d = Math.round(pm25ToCigarettes(pm25AvoidedDailyAvg, 24) * 30 * 10) / 10;

  // Express avoided yearly particulate dose as equivalent clean-air days (vs WHO 15 µg/m³ baseline)
  const cleanAirDaysGainedPerYear = Math.min(
    365,
    Math.round((pm25AvoidedDailyAvg / Math.max(15, baselineExposurePm25)) * 365),
  );

  // CO2 savings over 30 days:
  // Clean commute (metro/carpool vs solo car/2-wheeler): ~2.4 kg CO2 per round-trip day
  const commuteCo2 = (input.cleanCommuteDaysPerWeek / 7) * 30 * 2.4;
  // Induction swap vs biomass/LPG cooking efficiency: ~16 kg CO2/month net savings
  const cookingCo2 = input.inductionSwap ? 16 : 0;
  // Purifier electricity draws ~35W -> ~25 kWh/mo at 24h -> small grid CO2 offset (~12 kg at max)
  const purifierElectricityCo2 = (input.purifierHoursPerDay / 24) * 12;
  const co2SavedKg30d = Math.max(0, Math.round((commuteCo2 + cookingCo2 - purifierElectricityCo2 * 0.3) * 10) / 10);

  // Relative reduction band (conservative 65% to 92% of percentage PM2.5 exposure reduction)
  const rawExposureReductionPct =
    baselineExposurePm25 > 0 ? (pm25AvoidedDailyAvg / baselineExposurePm25) * 100 : 0;
  const bandLow = Math.max(0, Math.round(rawExposureReductionPct * 0.65));
  const bandHigh = Math.min(88, Math.round(rawExposureReductionPct * 0.92));

  // Net monthly INR estimate: fuel savings (₹95/commute day) + no coils (₹200) - electricity/filter (~₹220)
  const fuelSavings = (input.cleanCommuteDaysPerWeek / 7) * 30 * 95;
  const incenseSavings = input.zeroIncenseBiomass ? 200 : 0;
  const purifierCost = input.purifierHoursPerDay > 0 ? Math.round((input.purifierHoursPerDay / 24) * 260) : 0;
  const moneyDeltaInr30d = Math.round(fuelSavings + incenseSavings - purifierCost);

  const households = Math.max(1, Math.min(500, Math.round(input.householdsCount)));
  const communityCo2 = Math.round(co2SavedKg30d * households);
  const skylineClearPct = Math.min(
    96,
    Math.round(
      (Math.log10(households + 1) / Math.log10(501)) *
        Math.min(100, rawExposureReductionPct * 1.25 + 15),
    ),
  );

  return {
    baselineExposurePm25,
    mitigatedExposurePm25,
    pm25AvoidedDailyAvg,
    mgInhaledAvoided30d,
    cigarettesAvoided30d,
    cleanAirDaysGainedPerYear,
    co2SavedKg30d,
    respiratoryRiskReductionBand: [bandLow, bandHigh],
    moneyDeltaInr30d,
    community: {
      households,
      co2SavedKg30d: communityCo2,
      pm25ExposurePersonDaysSaved: Math.round((cleanAirDaysGainedPerYear / 12) * households),
      skylineClearPct,
    },
  };
}

export const CALCULATION_METHODOLOGY = [
  {
    title: 'US EPA AQI (2024 Scale)',
    formula: 'Converts PM2.5 µg/m³ into the 0–500 US AQI scale (Good ≤ 9.0 µg/m³ → Hazardous > 225.5 µg/m³).',
    source: 'US EPA 2024 Air Quality Standards',
  },
  {
    title: 'Cigarette-Equivalent Rough Estimate',
    formula: 'Cigarettes ≈ (PM2.5 µg/m³ ÷ 22) × (Hours Outdoors ÷ 24).',
    source: 'Berkeley Earth simple comparison rule (meant to help visualize risk, not exact smoke chemistry).',
  },
  {
    title: 'How Smoke Enters & Filters Indoors',
    formula: 'With no fixes, indoor PM2.5 is ~72% of outside air. Closing gaps, wet mopping, and purifiers stack together down to an 18% physical floor.',
    source: 'ASHRAE & Lawrence Berkeley Lab home air studies + Corsi-Rosenthal filter tests.',
  },
  {
    title: 'Daily Breath Budget',
    formula: 'Anchored to the WHO safe 24h limit (15 µg/m³ × 24h = 360 µg·h/m³), tightened slightly for kids, asthma, or seniors (~11 m³/day average adult air breathed).',
    source: 'WHO Air Quality Guidelines (2021) & US EPA.',
  },
  {
    title: 'Trapped Smog Risk Score',
    formula: 'Combines how high the warm air lid sits (<180 m traps smoke tightly), wind speed (<5 km/h stagnant), cool temperature, and evening/night hours.',
    source: 'Open-Meteo Weather & Air Height Data.',
  },
  {
    title: 'Per-Person Inhaled Dose (Estimate)',
    formula: 'Dose (µg) = PM2.5 (µg/m³) × Breathing Speed (m³/h) × Hours × Mask Filter; Dose per kg = Total Dose ÷ Weight (kg).',
    source: 'US EPA breathing-rate tables by age and activity (0.26–2.65 m³/h); educational estimate only.',
  },
  {
    title: 'Home Air Twin Room Math',
    formula: 'dC/dt = ACH × (P × C_out − C) − (CADR / V) × C + S / V, modeling outside leaks, purifier cleaning speed (CADR), room size (V), and cooking smoke (S).',
    source: 'Standard single-room clean-air balance model.',
  },
];
