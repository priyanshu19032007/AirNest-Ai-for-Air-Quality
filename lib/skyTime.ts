export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface SkyState {
  phase: SkyPhase;
  hourDecimal: number;
  localTimeLabel: string;
  sunVisible: boolean;
  sunX: number; // percentage 8..92
  sunY: number; // percentage 10..78
  moonVisible: boolean;
  moonX: number;
  moonY: number;
  starOpacity: number; // 0..1
  cloudOpacity: number; // 0..1
  skyGradient: string;
  isLightSky: boolean;
}

export function getCityLocalDate(isoTime: string, utcOffsetSeconds = 0): Date | null {
  const localDateTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(isoTime);
  if (localDateTime) {
    const [, year, month, day, hour, minute, second = '0'] = localDateTime;
    return new Date(
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second),
      ),
    );
  }

  const timestamp = Date.parse(isoTime);
  return Number.isNaN(timestamp) ? null : new Date(timestamp + utcOffsetSeconds * 1000);
}

export function getCityHour(isoTime: string, utcOffsetSeconds = 0): number | null {
  return getCityLocalDate(isoTime, utcOffsetSeconds)?.getUTCHours() ?? null;
}

export function formatCityTime(
  isoTime: string,
  utcOffsetSeconds = 0,
  options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' },
): string {
  const date = getCityLocalDate(isoTime, utcOffsetSeconds);
  if (!date) return 'Time unavailable';

  return new Intl.DateTimeFormat('en-US', {
    ...options,
    timeZone: 'UTC',
    hour12: true,
  }).format(date);
}

/**
 * Computes celestial positions (Sun, Moon, Stars) and bright atmospheric sky colors
 * from real current local time (adjusted for city UTC offset if available + optional forecast offset).
 */
export function computeSkyState(params: {
  utcOffsetSeconds?: number;
  hourOffset?: number;
  pm25?: number;
  now?: Date;
}): SkyState {
  const { utcOffsetSeconds, hourOffset = 0, pm25 = 40, now = new Date() } = params;

  const targetDate = new Date(
    now.getTime() + (utcOffsetSeconds ?? 0) * 1000 + hourOffset * 3600_000,
  );
  const hours = targetDate.getUTCHours();
  const minutes = targetDate.getUTCMinutes();
  const hourDecimal = hours + minutes / 60;

  const localTimeLabel = targetDate.toLocaleTimeString('en-GB', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  let phase: SkyPhase = 'day';
  if (hourDecimal >= 5.25 && hourDecimal < 7.25) phase = 'dawn';
  else if (hourDecimal >= 7.25 && hourDecimal < 16.75) phase = 'day';
  else if (hourDecimal >= 16.75 && hourDecimal < 19.25) phase = 'dusk';
  else phase = 'night';

  // Sun arc from 5:30 -> 19:00 (kept elevated in upper sky during daytime like weather apps)
  const sunSpan = 13.5;
  const sunProgress = (hourDecimal - 5.5) / sunSpan;
  const sunVisible = sunProgress >= -0.05 && sunProgress <= 1.05;
  const sunClamped = Math.min(1, Math.max(0, sunProgress));
  const sunX = 16 + sunClamped * 68;
  const sunY = 44 - Math.sin(sunClamped * Math.PI) * 32;

  // Moon arc from 18:30 -> 06:00 next morning
  const nightHour = hourDecimal >= 18.5 ? hourDecimal - 18.5 : hourDecimal + 5.5;
  const moonSpan = 11.5;
  const moonProgress = nightHour / moonSpan;
  const moonVisible = !sunVisible || phase === 'dawn' || phase === 'dusk';
  const moonClamped = Math.min(1, Math.max(0, moonProgress));
  const moonX = 18 + moonClamped * 64;
  const moonY = 50 - Math.sin(moonClamped * Math.PI) * 34;

  const smogClarity = Math.max(0.32, 1 - Math.min(280, pm25) / 360);
  const starOpacity =
    phase === 'night'
      ? 0.94 * smogClarity
      : phase === 'dawn' || phase === 'dusk'
        ? 0.4 * smogClarity
        : 0;

  const cloudOpacity = phase === 'night' ? 0.18 : 0.48;

  const heavySmog = pm25 > 160;
  let skyGradient = '';
  if (phase === 'day') {
    skyGradient = heavySmog
      ? 'linear-gradient(180deg, #4b79b4 0%, #739ac9 28%, #9cb6d4 48%, #587fb3 74%, #2d558c 100%)'
      : 'linear-gradient(180deg, #3c74be 0%, #6399d6 28%, #8bb5e1 48%, #4d7ec0 74%, #244f8c 100%)';
  } else if (phase === 'dawn') {
    skyGradient = heavySmog
      ? 'linear-gradient(180deg, #2d3e66 0%, #69688a 38%, #c9866b 76%, #6a4d5c 100%)'
      : 'linear-gradient(180deg, #2b4e8c 0%, #5c7eb8 38%, #de9378 76%, #f4b686 100%)';
  } else if (phase === 'dusk') {
    skyGradient = heavySmog
      ? 'linear-gradient(180deg, #282447 0%, #67415e 45%, #b56556 80%, #3d2c4a 100%)'
      : 'linear-gradient(180deg, #1b2d5c 0%, #52457a 40%, #c66968 78%, #eb9460 100%)';
  } else {
    skyGradient = heavySmog
      ? 'linear-gradient(180deg, #0b132b 0%, #1b2244 48%, #262547 100%)'
      : 'linear-gradient(180deg, #071026 0%, #0f2347 50%, #16335e 100%)';
  }

  return {
    phase,
    hourDecimal,
    localTimeLabel,
    sunVisible,
    sunX,
    sunY,
    moonVisible,
    moonX,
    moonY,
    starOpacity,
    cloudOpacity,
    skyGradient,
    isLightSky: phase === 'day',
  };
}
