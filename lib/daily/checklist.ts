import { AQI_THRESHOLDS, CHECKLIST_CONFIG, PEAK_SMOG_WINDOWS } from '@/lib/constants';
import type { AirSnapshot, Locale, UserProfile } from '@/lib/schema';

export interface DailyChecklistTask {
  id: string;
  points: number;
  ugHrsSavedEstimate: number;
  title: string;
  detail: string;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffCalendarDays(earlierKey: string, laterKey: string): number {
  const [ey, em, ed] = earlierKey.split('-').map(Number);
  const [ly, lm, ld] = laterKey.split('-').map(Number);
  if (!ey || !em || !ed || !ly || !lm || !ld) return 0;
  const utcEarlier = Date.UTC(ey, em - 1, ed);
  const utcLater = Date.UTC(ly, lm - 1, ld);
  return Math.round((utcLater - utcEarlier) / 86_400_000);
}

/**
 * Resets streak if at least one full calendar day passed since `lastActiveDateKey`.
 * Called on app mount / day rollover.
 */
export function normalizeStreakForDate(
  lastActiveDateKey: string | null,
  currentStreak: number,
  todayKey: string,
): number {
  if (!lastActiveDateKey || currentStreak <= 0) return 0;
  const gap = diffCalendarDays(lastActiveDateKey, todayKey);
  if (gap > 1) return 0;
  return currentStreak;
}

/**
 * Computes updated streak when user completes/uncompletes a task today.
 */
export function updateStreakOnTaskToggle(params: {
  lastActiveDateKey: string | null;
  currentStreak: number;
  todayKey: string;
  completedCountToday: number;
}): { streak: number; lastActiveDateKey: string | null } {
  const { lastActiveDateKey, currentStreak, todayKey, completedCountToday } = params;
  const baseStreak = normalizeStreakForDate(lastActiveDateKey, currentStreak, todayKey);

  if (completedCountToday === 0) {
    // If today's only completion was unticked and today had started/extended the streak
    if (lastActiveDateKey === todayKey) {
      return {
        streak: Math.max(0, baseStreak - 1),
        lastActiveDateKey: baseStreak > 1 ? lastActiveDateKey : null,
      };
    }
    return { streak: baseStreak, lastActiveDateKey };
  }

  if (lastActiveDateKey === todayKey) {
    return { streak: Math.max(1, baseStreak), lastActiveDateKey: todayKey };
  }

  return {
    streak: baseStreak + 1,
    lastActiveDateKey: todayKey,
  };
}

function localize(locale: Locale, en: string, hi: string, hinglish: string): string {
  if (locale === 'hi') return hi;
  if (locale === 'hinglish') return hinglish;
  return en;
}

export function selectDailyChecklistTasks(
  snapshot: AirSnapshot,
  profile: UserProfile,
  locale: Locale,
  dateKey = getLocalDateKey(),
): DailyChecklistTask[] {
  const usAqi = Math.round(snapshot.current.usAqi);
  const hasSensitive =
    profile.members.includes('kids') ||
    profile.members.includes('elderly') ||
    profile.members.includes('pregnant') ||
    profile.members.includes('asthma');
  const openCommute =
    profile.commuteMode === 'walk' ||
    profile.commuteMode === 'bike' ||
    profile.commuteMode === 'two-wheeler' ||
    profile.commuteMode === 'bus';
  const highIndoorCooking = profile.cookingFuel === 'biomass' || profile.cookingFuel === 'lpg';

  const candidates: Array<DailyChecklistTask & { priority: number }> = [];

  if (usAqi >= AQI_THRESHOLDS.WINDOW_OPEN_MAX) {
    candidates.push({
      id: `${dateKey}:close-peak-windows`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 26,
      priority: 100,
      title: localize(
        locale,
        `Keep windows closed ${PEAK_SMOG_WINDOWS.MORNING_START_HOUR}–${PEAK_SMOG_WINDOWS.MORNING_END_HOUR} AM`,
        `सुबह ${PEAK_SMOG_WINDOWS.MORNING_START_HOUR}–${PEAK_SMOG_WINDOWS.MORNING_END_HOUR} बजे खिड़कियां बंद रखें`,
        `Subah ${PEAK_SMOG_WINDOWS.MORNING_START_HOUR}–${PEAK_SMOG_WINDOWS.MORNING_END_HOUR} AM windows band rakhein`,
      ),
      detail: localize(
        locale,
        `Outdoor AQI is ${usAqi} (limit ${AQI_THRESHOLDS.WINDOW_OPEN_MAX}).`,
        `बाहरी AQI ${usAqi} है (खिड़की सीमा ${AQI_THRESHOLDS.WINDOW_OPEN_MAX})।`,
        `Bahar AQI ${usAqi} hai (window limit ${AQI_THRESHOLDS.WINDOW_OPEN_MAX}).`,
      ),
    });
  }

  if (usAqi >= AQI_THRESHOLDS.MASK_REQUIRED || (openCommute && usAqi >= AQI_THRESHOLDS.MASK_RECOMMENDED)) {
    candidates.push({
      id: `${dateKey}:commute-mask`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 30,
      priority: 95,
      title: localize(
        locale,
        'Wear sealed mask for commute',
        'सफर के समय फिट मास्क पहनें',
        'Commute ke liye fitted mask pehnein',
      ),
      detail: localize(
        locale,
        `Commute (${profile.commuteMode}) during AQI ${usAqi}.`,
        `AQI ${usAqi} में ${profile.commuteMode} सफर।`,
        `AQI ${usAqi} par ${profile.commuteMode} travel ke liye.`,
      ),
    });
  }

  if (usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO || profile.homeType !== 'high-rise') {
    candidates.push({
      id: `${dateKey}:wet-mop`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 18,
      priority: 85,
      title: localize(
        locale,
        'Wet-mop floors instead of dry sweeping',
        'सूखी झाड़ू की जगह गीला पोंछा लगाएं',
        'Sukhi jhadu ki jagah geela pochha karein',
      ),
      detail: localize(
        locale,
        'Prevents settled dust from floating back indoors.',
        'जमी हुई धूल दोबारा हवा में नहीं उड़ती।',
        'Floor dust wapas room ki hawa me nahi udti.',
      ),
    });
  }

  if (usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO) {
    candidates.push({
      id: `${dateKey}:seal-door-gaps`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 24,
      priority: 90,
      title: localize(
        locale,
        'Seal door & balcony bottom gaps',
        'दरवाजे व बालकनी की दरारें सील करें',
        'Main door aur balcony ke gaps seal karein',
      ),
      detail: localize(
        locale,
        'Use a rolled cloth draft stopper while outside smog peaks.',
        'बाहर धुआं ज्यादा होने पर कपड़े से नीचे का गैप ढकें।',
        'Rolled towel se bahar ka dhuan andar aana rokein.',
      ),
    });
  }

  if (highIndoorCooking) {
    candidates.push({
      id: `${dateKey}:cooking-vent`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 22,
      priority: profile.cookingFuel === 'biomass' ? 92 : 75,
      title: localize(
        locale,
        'Ventilate stove & cover pans while cooking',
        'खाना बनाते समय एग्जॉस्ट चलाएं व बर्तन ढकें',
        'Cooking ke time exhaust chalayein aur lid lagayein',
      ),
      detail: localize(
        locale,
        `Reduces indoor smoke peaks from ${profile.cookingFuel} cooking.`,
        `रसोई (${profile.cookingFuel}) से उठने वाला धुआं कम रखता है।`,
        `${profile.cookingFuel} cooking se ghar ke andar smoke kam hota hai.`,
      ),
    });
  }

  if (hasSensitive && usAqi >= AQI_THRESHOLDS.SENSITIVE_CAUTION) {
    candidates.push({
      id: `${dateKey}:sensitive-indoors`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 28,
      priority: 88,
      title: localize(
        locale,
        'Schedule kids / seniors outdoors only in cleanest slot',
        'बच्चों/बुजुर्गों को केवल साफ समय में बाहर ले जाएं',
        'Kids/elderly ko sirf cleanest slot me bahar bhejein',
      ),
      detail: localize(
        locale,
        `Household priority active above AQI ${AQI_THRESHOLDS.SENSITIVE_CAUTION}.`,
        `AQI ${AQI_THRESHOLDS.SENSITIVE_CAUTION} से ऊपर परिवार सुरक्षा लागू।`,
        `AQI ${AQI_THRESHOLDS.SENSITIVE_CAUTION}+ par sensitive group protection.`,
      ),
    });
  }

  // Always-safe fallback actions so good/moderate air days still offer at least 3 meaningful tasks
  candidates.push(
    {
      id: `${dateKey}:cross-ventilate-clean`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 16,
      priority: usAqi < AQI_THRESHOLDS.WINDOW_OPEN_MAX ? 86 : 45,
      title: localize(
        locale,
        usAqi < AQI_THRESHOLDS.WINDOW_OPEN_MAX
          ? 'Cross-ventilate home for 20 min today'
          : 'Ventilate briefly only during cleanest forecast hour',
        usAqi < AQI_THRESHOLDS.WINDOW_OPEN_MAX
          ? 'आज 20 मिनट क्रॉस-वेंटिलेशन करें'
          : 'केवल सबसे साफ घंटे में ही थोड़ी देर हवा बदलें',
        usAqi < AQI_THRESHOLDS.WINDOW_OPEN_MAX
          ? 'Aaj 20 min cross-ventilation karein'
          : 'Sirf cleanest forecast hour par hi brief air flush karein',
      ),
      detail: localize(
        locale,
        'Keeps indoor CO2 and kitchen moisture balanced.',
        'कमरे की अंदरूनी हवा ताज़ा रखता है।',
        'Ghar ki indoor hawa fresh rakhta hai.',
      ),
    },
    {
      id: `${dateKey}:hydrate-check`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 12,
      priority: 40,
      title: localize(
        locale,
        'Check family forecast before evening outings',
        'शाम को निकलने से पहले शाम का AQI देखें',
        'Shaam ko nikalne se pehle hourly AQI check karein',
      ),
      detail: localize(
        locale,
        'Evening chill often lowers mixing height after sunset.',
        'शाम के बाद धुंध व प्रदूषण जमीन के पास रुक सकता है।',
        'Sunset ke baad traffic aur cooling se AQI badh sakta hai.',
      ),
    },
    {
      id: `${dateKey}:filter-rinse`,
      points: CHECKLIST_CONFIG.POINTS_PER_TASK,
      ugHrsSavedEstimate: 15,
      priority: 50,
      title: localize(
        locale,
        'Wipe window sills & AC/purifier pre-filter mesh',
        'खिड़की की चौखट व फ़िल्टर जाली पोंछें',
        'Window sill aur pre-filter mesh saaf karein',
      ),
      detail: localize(
        locale,
        'Improves indoor airflow without raising dust.',
        'धूल कम करके साफ हवा के बहाव को बनाए रखता है।',
        'Dust accumulate hone se rokta hai.',
      ),
    },
  );

  const unique: Array<DailyChecklistTask & { priority: number }> = [];
  const seen = new Set<string>();
  for (const item of candidates.sort((a, b) => b.priority - a.priority)) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }

  return unique
    .slice(0, CHECKLIST_CONFIG.MAX_TASKS)
    .map(({ priority: _priority, ...task }) => task);
}
