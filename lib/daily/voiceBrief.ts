import { AQI_THRESHOLDS, VOICE_BRIEF_LIMITS } from '@/lib/constants';
import { findBestWindowFromHourly } from '@/lib/daily/alertMessage';
import type { AirSnapshot, UserProfile } from '@/lib/schema';

export type VoiceBriefLang = 'hi' | 'mr' | 'en';

export const VOICE_LANG_TAGS: Record<VoiceBriefLang, string> = {
  hi: 'hi-IN',
  mr: 'mr-IN',
  en: 'en-IN',
};

export function findMatchingSpeechVoice(
  voices: SpeechSynthesisVoice[],
  lang: VoiceBriefLang,
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const preferredTag = VOICE_LANG_TAGS[lang].toLowerCase();
  const prefix = `${lang.toLowerCase()}-`;

  const exact = voices.find((v) => v.lang.toLowerCase() === preferredTag);
  if (exact) return exact;

  const prefixMatch = voices.find(
    (v) => v.lang.toLowerCase().startsWith(prefix) || v.lang.toLowerCase() === lang,
  );
  return prefixMatch ?? null;
}

function capWordsForShortBrief(text: string): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= VOICE_BRIEF_LIMITS.MAX_WORDS) return text.trim();
  return `${words.slice(0, VOICE_BRIEF_LIMITS.MAX_WORDS).join(' ')}.`;
}

export function buildVoiceBriefScript(
  snapshot: AirSnapshot,
  _profile: UserProfile,
  lang: VoiceBriefLang,
): string {
  const usAqi = Math.round(snapshot.current.usAqi);
  const city = snapshot.location.name;
  const bestWindow = findBestWindowFromHourly(snapshot.hourly);

  const kidsOkEn =
    usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO
      ? 'Keep kids indoors.'
      : usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION
        ? 'Shorten kids outdoor play.'
        : 'Kids outdoor play is fine.';

  const maskEn =
    usAqi >= AQI_THRESHOLDS.MASK_REQUIRED
      ? 'Wear an N95 mask outside.'
      : usAqi >= AQI_THRESHOLDS.MASK_RECOMMENDED
        ? 'Keep an N95 mask ready.'
        : 'No mask needed.';

  if (lang === 'hi') {
    const kidsHi =
      usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO
        ? 'बच्चों को घर के अंदर रखें।'
        : usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION
          ? 'बच्चों का बाहर खेलना कम रखें।'
          : 'बच्चे बाहर खेल सकते हैं।';
    const maskHi =
      usAqi >= AQI_THRESHOLDS.MASK_REQUIRED
        ? 'बाहर N95 मास्क पहनें।'
        : 'संवेदनशील लोग मास्क रखें।';
    return capWordsForShortBrief(
      `${city} में AQI ${usAqi} है। ${kidsHi} सबसे साफ समय ${bestWindow.label} है। ${maskHi}`,
    );
  }

  if (lang === 'mr') {
    const kidsMr =
      usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_NOGO
        ? 'मुलांना आज घरातच ठेवा.'
        : usAqi >= AQI_THRESHOLDS.KIDS_OUTDOOR_CAUTION
          ? 'मुलांचा बाहेरील खेळ कमी ठेवा.'
          : 'मुले बाहेर खेळू शकतात.';
    const maskMr =
      usAqi >= AQI_THRESHOLDS.MASK_REQUIRED
        ? 'बाहेर पडताना N95 मास्क वापरा.'
        : 'गरजेनुसार मास्क सोबत ठेवा.';
    return capWordsForShortBrief(
      `${city} मध्ये आजचा AQI ${usAqi} आहे. ${kidsMr} सर्वात स्वच्छ वेळ ${bestWindow.label} आहे. ${maskMr}`,
    );
  }

  return capWordsForShortBrief(
    `${city} AQI is ${usAqi}. ${kidsOkEn} Cleanest air window is ${bestWindow.label}. ${maskEn}`,
  );
}
