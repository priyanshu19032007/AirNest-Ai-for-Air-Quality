import { describe, expect, it } from 'vitest';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';
import { AQI_THRESHOLDS, CHECKLIST_CONFIG, HELPLINES_DEFAULT_EMPTY, VOICE_BRIEF_LIMITS } from '@/lib/constants';
import { buildDailyAlertMessage } from '@/lib/daily/alertMessage';
import {
  normalizeStreakForDate,
  selectDailyChecklistTasks,
  updateStreakOnTaskToggle,
} from '@/lib/daily/checklist';
import { buildVoiceBriefScript, findMatchingSpeechVoice } from '@/lib/daily/voiceBrief';
import { analyzeIcsForAirClashes, buildSampleFamilyIcs } from '@/lib/daily/calendarShield';
import { buildCivicLetter } from '@/lib/daily/letterTemplate';
import { evaluateCostGuide } from '@/lib/daily/costGuide';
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

  it('D2: picks 3-5 tasks matching rules and resets streak if a day is missed', () => {
    const highTasks = selectDailyChecklistTasks(makeSnapshot(220), DEMO_PROFILE, 'en', '2026-12-02');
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

  it('D3: builds concise voice brief under word limit and gracefully returns null for missing voices', () => {
    const snap = makeSnapshot(160);
    const en = buildVoiceBriefScript(snap, DEMO_PROFILE, 'en');
    const hi = buildVoiceBriefScript(snap, DEMO_PROFILE, 'hi');
    const mr = buildVoiceBriefScript(snap, DEMO_PROFILE, 'mr');

    expect(en.split(/\s+/).length).toBeLessThanOrEqual(VOICE_BRIEF_LIMITS.MAX_WORDS);
    expect(hi.length).toBeGreaterThan(10);
    expect(mr.length).toBeGreaterThan(10);

    const onlyEnglishVoices = [{ lang: 'en-US', name: 'English' } as SpeechSynthesisVoice];
    expect(findMatchingSpeechVoice(onlyEnglishVoices, 'en')?.lang).toBe('en-US');
    expect(findMatchingSpeechVoice(onlyEnglishVoices, 'mr')).toBeNull();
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
