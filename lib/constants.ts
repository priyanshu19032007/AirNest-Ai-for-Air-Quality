/**
 * Centralized domain thresholds, breakpoints, and conservative heuristic estimates
 * used across AirNest daily-life modules (D1-D7) and responsive layouts.
 *
 * Notice: No shop prices, brands, or helpline numbers are stored here.
 * Any mitigation benefit percentages are rough engineering estimates ("estimate")
 * derived from typical filtration guidance rather than guarantees for specific products.
 */

export const AQI_THRESHOLDS = {
  GOOD_MAX: 50,
  MODERATE_MAX: 100,
  KIDS_OUTDOOR_CAUTION: 101,
  KIDS_OUTDOOR_NOGO: 151,
  SENSITIVE_CAUTION: 101,
  WINDOW_OPEN_MAX: 100,
  WINDOW_OPEN_IDEAL: 50,
  MASK_RECOMMENDED: 101,
  MASK_REQUIRED: 151,
  VERY_UNHEALTHY_MIN: 201,
  HAZARDOUS_MIN: 301,
} as const;

export const PEAK_SMOG_WINDOWS = {
  MORNING_START_HOUR: 7,
  MORNING_END_HOUR: 10,
  EVENING_START_HOUR: 18,
  EVENING_END_HOUR: 22,
} as const;

export const VOICE_BRIEF_LIMITS = {
  MAX_ESTIMATED_SECONDS: 20,
  MAX_WORDS: 45,
} as const;

export const CALENDAR_SHIELD_CONFIG = {
  LOOKAHEAD_HOURS: 48,
  BETTER_SLOT_MAX_AQI: AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION - 1,
} as const;

export const CHECKLIST_CONFIG = {
  MIN_TASKS: 3,
  MAX_TASKS: 5,
  POINTS_PER_TASK: 10,
} as const;

export type LetterAskId =
  | 'avoid_outdoor_assembly'
  | 'reschedule_sports'
  | 'halt_open_burning_dust'
  | 'clean_air_waiting_room';

export interface LetterAskOption {
  id: LetterAskId;
  thresholdAqi: number;
  label: {
    en: string;
    hi: string;
    hinglish: string;
  };
  askSentence: {
    en: string;
    hi: string;
  };
}

export const LETTER_ASK_OPTIONS: readonly LetterAskOption[] = [
  {
    id: 'avoid_outdoor_assembly',
    thresholdAqi: AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION,
    label: {
      en: `Move morning assembly indoors above AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION}`,
      hi: `AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION} से ऊपर सुबह की असेंबली घर के अंदर/हॉल में करें`,
      hinglish: `AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION}+ pe morning assembly indoors shift karein`,
    },
    askSentence: {
      en: `Please avoid outdoor morning assembly when local AQI is above ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION} and hold it in an indoor hall or classroom instead.`,
      hi: `कृपया स्थानीय AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION} से अधिक होने पर बाहरी असेंबली बंद रखें और इसे कमरे या हॉल के अंदर आयोजित करें।`,
    },
  },
  {
    id: 'reschedule_sports',
    thresholdAqi: AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO,
    label: {
      en: `Reschedule outdoor sports above AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO}`,
      hi: `AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO} से ऊपर बाहरी खेल बाद में रखें`,
      hinglish: `AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO}+ pe outdoor sports reschedule karein`,
    },
    askSentence: {
      en: `Please reschedule strenuous outdoor sports whenever local AQI exceeds ${AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO}, prioritizing lower-AQI afternoon hours shown in local forecasts.`,
      hi: `जब स्थानीय AQI ${AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO} से अधिक हो, तो कृपया कठिन बाहरी खेलों को दिन के कम AQI वाले समय पर स्थानांतरित करें।`,
    },
  },
  {
    id: 'halt_open_burning_dust',
    thresholdAqi: AQI_THRESHOLDS.WINDOW_OPEN_MAX,
    label: {
      en: `Stop waste burning & dry sweeping above AQI ${AQI_THRESHOLDS.WINDOW_OPEN_MAX}`,
      hi: `AQI ${AQI_THRESHOLDS.WINDOW_OPEN_MAX} से ऊपर कचरा जलाना व सूखी झाड़ू रोकें`,
      hinglish: `AQI ${AQI_THRESHOLDS.WINDOW_OPEN_MAX}+ pe burning aur sukhi jhadu rokein`,
    },
    askSentence: {
      en: `Please enforce strict no-open-burning rules and switch dry sweeping to wet mopping/sprinkling while AQI stays above ${AQI_THRESHOLDS.WINDOW_OPEN_MAX}.`,
      hi: `जब तक AQI ${AQI_THRESHOLDS.WINDOW_OPEN_MAX} से ऊपर है, कृपया खुले में कचरा जलाने पर रोक लगाएं और सूखी झाड़ू की जगह गीला पोंछा या छिड़काव करवाएं।`,
    },
  },
  {
    id: 'clean_air_waiting_room',
    thresholdAqi: AQI_THRESHOLDS.MASK_REQUIRED,
    label: {
      en: `Keep a filtered indoor room open above AQI ${AQI_THRESHOLDS.MASK_REQUIRED}`,
      hi: `AQI ${AQI_THRESHOLDS.MASK_REQUIRED} से ऊपर साफ हवा वाला कक्ष खोलें`,
      hinglish: `AQI ${AQI_THRESHOLDS.MASK_REQUIRED}+ pe clean-air room provide karein`,
    },
    askSentence: {
      en: `During hours when AQI reaches ${AQI_THRESHOLDS.MASK_REQUIRED} or higher, please keep doors and windows closed in a designated shared room for children and older residents.`,
      hi: `जब AQI ${AQI_THRESHOLDS.MASK_REQUIRED} या उससे अधिक हो, तो कृपया बच्चों व बुजुर्गों के लिए एक बंद और स्वच्छ हवा वाला साझा कक्ष उपलब्ध रखें।`,
    },
  },
] as const;

export type CostOptionId = 'n95_mask' | 'diy_box_fan_filter' | 'hepa_purifier';

export interface CostOptionSpec {
  id: CostOptionId;
  /** Conservative indoor/commute exposure reduction estimate (always displayed as "estimate") */
  estimatedBenefitPct: number;
  isEstimate: true;
  scope: 'commute_outdoor' | 'single_room';
  label: {
    en: string;
    hi: string;
    hinglish: string;
  };
  benefitNote: {
    en: string;
    hi: string;
    hinglish: string;
  };
}

export const COST_OPTION_SPECS: readonly CostOptionSpec[] = [
  {
    id: 'n95_mask',
    estimatedBenefitPct: 80,
    isEstimate: true,
    scope: 'commute_outdoor',
    label: {
      en: 'N95 / KF94 respirator mask (user price)',
      hi: 'N95 / KF94 मास्क (आपका स्थानीय मूल्य)',
      hinglish: 'N95 / KF94 mask (local price)',
    },
    benefitNote: {
      en: 'Estimate: up to ~80% outdoor commute particle reduction when sealed well.',
      hi: 'अनुमान (estimate): सही फिट होने पर बाहर के कणों से ~80% तक बचाव।',
      hinglish: 'Estimate: sahi fit ho toh outdoor commute me ~80% dust/smoke filter.',
    },
  },
  {
    id: 'diy_box_fan_filter',
    estimatedBenefitPct: 50,
    isEstimate: true,
    scope: 'single_room',
    label: {
      en: 'DIY box-fan + filter parts (user price)',
      hi: 'DIY बॉक्स-फैन + फ़िल्टर पार्ट्स (आपका मूल्य)',
      hinglish: 'DIY box-fan + filter parts (local price)',
    },
    benefitNote: {
      en: 'Estimate: ~50% single-room PM2.5 drop when fan + tight seal run in closed room.',
      hi: 'अनुमान (estimate): बंद कमरे में ~50% तक PM2.5 में कमी का अनुमान।',
      hinglish: 'Estimate: band room me ~50% indoor PM2.5 kam karne ka anuman.',
    },
  },
  {
    id: 'hepa_purifier',
    estimatedBenefitPct: 75,
    isEstimate: true,
    scope: 'single_room',
    label: {
      en: 'HEPA room air purifier (user price)',
      hi: 'HEPA रूम एयर प्यूरीफायर (आपका मूल्य)',
      hinglish: 'HEPA room purifier (local price)',
    },
    benefitNote: {
      en: 'Estimate: ~75% continuous single-room PM2.5 drop with doors kept closed.',
      hi: 'अनुमान (estimate): बंद कमरे में लगातार चलाने पर ~75% तक PM2.5 कमी।',
      hinglish: 'Estimate: closed room me continuous use par ~75% indoor drop.',
    },
  },
] as const;

export const HELPLINES_DEFAULT_EMPTY = [] as const;

export const TEST_VIEWPORT_WIDTHS = [320, 375, 768, 1024, 1440, 1920, 3840] as const;
