import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';
import {
  AQI_THRESHOLDS,
  CHECKLIST_CONFIG,
  HELPLINES_DEFAULT_EMPTY,
  VOICE_BRIEF_LIMITS,
} from '@/lib/constants';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import {
  getReminderTargetTimestamp,
  isDailyAlertDue,
  scheduleAtTimestamp,
} from '@/lib/daily/alertSchedule';
import {
  normalizeStreakForDate,
  selectDailyChecklistTasks,
  updateStreakOnTaskToggle,
} from '@/lib/daily/checklist';
import { buildVoiceBriefScript } from '@/lib/daily/voiceBrief';
import { analyzeIcsForAirClashes, buildSampleFamilyIcs } from '@/lib/daily/calendarShield';
import { buildCivicLetter } from '@/lib/daily/letterTemplate';
import { evaluateCostGuide } from '@/lib/daily/costGuide';
import {
  CITY_SUMMARY_LANGUAGES,
  formatCityWeatherSummary,
  INDIAN_LANGUAGES,
} from '@/lib/indianLanguages';
import { getTtsLanguage, getTtsVoices, normalizeRegionalSpeechText } from '@/lib/speech';
import {
  buildSafeContactHref,
  createHelplineEntry,
  INITIAL_HELPLINES,
} from '@/lib/daily/helplines';
import type { AirSnapshot, UserProfile } from '@/lib/schema';

const DEMO_PROFILE: UserProfile = {
  members: ['kids', 'elderly'],
  areaType: 'city',
  homeType: 'flat',
  commuteMode: 'bike',
  cookingFuel: 'lpg',
  devices: ['exhaust'],
  budget: 'low',
  onboardingComplete: true,
};

function makeSnapshot(usAqi: number): AirSnapshot {
  const base = getDemoDelhiWinterSnapshot();
  return {
    ...base,
    current: {
      ...base.current,
      usAqi,
      pm25: Math.round(usAqi * 0.55),
    },
    hourly: base.hourly.map((pt, idx) => ({
      ...pt,
      usAqi: idx === 10 || idx === 11 ? Math.min(85, usAqi) : usAqi,
      pm25: idx === 10 || idx === 11 ? 25 : Math.round(usAqi * 0.55),
    })),
  };
}

describe('Daily Features D1-D7 pure modules', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('D1: generates rule-based alert across locales and encodes WhatsApp URL', () => {
    const snap = makeSnapshot(180);
    const en = buildDailyAlertMessage(snap, DEMO_PROFILE, 'en');
    const hi = buildDailyAlertMessage(snap, DEMO_PROFILE, 'hi');
    const hg = buildDailyAlertMessage(snap, DEMO_PROFILE, 'hinglish');

    expect(en.kidsOutdoorAllowed).toBe('no');
    expect(en.message).toContain(snap.location.name);
    expect(en.message).toContain('180');
    expect(en.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(hi.message).toContain('मास्क');
    expect(hg.message).toContain('Kids outdoor?');
  });

  it('D1: schedules one alert per local day and builds a five-line summary in all 22 languages', () => {
    const before = new Date(2026, 11, 2, 7, 29);
    const atTime = new Date(2026, 11, 2, 7, 30);
    const todayKey = '2026-12-02';

    expect(isDailyAlertDue(before, '07:30', null)).toBe(false);
    expect(isDailyAlertDue(atTime, '07:30', null)).toBe(true);
    expect(isDailyAlertDue(atTime, '07:30', todayKey)).toBe(false);
    expect(isDailyAlertDue(atTime, '25:30', null)).toBe(false);
    expect(INDIAN_LANGUAGES).toHaveLength(22);
    expect(CITY_SUMMARY_LANGUAGES).toHaveLength(23);

    const snapshot = makeSnapshot(180);
    expect(formatCityWeatherSummary(snapshot, 'en')).toContain('180');
    expect(formatCityWeatherSummary(snapshot, 'bn')).toContain(
      new Intl.NumberFormat('bn-IN', { maximumFractionDigits: 0, useGrouping: false }).format(180),
    );
    for (const language of CITY_SUMMARY_LANGUAGES) {
      const summary = formatCityWeatherSummary(snapshot, language.code);
      expect(summary.split('\n')).toHaveLength(5);
      expect(summary).toContain(snapshot.location.name);
    }
  });

  it('D1: fires the reminder at its exact 12-hour scheduled timestamp', () => {
    const now = new Date(2026, 11, 3, 7, 29, 59, 999);
    const targetEpochMs = getReminderTargetTimestamp(7, 30, 'AM', now.getTime());
    let firedAt: number | null = null;
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const cancel = scheduleAtTimestamp(targetEpochMs, () => {
      firedAt = Date.now();
    });

    vi.advanceTimersByTime(0);
    expect(firedAt).toBeNull();
    vi.advanceTimersByTime(1);
    expect(firedAt).toBe(targetEpochMs);
    cancel();

    const noon = new Date(2026, 11, 3, 7, 0).getTime();
    expect(getReminderTargetTimestamp(12, 0, 'AM', noon)).toBe(
      new Date(2026, 11, 4, 0, 0).getTime(),
    );
    expect(getReminderTargetTimestamp(12, 0, 'PM', noon)).toBe(
      new Date(2026, 11, 3, 12, 0).getTime(),
    );
  });

  it('D2: picks 3-5 tasks matching rules and resets streak if a day is missed', () => {
    const highTasks = selectDailyChecklistTasks(
      makeSnapshot(220),
      DEMO_PROFILE,
      'en',
      '2026-12-02',
    );
    const goodTasks = selectDailyChecklistTasks(makeSnapshot(35), DEMO_PROFILE, 'en', '2026-12-02');

    expect(highTasks.length).toBeGreaterThanOrEqual(CHECKLIST_CONFIG.MIN_TASKS);
    expect(highTasks.length).toBeLessThanOrEqual(CHECKLIST_CONFIG.MAX_TASKS);
    expect(goodTasks.length).toBeGreaterThanOrEqual(CHECKLIST_CONFIG.MIN_TASKS);
    expect(goodTasks.length).toBeLessThanOrEqual(CHECKLIST_CONFIG.MAX_TASKS);

    expect(normalizeStreakForDate('2026-12-01', 4, '2026-12-02')).toBe(4);
    expect(normalizeStreakForDate('2026-11-30', 4, '2026-12-02')).toBe(0);

    const toggled = updateStreakOnTaskToggle({
      lastActiveDateKey: '2026-11-30',
      currentStreak: 4,
      todayKey: '2026-12-02',
      completedCountToday: 1,
    });
    expect(toggled.streak).toBe(1);
    expect(toggled.lastActiveDateKey).toBe('2026-12-02');
  });

  it('D3: builds concise voice briefs and exposes the configured Indian TTS voices', () => {
    const snap = makeSnapshot(160);
    const en = buildVoiceBriefScript(snap, DEMO_PROFILE, 'en');
    const hi = buildVoiceBriefScript(snap, DEMO_PROFILE, 'hi');
    const mr = buildVoiceBriefScript(snap, DEMO_PROFILE, 'mr');

    expect(en.split(/\s+/).length).toBeLessThanOrEqual(VOICE_BRIEF_LIMITS.MAX_WORDS);
    expect(hi.length).toBeGreaterThan(10);
    expect(mr.length).toBeGreaterThan(10);

    expect(getTtsVoices('hi').map((voice) => voice.id)).toEqual([
      'hi-IN-MadhurNeural',
      'hi-IN-SwaraNeural',
    ]);
    expect(getTtsVoices('en').map((voice) => voice.id)).toEqual([
      'en-IN-PrabhatNeural',
      'en-IN-NeerjaNeural',
    ]);
    expect(getTtsVoices('gu').map((voice) => voice.id)).toEqual([
      'gu-IN-NiranjanNeural',
      'gu-IN-DhwaniNeural',
    ]);
    expect(getTtsVoices('kn').map((voice) => voice.id)).toEqual([
      'kn-IN-GaganNeural',
      'kn-IN-SapnaNeural',
    ]);
    expect(getTtsVoices('ml').map((voice) => voice.id)).toEqual([
      'ml-IN-MidhunNeural',
      'ml-IN-SobhanaNeural',
    ]);
    expect(getTtsVoices('ur').map((voice) => voice.id)).toEqual([
      'ur-IN-SalmanNeural',
      'ur-IN-GulNeural',
    ]);
    expect(getTtsVoices('pa').map((voice) => voice.id)).toEqual(['gtts:pa']);
    expect(getTtsVoices('as').map((voice) => voice.id)).toEqual(['facebook/mms-tts-asm']);
    expect(getTtsVoices('brx').map((voice) => voice.id)).toEqual(['facebook/mms-tts-brx']);
    expect(getTtsVoices('doi').map((voice) => voice.id)).toEqual(['facebook/mms-tts-doi']);
    expect(getTtsVoices('ks').map((voice) => voice.id)).toEqual(['facebook/mms-tts-kas']);
    expect(getTtsVoices('kok').map((voice) => voice.id)).toEqual(['facebook/mms-tts-kok']);
    expect(getTtsVoices('mai').map((voice) => voice.id)).toEqual(['facebook/mms-tts-mai']);
    expect(getTtsVoices('mni').map((voice) => voice.id)).toEqual(['facebook/mms-tts-mni']);
    expect(getTtsVoices('or').map((voice) => voice.id)).toEqual(['facebook/mms-tts-ory']);
    expect(getTtsVoices('sa').map((voice) => voice.id)).toEqual(['facebook/mms-tts-san']);
    expect(getTtsVoices('sat').map((voice) => voice.id)).toEqual(['facebook/mms-tts-sat']);
    expect(getTtsVoices('sd').map((voice) => voice.id)).toEqual(['facebook/mms-tts-snd']);
    expect(CITY_SUMMARY_LANGUAGES.every(({ code }) => getTtsVoices(code).length > 0)).toBe(true);
    expect(getTtsLanguage('hi-IN-MadhurNeural')).toBe('hi-IN');
    expect(getTtsLanguage('mr-IN-ManoharNeural')).toBe('mr-IN');
    expect(getTtsLanguage('en-IN-NeerjaNeural')).toBe('en-IN');
    expect(getTtsLanguage('facebook/mms-tts-asm')).toBe('as-IN');
    expect(getTtsLanguage('gtts:ne')).toBe('ne-IN');
  });

  it('D3: normalizes measurements and abbreviations for regional speech', () => {
    expect(normalizeRegionalSpeechText('AQI 120 / 15 µg/m³, 22°C, wind 4 km/h')).toBe(
      'air quality index 120, 15 micrograms per cubic meter, 22 degrees Celsius, wind 4 kilometers per hour',
    );
  });

  it('D4: parses sample .ics on device and flags >= 1 clash above kids threshold', () => {
    const snap = makeSnapshot(210);
    const ics = buildSampleFamilyIcs(snap);
    const result = analyzeIcsForAirClashes(ics, snap, 'en');

    expect(result.error).toBeNull();
    expect(result.totalParsed).toBe(2);
    expect(result.clashes.length).toBeGreaterThanOrEqual(1);
    expect(result.clashes[0].peakAqi).toBeGreaterThanOrEqual(AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION);
    expect(result.clashes[0].betterSlotLabel).toBeTruthy();
    expect(result.parentsGroupMessage).toContain(snap.location.name);
  });

  it('D4: reports invalid calendar text as an import error', () => {
    const result = analyzeIcsForAirClashes('not a calendar', makeSnapshot(180), 'en');
    expect(result.error).toBeTruthy();
    expect(result.totalParsed).toBe(0);
  });

  it('D5: builds school/society letter strictly from provided city, date, AQI, and ask', () => {
    const enLetter = buildCivicLetter({
      city: 'Nagpur',
      dateLabel: '2 Dec 2026',
      currentAqi: 172,
      pm25: 88,
      askId: 'avoid_outdoor_assembly',
      language: 'en',
      recipientType: 'school',
    });
    const hiLetter = buildCivicLetter({
      city: 'Nagpur',
      dateLabel: '2 Dec 2026',
      currentAqi: 172,
      pm25: 88,
      askId: 'reschedule_sports',
      language: 'hi',
      recipientType: 'society',
    });

    expect(enLetter.fullText).toContain('Nagpur');
    expect(enLetter.fullText).toContain('172');
    expect(enLetter.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(hiLetter.fullText).toContain('Nagpur');
    expect(hiLetter.fullText).toContain('RWA');
  });

  it('D6: updates best value for budget dynamically when prices change and keeps estimate tag', () => {
    const empty = evaluateCostGuide({}, 500);
    expect(empty.bestValueId).toBeNull();

    const first = evaluateCostGuide(
      { n95_mask: 200, diy_box_fan_filter: 1500, hepa_purifier: 9000 },
      2000,
    );
    expect(first.bestValueId).toBe('n95_mask');
    expect(first.items.every((i) => i.isEstimate)).toBe(true);

    const changed = evaluateCostGuide(
      { n95_mask: 5000, diy_box_fan_filter: 1000, hepa_purifier: 9000 },
      2000,
    );
    expect(changed.bestValueId).toBe('diy_box_fan_filter');
  });

  it('D7: ships empty and rejects unsafe javascript: links', () => {
    expect(HELPLINES_DEFAULT_EMPTY).toEqual([]);
    expect(INITIAL_HELPLINES).toEqual([]);

    expect(createHelplineEntry('Unsafe Desk', 'javascript:alert(1)')).toBeNull();
    const safeLink = createHelplineEntry('CPCB Portal', 'https://cpcb.nic.in');
    const safePhone = createHelplineEntry('Local Ward', '+91 999 000 1111');

    expect(safeLink).not.toBeNull();
    expect(safePhone).not.toBeNull();
    if (safeLink) expect(buildSafeContactHref(safeLink)).toBe('https://cpcb.nic.in/');
    if (safePhone) expect(buildSafeContactHref(safePhone)).toBe('tel:+919990001111');
  });
});
