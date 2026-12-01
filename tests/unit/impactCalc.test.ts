import { describe, expect, it } from 'vitest';
import { estimateIndoorPm25, simulate30DayImpact } from '@/lib/impactCalc';

describe('impactCalc', () => {
  it('reduces indoor PM2.5 proportionally as interventions are activated', () => {
    const none = estimateIndoorPm25(200, []);
    const sealed = estimateIndoorPm25(200, ['seal-doors', 'window-timing']);
    const full = estimateIndoorPm25(200, ['seal-doors', 'window-timing', 'hepa-purifier', 'wet-mop']);

    expect(none.unmitigatedIndoorPm25).toBe(144);
    expect(sealed.mitigatedIndoorPm25).toBeLessThan(none.mitigatedIndoorPm25);
    expect(full.mitigatedIndoorPm25).toBeLessThan(sealed.mitigatedIndoorPm25);
    expect(full.reductionPct).toBeGreaterThan(50);
  });

  it('simulates 30-day exposure avoided, cigarette equivalents, and community scaling', () => {
    const single = simulate30DayImpact(
      {
        purifierHoursPerDay: 12,
        n95CommuteMinutes: 60,
        windowTimingControlled: true,
        inductionSwap: true,
        cleanCommuteDaysPerWeek: 5,
        wetMoppingDaily: true,
        zeroIncenseBiomass: true,
        householdsCount: 1,
      },
      250,
    );

    const colony = simulate30DayImpact(
      {
        purifierHoursPerDay: 12,
        n95CommuteMinutes: 60,
        windowTimingControlled: true,
        inductionSwap: true,
        cleanCommuteDaysPerWeek: 5,
        wetMoppingDaily: true,
        zeroIncenseBiomass: true,
        householdsCount: 200,
      },
      250,
    );

    expect(single.pm25AvoidedDailyAvg).toBeGreaterThan(50);
    expect(single.cigarettesAvoided30d).toBeGreaterThan(30);
    expect(single.co2SavedKg30d).toBeGreaterThan(30);
    expect(single.respiratoryRiskReductionBand[1]).toBeGreaterThan(
      single.respiratoryRiskReductionBand[0],
    );
    expect(colony.community.co2SavedKg30d).toBeGreaterThan(single.community.co2SavedKg30d * 100);
    expect(colony.community.skylineClearPct).toBeGreaterThan(single.community.skylineClearPct);
  });
});
