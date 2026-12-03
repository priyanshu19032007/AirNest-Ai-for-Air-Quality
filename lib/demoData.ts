import { calculateInversionRisk, getDominantPollutant, pm25ToUsAqi } from './aqiMath';
import type { AirSnapshot, HourlyForecastPoint } from './schema';

/**
 * Deterministic 48-hour severe winter smog dataset (Delhi NCR winter inversion benchmark).
 * Enables full offline / judge demo mode with US AQI ~380 without internet or API keys.
 */
const INDIA_UTC_OFFSET_MS = 19_800_000;

export function getDemoDelhiWinterSnapshot(referenceTime = new Date()): AirSnapshot {
  const indiaTime = new Date(referenceTime.getTime() + INDIA_UTC_OFFSET_MS);
  indiaTime.setUTCMinutes(0, 0, 0);
  const startTime = indiaTime.getTime() - INDIA_UTC_OFFSET_MS;

  const hourly: HourlyForecastPoint[] = [];

  for (let i = 0; i < 48; i++) {
    const dt = new Date(startTime + i * 3600 * 1000);
    const hr = new Date(dt.getTime() + INDIA_UTC_OFFSET_MS).getUTCHours();

    // Realistic winter diurnal curve: severe morning/late-night inversion spikes, partial 1-4 PM lift
    const morningPeak = Math.exp(-Math.pow((hr - 7.5) / 3.2, 2)) * 95;
    const eveningPeak = Math.exp(-Math.pow((hr - 22) / 3.5, 2)) * 110;
    const afternoonDip = Math.exp(-Math.pow((hr - 14.5) / 2.6, 2)) * 115;

    const basePm25 =
      i === 0 ? 288 : 255 + morningPeak + eveningPeak - afternoonDip + Math.sin(i * 0.45) * 12;
    const pm25 = Math.max(105, Math.round(basePm25 * 10) / 10);
    const pm10 = Math.round(pm25 * 1.48 * 10) / 10;
    const no2 =
      Math.round((52 + (hr >= 7 && hr <= 10 ? 28 : 0) + (hr >= 18 && hr <= 22 ? 32 : 0)) * 10) / 10;
    const o3 = Math.round((hr >= 12 && hr <= 16 ? 58 : 18) * 10) / 10;
    const co = Math.round(1450 + pm25 * 4.5);

    const windSpeed =
      hr >= 12 && hr <= 16
        ? Math.round((9.5 + Math.sin(i * 0.3) * 1.8) * 10) / 10
        : Math.round((3.4 + Math.cos(i * 0.4) * 0.9) * 10) / 10;
    const boundaryLayerHeight =
      hr >= 12 && hr <= 16
        ? Math.round(640 + Math.sin(i * 0.25) * 80)
        : Math.round(135 + (hr % 4) * 18);
    const temperature =
      Math.round((11.5 + Math.exp(-Math.pow((hr - 14.5) / 4, 2)) * 10.5) * 10) / 10;
    const humidity = Math.round(Math.min(92, Math.max(44, 86 - (temperature - 11.5) * 3.4)));
    const visibility = Math.round(pm25 > 240 ? 900 : pm25 > 160 ? 1800 : 3400);

    const usAqi = i === 0 ? 380 : pm25ToUsAqi(pm25);
    const euAqi = Math.min(180, Math.round(usAqi * 0.42));

    hourly.push({
      time: dt.toISOString(),
      pm25,
      pm10,
      no2,
      o3,
      co,
      usAqi,
      euAqi,
      temperature,
      humidity,
      windSpeed,
      windDirection: 305,
      boundaryLayerHeight,
      visibility,
    });
  }

  const first = hourly[0];
  const inv = calculateInversionRisk({
    boundaryLayerHeight: first.boundaryLayerHeight,
    windSpeed: first.windSpeed,
    temperature: first.temperature,
    hourLocal: new Date(new Date(first.time).getTime() + INDIA_UTC_OFFSET_MS).getUTCHours(),
  });

  return {
    location: {
      name: 'New Delhi (Winter Smog Demo)',
      country: 'India',
      lat: 28.6139,
      lon: 77.209,
      utcOffsetSeconds: 19800,
    },
    source: 'demo',
    fetchedAt: new Date().toISOString(),
    isDemo: true,
    current: {
      usAqi: first.usAqi,
      euAqi: first.euAqi,
      pm25: first.pm25,
      pm10: first.pm10,
      no2: first.no2,
      o3: first.o3,
      co: first.co,
      temperature: first.temperature,
      humidity: first.humidity,
      windSpeed: first.windSpeed,
      windDirection: first.windDirection,
      boundaryLayerHeight: first.boundaryLayerHeight,
      visibility: first.visibility,
      surfacePressure: 1017,
      dominantPollutant: getDominantPollutant({
        pm25: first.pm25,
        pm10: first.pm10,
        no2: first.no2,
        o3: first.o3,
        co: first.co,
      }),
      inversionRisk: inv.level,
      inversionReason: inv.reason,
    },
    hourly,
  };
}
