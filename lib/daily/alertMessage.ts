import { getAqiMeta } from '@/lib/aqiMath';
import { AQI_THRESHOLDS } from '@/lib/constants';
import type { AirSnapshot, HourlyForecastPoint, Locale, UserProfile } from '@/lib/schema';

export interface DailyAlertSummary {
  city: string;
  usAqi: number;
  pm25: number;
  categoryLabel: string;
  kidsOutdoorAllowed: 'yes' | 'caution' | 'no';
  kidsAdvice: string;
  bestWindowLabel: string;
  bestWindowMinAqi: number;
  windowAdvice: string;
  maskAdvice: string;
  message: string;
  whatsappUrl: string;
}

function formatHourShort(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  // Deterministic IST formatting across Node SSR and Chromium clients (prevents am/AM hydration mismatch)
  const istMs = dt.getTime() + 330 * 60_000;
  const ist = new Date(istMs);
  const h24 = ist.getUTCHours();
  const min = String(ist.getUTCMinutes()).padStart(2, '0');
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${suffix}`;
}

export function findBestWindowFromHourly(hourly: HourlyForecastPoint[]): {
  label: string;
  minAqi: number;
  canOpenWindows: boolean;
} {
  const slice = hourly.slice(0, 24);
  if (slice.length === 0) {
    return { label: 'Check hourly update', minAqi: 0, canOpenWindows: false };
  }
  if (slice.length === 1) {
    const aqi = Math.round(slice[0].usAqi);
    return {
      label: formatHourShort(slice[0].time),
      minAqi: aqi,
      canOpenWindows: aqi <= AQI_THRESHOLDS.WINDOW_OPEN_MAX,
    };
  }

  let bestStartIdx = 0;
  let bestAvgAqi = Number.POSITIVE_INFINITY;
  for (let i = 0; i < slice.length - 1; i++) {
    const avg = (slice[i].usAqi + slice[i + 1].usAqi) / 2;
    if (avg < bestAvgAqi) {
      bestAvgAqi = avg;
      bestStartIdx = i;
    }
  }

  const start = slice[bestStartIdx];
  const end = slice[bestStartIdx + 1];
  const minAqi = Math.round(bestAvgAqi);
  return {
    label: `${formatHourShort(start.time)} – ${formatHourShort(end.time)}`,
    minAqi,
    canOpenWindows: minAqi <= AQI_THRESHOLDS.WINDOW_OPEN_MAX,
  };
}

export function buildWhatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildDailyAlertMessage(
  snapshot: AirSnapshot,
  profile: UserProfile,
  locale: Locale,
): DailyAlertSummary {
  const usAqi = Math.round(snapshot.current.usAqi);
  const pm25 = Math.round(snapshot.current.pm25);
  const city = snapshot.location.name;
  const meta = getAqiMeta(usAqi);
  const hasKids = profile.members.includes('kids');
  const hasSensitive =
    profile.members.includes('elderly') ||
    profile.members.includes('pregnant') ||
    profile.members.includes('asthma');

  const kidsOutdoorAllowed: 'yes' | 'caution' | 'no' =
    usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO
      ? 'no'
      : usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION
        ? 'caution'
        : 'yes';

  const bestWindow = findBestWindowFromHourly(snapshot.hourly);

  const maskNeeded = usAqi >= AQI_THRESHOLDS.MASK_REQUIRED;
  const maskOptionalSensitive = usAqi >= AQI_THRESHOLDS.MASK_RECOMMENDED;

  if (locale === 'hi') {
    const kidsAdvice =
      kidsOutdoorAllowed === 'yes'
        ? 'हाँ — बच्चों के बाहर खेलने के लिए हवा ठीक है।'
        : kidsOutdoorAllowed === 'caution'
          ? 'सीमित — बच्चों को कम समय और हल्के खेल तक सीमित रखें।'
          : 'नहीं — आज बच्चों का बाहर खेलना टालें (AQI सीमा से ऊपर)।';

    const windowAdvice = bestWindow.canOpenWindows
      ? `खिड़की खोलने का श्रेष्ठ समय: ${bestWindow.label} (अनुमानित AQI ~${bestWindow.minAqi})।`
      : `हवा भारी है (श्रेष्ठ स्लॉट ${bestWindow.label} पर भी ~${bestWindow.minAqi} AQI) — खिड़कियां बंद रखें या सिर्फ हल्का वेंटिलेशन करें।`;

    const maskAdvice = maskNeeded
      ? 'बाहर जाते समय अच्छी तरह फिट N95/KF94 मास्क पहनें।'
      : maskOptionalSensitive
        ? hasKids || hasSensitive
          ? 'संवेदनशील सदस्यों या लंबे सफर में N95/KF94 मास्क रखें।'
          : 'लंबी यात्रा या व्यस्त सड़क पर मास्क उपयोगी रहेगा।'
        : 'सामान्य बाहर घूमने पर मास्क आवश्यक नहीं है।';

    const message = [
      `AirNest दैनिक अलर्ट — ${city}`,
      `AQI: ${usAqi} (${meta.category}) | PM2.5: ${pm25} µg/m³`,
      `बच्चे बाहर खेलें?: ${kidsAdvice}`,
      windowAdvice,
      `मास्क सलाह: ${maskAdvice}`,
    ].join('\n');

    return {
      city,
      usAqi,
      pm25,
      categoryLabel: meta.category,
      kidsOutdoorAllowed,
      kidsAdvice,
      bestWindowLabel: bestWindow.label,
      bestWindowMinAqi: bestWindow.minAqi,
      windowAdvice,
      maskAdvice,
      message,
      whatsappUrl: buildWhatsappShareUrl(message),
    };
  }

  if (locale === 'hinglish') {
    const kidsAdvice =
      kidsOutdoorAllowed === 'yes'
        ? 'Haan — kids outdoor play abhi safe hai.'
        : kidsOutdoorAllowed === 'caution'
          ? 'Short time only — kids ka heavy outdoor play kam rakhein.'
          : 'Nahi — aaj kids ka outdoor play avoid karein.';

    const windowAdvice = bestWindow.canOpenWindows
      ? `Best window-open time: ${bestWindow.label} (forecast ~${bestWindow.minAqi} AQI).`
      : `Aaj bahar smog high hai (best slot ${bestWindow.label} par bhi ~${bestWindow.minAqi} AQI) — windows sealed rakhein.`;

    const maskAdvice = maskNeeded
      ? 'Bahar nikalte waqt well-fitted N95/KF94 mask zaroor pehnein.'
      : maskOptionalSensitive
        ? 'Traffic ya sensitive family members ke liye N95 mask pehnein.'
        : 'Normal outdoor errands ke liye mask optional hai.';

    const message = [
      `AirNest Morning Alert — ${city}`,
      `AQI: ${usAqi} (${meta.category}) | PM2.5: ${pm25} µg/m³`,
      `Kids outdoor?: ${kidsAdvice}`,
      windowAdvice,
      `Mask advice: ${maskAdvice}`,
    ].join('\n');

    return {
      city,
      usAqi,
      pm25,
      categoryLabel: meta.category,
      kidsOutdoorAllowed,
      kidsAdvice,
      bestWindowLabel: bestWindow.label,
      bestWindowMinAqi: bestWindow.minAqi,
      windowAdvice,
      maskAdvice,
      message,
      whatsappUrl: buildWhatsappShareUrl(message),
    };
  }

  const kidsAdvice =
    kidsOutdoorAllowed === 'yes'
      ? 'Yes — outdoor play is within safer limits.'
      : kidsOutdoorAllowed === 'caution'
        ? 'Caution — shorten kids outdoor play and avoid heavy exertion.'
        : 'No — keep kids outdoor play indoors today.';

  const windowAdvice = bestWindow.canOpenWindows
    ? `Best window-open slot: ${bestWindow.label} (forecast ~${bestWindow.minAqi} AQI).`
    : `Keep windows mostly closed today (cleanest slot ${bestWindow.label} is still ~${bestWindow.minAqi} AQI).`;

  const maskAdvice = maskNeeded
    ? 'Wear a snug N95/KF94 mask outdoors and for commutes.'
    : maskOptionalSensitive
      ? 'Keep an N95/KF94 mask handy for sensitive members or roadside travel.'
      : 'No mask required for routine short trips.';

  const message = [
    `AirNest Daily Alert — ${city}`,
    `AQI: ${usAqi} (${meta.category}) | PM2.5: ${pm25} µg/m³`,
    `Kids outdoor?: ${kidsAdvice}`,
    windowAdvice,
    `Mask advice: ${maskAdvice}`,
  ].join('\n');

  return {
    city,
    usAqi,
    pm25,
    categoryLabel: meta.category,
    kidsOutdoorAllowed,
    kidsAdvice,
    bestWindowLabel: bestWindow.label,
    bestWindowMinAqi: bestWindow.minAqi,
    windowAdvice,
    maskAdvice,
    message,
    whatsappUrl: buildWhatsappShareUrl(message),
  };
}
