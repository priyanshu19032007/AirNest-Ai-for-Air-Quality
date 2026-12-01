import { describe, expect, it } from 'vitest';
import {
  buildDoseComparisonSentence,
  calculateActivityDoseUg,
  calculateMemberDailyDose,
  findLowestDosePlayWindow,
  getMaskTransmissionFactor,
} from '@/lib/doseCalc';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';

describe('doseCalc', () => {
  it('computes Dose (µg) = PM2.5 × breathingRate × hours × maskTransmission accurately', () => {
    // Adult walking: 1.2 m³/h for 2h at 100 µg/m³ unmasked = 240 µg
    const unmasked = calculateActivityDoseUg({
      pm25UgM3: 100,
      ageGroup: 'adult',
      activity: 'walking',
      hours: 2,
      maskType: 'none',
    });
    expect(unmasked).toBe(240);

    // Snug N95: 0.08 transmission => 19.2 µg
    const snugN95 = calculateActivityDoseUg({
      pm25UgM3: 100,
      ageGroup: 'adult',
      activity: 'walking',
      hours: 2,
      maskType: 'n95',
      maskFit: 'snug',
    });
    expect(snugN95).toBe(19.2);
  });

  it('penalizes loose N95 mask fit compared to snug fit', () => {
    const snug = getMaskTransmissionFactor('n95', 'snug');
    const loose = getMaskTransmissionFactor('n95', 'loose');
    expect(snug.transmission).toBeLessThan(loose.transmission);
  });

  it('calculates higher dose per kg for active outdoor children and builds comparison sentence', () => {
    const child = calculateMemberDailyDose({
      member: {
        id: 'c1',
        name: 'Aarav',
        ageGroup: 'child',
        weightKg: 25,
        indoorHours: 22,
        outdoorHours: 2,
        outdoorActivity: 'playing',
        indoorActivity: 'sitting',
        maskType: 'none',
        maskFit: 'standard',
        roomId: 'kids-room',
      },
      indoorPm25: 40,
      outdoorPm25: 250,
    });

    const adult = calculateMemberDailyDose({
      member: {
        id: 'a1',
        name: 'Papa',
        ageGroup: 'adult',
        weightKg: 70,
        indoorHours: 22,
        outdoorHours: 2,
        outdoorActivity: 'sitting',
        indoorActivity: 'sitting',
        maskType: 'n95',
        maskFit: 'snug',
        roomId: 'living',
      },
      indoorPm25: 40,
      outdoorPm25: 250,
    });

    expect(child.dosePerKg).toBeGreaterThan(adult.dosePerKg);
    const sentence = buildDoseComparisonSentence([child, adult]);
    expect(sentence).toContain('Aarav');
  });

  it('finds lowest-dose daytime play window from hourly forecast', () => {
    const demo = getDemoDelhiWinterSnapshot();
    const suggestion = findLowestDosePlayWindow(demo.hourly, 'child', 'playing');
    expect(suggestion).not.toBeNull();
    expect(suggestion!.bestDoseUgPerHr).toBeLessThanOrEqual(suggestion!.worstDoseUgPerHr);
  });
});
