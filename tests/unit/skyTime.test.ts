import { describe, expect, it } from 'vitest';
import { computeSkyState, formatCityTime, getCityHour } from '@/lib/skyTime';

describe('skyTime', () => {
  it('renders daytime sun and zero stars during midday', () => {
    const noonUtc = new Date('2026-12-01T06:30:00Z'); // 12:00 PM IST (UTC+5:30 = 19800s)
    const sky = computeSkyState({
      utcOffsetSeconds: 19800,
      pm25: 28,
      now: noonUtc,
    });
    expect(sky.phase).toBe('day');
    expect(sky.sunVisible).toBe(true);
    expect(sky.starOpacity).toBe(0);
  });

  it('renders night moon and twinkling stars around midnight', () => {
    const midnightUtc = new Date('2026-12-01T18:30:00Z'); // 12:00 AM IST
    const sky = computeSkyState({
      utcOffsetSeconds: 19800,
      pm25: 40,
      now: midnightUtc,
    });
    expect(sky.phase).toBe('night');
    expect(sky.moonVisible).toBe(true);
    expect(sky.sunVisible).toBe(false);
    expect(sky.starOpacity).toBeGreaterThan(0.5);
  });

  it('formats the city clock deterministically in 24-hour time', () => {
    const sky = computeSkyState({
      utcOffsetSeconds: 19800,
      now: new Date('2026-12-01T14:11:00Z'),
    });

    expect(sky.localTimeLabel).toBe('7:41 PM');
  });

  it('formats forecast timestamps consistently across server and browser time zones', () => {
    const localWallTime = '2026-12-02T15:00';
    const utcTime = '2026-12-02T09:30:00Z';

    expect(formatCityTime(localWallTime, 19800)).toBe('3:00 PM');
    expect(formatCityTime(utcTime, 19800)).toBe('3:00 PM');
    expect(getCityHour(localWallTime, 19800)).toBe(15);
    expect(getCityHour(utcTime, 19800)).toBe(15);
  });
});
