import { describe, expect, it } from 'vitest';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';
import {
  AIRNEST_BASE_SYSTEM_PROMPT,
  buildAssistantSystemPrompt,
  buildContextualFallbackResponse,
  isQuickSocialQuery,
  SAMPLE_CONVERSATIONS,
} from '@/lib/prompts';
import {
  ASSISTANT_RESPONSE_JSON_SCHEMA,
  AirSnapshotSchema,
  AssistantRequestSchema,
  AssistantStructuredResponseSchema,
  UserProfileSchema,
} from '@/lib/schema';
import { buildExposureContextPayload } from '@/lib/exposureContext';
import type { FamilyDoseMember } from '@/lib/doseCalc';
import { HOME_TEMPLATES } from '@/lib/homeTwin';
import { formatCityWeatherSummary } from '@/lib/indianLanguages';

describe('prompts and schemas', () => {
  it('validates the Delhi Winter Demo AQI 380 dataset against AirSnapshotSchema', () => {
    const demo = getDemoDelhiWinterSnapshot();
    const parsed = AirSnapshotSchema.safeParse(demo);
    expect(parsed.success).toBe(true);
    expect(demo.current.usAqi).toBe(380);
    expect(demo.hourly.length).toBe(48);
  });

  it('builds a grounded system prompt containing live AQI and profile context', () => {
    const demo = getDemoDelhiWinterSnapshot();
    const profile = UserProfileSchema.parse({});
    const prompt = buildAssistantSystemPrompt({ air: demo, profile, locale: 'hinglish' });
    expect(prompt).toContain('380');
    expect(prompt).toContain('Hinglish');
    expect(AIRNEST_BASE_SYSTEM_PROMPT).toContain('NOT a medical device');
    expect(
      buildAssistantSystemPrompt({
        air: demo,
        profile,
        locale: 'en',
        responseLanguage: 'bn',
      }),
    ).toContain('Respond in natural Bengali (বাংলা)');
  });

  it('uses the selected language in the local voice-chat fallback', () => {
    const demo = getDemoDelhiWinterSnapshot();
    const profile = UserProfileSchema.parse({});
    const fallback = buildContextualFallbackResponse({
      query: 'What is the current AQI?',
      air: demo,
      profile,
      locale: 'en',
      responseLanguage: 'bn',
    });

    expect(fallback.answer).toBe(formatCityWeatherSummary(demo, 'bn'));
  });

  it('validates all 5 sample conversations and fallback responses against AssistantStructuredResponseSchema', () => {
    for (const sample of SAMPLE_CONVERSATIONS) {
      const parsed = AssistantStructuredResponseSchema.safeParse(sample.assistantResponse);
      expect(parsed.success).toBe(true);
    }

    const demo = getDemoDelhiWinterSnapshot();
    const profile = UserProfileSchema.parse({});
    const maskFallback = buildContextualFallbackResponse({
      query: 'Which mask should I buy?',
      air: demo,
      profile,
      locale: 'en',
    });
    expect(AssistantStructuredResponseSchema.safeParse(maskFallback).success).toBe(true);
    expect(maskFallback.actionCard).toBeDefined();

    const tipsFallback = buildContextualFallbackResponse({
      query: 'Give me some quick tips in Hinglish please',
      air: demo,
      profile,
      locale: 'en',
    });
    expect(AssistantStructuredResponseSchema.safeParse(tipsFallback).success).toBe(true);
    expect(tipsFallback.actionCard).toBeUndefined();
    expect(tipsFallback.answer.length).toBeGreaterThan(20);

    const healthFallback = buildContextualFallbackResponse({
      query: 'Give me health tips for lungs and throat today',
      air: demo,
      profile: UserProfileSchema.parse({ members: ['kids', 'asthma'] }),
      locale: 'en',
    });
    expect(AssistantStructuredResponseSchema.safeParse(healthFallback).success).toBe(true);
    expect(healthFallback.actionCard).toBeUndefined();
    expect(healthFallback.answer).toContain('Protect breathing load');
    expect(healthFallback.safetyNotice).toBeDefined();

    const villageFallback = buildContextualFallbackResponse({
      query: 'gaon mein chulha aur dust se kaise bache',
      air: demo,
      profile: UserProfileSchema.parse({ areaType: 'village' }),
      locale: 'en',
    });
    expect(AssistantStructuredResponseSchema.safeParse(villageFallback).success).toBe(true);
    expect(villageFallback.answer).toContain('Chulha');

    // Verify Gemini JSON Schema + preferredProvider request schema + shared exposure context
    expect(ASSISTANT_RESPONSE_JSON_SCHEMA.required).toEqual(['answer']);
    const sampleMembers: FamilyDoseMember[] = [
      {
        id: 'c1',
        name: 'Aarav',
        ageGroup: 'child',
        weightKg: 26,
        indoorHours: 21,
        outdoorHours: 2.5,
        outdoorActivity: 'playing',
        indoorActivity: 'sitting',
        maskType: 'none',
        maskFit: 'standard',
        roomId: 'kids-room',
      },
    ];
    const exposureContext = buildExposureContextPayload({
      air: demo,
      familyMembers: sampleMembers,
      rooms: HOME_TEMPLATES['2bhk'].rooms,
      manualSensorPm25: null,
    });
    expect(exposureContext.familyDoses?.length).toBe(1);
    const reqParsed = AssistantRequestSchema.safeParse({
      messages: [{ role: 'user', content: 'Best room tonight?' }],
      profile,
      air: demo,
      locale: 'en',
      exposureContext,
      preferredProvider: 'gemini',
    });
    expect(reqParsed.success).toBe(true);
  });

  it('fast-paths casual greetings without intercepting real air or health questions', () => {
    expect(isQuickSocialQuery('hii')).toBe(true);
    expect(isQuickSocialQuery('Hi AirNest!')).toBe(true);
    expect(isQuickSocialQuery('namaste')).toBe(true);
    expect(isQuickSocialQuery('thanks')).toBe(true);
    expect(isQuickSocialQuery('hii aaj walk karu kya?')).toBe(false);
    expect(isQuickSocialQuery('which mask should I buy?')).toBe(false);

    const demo = getDemoDelhiWinterSnapshot();
    const profile = UserProfileSchema.parse({});
    const greeting = buildContextualFallbackResponse({
      query: 'hii',
      air: demo,
      profile,
      locale: 'en',
    });
    expect(AssistantStructuredResponseSchema.safeParse(greeting).success).toBe(true);
    expect(greeting.answer).toContain('380');
    expect(greeting.actionCard).toBeUndefined();
  });
});
