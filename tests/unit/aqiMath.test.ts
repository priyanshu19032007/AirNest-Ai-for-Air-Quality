import { describe, expect, it } from 'vitest';
import {
  calculateInversionRisk,
  calculateVulnerabilityScore,
  computeBreathBudget,
  getAqiTier,
  pm25ToCigarettes,
  pm25ToUsAqi,
} from '@/lib/aqiMath';
import { UserProfileSchema } from '@/lib/schema';

describe('aqiMath', () => {
  it('maps PM2.5 concentrations to US EPA 2024 AQI breakpoints accurately', () => {
    expect(pm25ToUsAqi(0)).toBe(0);
    expect(pm25ToUsAqi(9.0)).toBe(50);
    expect(pm25ToUsAqi(35.4)).toBe(100);
    expect(pm25ToUsAqi(55.4)).toBe(150);
    expect(pm25ToUsAqi(288)).toBeGreaterThanOrEqual(350);
  });

  it('classifies AQI tiers for dynamic theming', () => {
    expect(getAqiTier(32)).toBe('good');
    expect(getAqiTier(85)).toBe('moderate');
    expect(getAqiTier(165)).toBe('unhealthy');
    expect(getAqiTier(380)).toBe('hazardous');
  });

  it('computes Berkeley Earth cigarette-equivalent approximation', () => {
    expect(pm25ToCigarettes(22, 24)).toBe(1);
    expect(pm25ToCigarettes(154, 24)).toBe(7);
    expect(pm25ToCigarettes(44, 12)).toBe(1);
  });

  it('flags severe thermal inversion when boundary layer is shallow and wind is calm', () => {
    const severe = calculateInversionRisk({
      boundaryLayerHeight: 130,
      windSpeed: 3.1,
      temperature: 10,
      hourLocal: 7,
    });
    expect(severe.level).toBe('Severe');
    expect(severe.score).toBeGreaterThanOrEqual(75);

    const low = calculateInversionRisk({
      boundaryLayerHeight: 1100,
      windSpeed: 18,
      temperature: 26,
      hourLocal: 14,
    });
    expect(low.level).toBe('Low');
  });

  it('calculates personal vulnerability score higher for asthma + biomass homes', () => {
    const highRiskProfile = UserProfileSchema.parse({
      members: ['kids', 'asthma', 'elderly'],
      homeType: 'independent',
      commuteMode: 'two-wheeler',
      cookingFuel: 'biomass',
      devices: ['none'],
      budget: 'zero',
    });
    const lowRiskProfile = UserProfileSchema.parse({
      members: [],
      homeType: 'high-rise',
      commuteMode: 'metro',
      cookingFuel: 'induction',
      devices: ['purifier', 'exhaust'],
      budget: 'medium',
    });

    const high = calculateVulnerabilityScore(highRiskProfile);
    const low = calculateVulnerabilityScore(lowRiskProfile);
    expect(high.score).toBeGreaterThan(low.score);
    expect(high.level).toBe('High');
  });

  it('tracks daily Breath Budget reductions cleanly', () => {
    const budget = computeBreathBudget(200, 60, 1200, 0);
    expect(budget.savedUgHrs).toBe(1200);
    expect(budget.netExposureUgHrs).toBeLessThan(budget.baselineExposureUgHrs);
  });
});
