import { z } from 'zod';

export const AqiTierSchema = z.enum(['good', 'moderate', 'unhealthy', 'hazardous']);
export type AqiTier = z.infer<typeof AqiTierSchema>;

export const LocaleSchema = z.enum([
  'en',
  'as',
  'bn',
  'brx',
  'doi',
  'gu',
  'hi',
  'kn',
  'ks',
  'kok',
  'mai',
  'ml',
  'mni',
  'mr',
  'ne',
  'or',
  'pa',
  'sa',
  'sat',
  'sd',
  'ta',
  'te',
  'ur',
  'hinglish',
]);
export type Locale = z.infer<typeof LocaleSchema>;

export const HouseholdMemberSchema = z.enum(['kids', 'elderly', 'pregnant', 'asthma', 'pets']);
export type HouseholdMember = z.infer<typeof HouseholdMemberSchema>;

export const HomeTypeSchema = z.enum(['flat', 'independent', 'high-rise']);
export type HomeType = z.infer<typeof HomeTypeSchema>;

export const AreaTypeSchema = z.enum(['city', 'town', 'village']);
export type AreaType = z.infer<typeof AreaTypeSchema>;

export const CommuteModeSchema = z.enum(['walk', 'bike', 'bus', 'metro', 'car', 'two-wheeler']);
export type CommuteMode = z.infer<typeof CommuteModeSchema>;

export const CookingFuelSchema = z.enum(['lpg', 'induction', 'biomass']);
export type CookingFuel = z.infer<typeof CookingFuelSchema>;

export const DeviceSchema = z.enum(['purifier', 'ac', 'exhaust', 'none']);
export type ExistingDevice = z.infer<typeof DeviceSchema>;

export const BudgetLevelSchema = z.enum(['zero', 'low', 'medium', 'premium']);
export type BudgetLevel = z.infer<typeof BudgetLevelSchema>;

export const UserProfileSchema = z.object({
  members: z.array(HouseholdMemberSchema).default(['kids']),
  areaType: AreaTypeSchema.default('city'),
  homeType: HomeTypeSchema.default('flat'),
  commuteMode: CommuteModeSchema.default('metro'),
  cookingFuel: CookingFuelSchema.default('lpg'),
  devices: z.array(DeviceSchema).default(['exhaust']),
  budget: BudgetLevelSchema.default('low'),
  onboardingComplete: z.boolean().default(false),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const HourlyForecastPointSchema = z.object({
  time: z.string(),
  pm25: z.number(),
  pm10: z.number(),
  no2: z.number(),
  o3: z.number(),
  co: z.number(),
  usAqi: z.number(),
  euAqi: z.number(),
  temperature: z.number(),
  humidity: z.number(),
  windSpeed: z.number(),
  windDirection: z.number(),
  boundaryLayerHeight: z.number(),
  visibility: z.number(),
});
export type HourlyForecastPoint = z.infer<typeof HourlyForecastPointSchema>;

export const InversionLevelSchema = z.enum(['Low', 'Moderate', 'High', 'Severe']);
export type InversionLevel = z.infer<typeof InversionLevelSchema>;

export const AirSnapshotSchema = z.object({
  location: z.object({
    name: z.string(),
    country: z.string().default(''),
    lat: z.number(),
    lon: z.number(),
    utcOffsetSeconds: z.number().optional(),
    stationName: z.string().optional(),
  }),
  source: z.enum(['open-meteo', 'waqi', 'openaq', 'demo']),
  fetchedAt: z.string(),
  isDemo: z.boolean().default(false),
  current: z.object({
    usAqi: z.number(),
    euAqi: z.number(),
    pm25: z.number(),
    pm10: z.number(),
    no2: z.number(),
    o3: z.number(),
    co: z.number(),
    temperature: z.number(),
    humidity: z.number(),
    windSpeed: z.number(),
    windDirection: z.number(),
    boundaryLayerHeight: z.number(),
    visibility: z.number(),
    surfacePressure: z.number(),
    dominantPollutant: z.string(),
    inversionRisk: InversionLevelSchema,
    inversionReason: z.string(),
  }),
  hourly: z.array(HourlyForecastPointSchema),
});
export type AirSnapshot = z.infer<typeof AirSnapshotSchema>;

export const GeocodeResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  admin1: z.string().optional(),
  district: z.string().optional(),
  country: z.string().optional(),
  placeType: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
});
export type GeocodeResult = z.infer<typeof GeocodeResultSchema>;

export const AssistantActionCardSchema = z.object({
  title: z.string().min(2),
  steps: z.array(z.string()).min(1).max(6),
  impact: z.object({
    pm25: z.string(),
    co2: z.string(),
    cigEq: z.string(),
  }),
  cost: z.string(),
  effort: z.enum(['Low', 'Medium', 'High']),
  dose: z
    .object({
      person: z.string(),
      before: z.string(),
      after: z.string(),
    })
    .optional(),
  room: z.string().optional(),
  calendarImpact: z.string().optional(),
});
export type AssistantActionCard = z.infer<typeof AssistantActionCardSchema>;

export const AssistantStructuredResponseSchema = z.object({
  answer: z.string().min(2),
  whyItWorks: z.string().min(2).optional(),
  actionCard: AssistantActionCardSchema.optional(),
  safetyNotice: z.string().optional(),
});
export type AssistantStructuredResponse = z.infer<typeof AssistantStructuredResponseSchema>;

export const AssistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(1500),
});

export const ExposureContextSchema = z
  .object({
    familyDoses: z
      .array(
        z.object({
          name: z.string(),
          ageGroup: z.string(),
          totalDoseUg: z.number(),
          dosePerKg: z.number(),
        }),
      )
      .optional(),
    homeRooms: z
      .array(
        z.object({
          name: z.string(),
          estimatedPm25: z.number(),
        }),
      )
      .optional(),
    cleanestRoom: z.string().optional(),
    calendarClashes: z.array(z.string()).optional(),
  })
  .optional();

export type ExposureContext = z.infer<typeof ExposureContextSchema>;

export const AssistantProviderSchema = z.enum(['auto', 'gemini', 'anthropic']);
export type AssistantProvider = z.infer<typeof AssistantProviderSchema>;

export const AssistantRequestSchema = z.object({
  messages: z.array(AssistantMessageSchema).min(1).max(12),
  profile: UserProfileSchema,
  air: AirSnapshotSchema,
  locale: LocaleSchema.default('en'),
  exposureContext: ExposureContextSchema,
  preferredProvider: AssistantProviderSchema.optional(),
  responseLanguage: z.string().max(12).optional(),
});
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;

/**
 * Plain JSON Schema passed to Gemini Interactions API `response_format.schema`
 * so the model always responds with validated AirNest structured JSON.
 */
export const ASSISTANT_RESPONSE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    whyItWorks: { type: 'string' },
    safetyNotice: { type: 'string' },
    actionCard: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        steps: { type: 'array', items: { type: 'string' } },
        impact: {
          type: 'object',
          properties: {
            pm25: { type: 'string' },
            co2: { type: 'string' },
            cigEq: { type: 'string' },
          },
          required: ['pm25', 'co2', 'cigEq'],
        },
        cost: { type: 'string' },
        effort: { type: 'string', enum: ['Low', 'Medium', 'High'] },
        dose: {
          type: 'object',
          properties: {
            person: { type: 'string' },
            before: { type: 'string' },
            after: { type: 'string' },
          },
          required: ['person', 'before', 'after'],
        },
        room: { type: 'string' },
        calendarImpact: { type: 'string' },
      },
      required: ['title', 'steps', 'impact', 'cost', 'effort'],
    },
  },
  required: ['answer'],
};
