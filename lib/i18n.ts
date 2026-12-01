import en from '@/messages/en.json';
import hi from '@/messages/hi.json';
import hinglish from '@/messages/hinglish.json';
import type { Locale } from './schema';

export type Messages = typeof en;

export const MESSAGES_BY_LOCALE: Record<Locale, Messages> = {
  en,
  hi,
  hinglish,
};

export const LOCALE_LABELS: Record<Locale, { label: string; native: string; speechLang: string }> = {
  en: { label: 'EN', native: 'English', speechLang: 'en-IN' },
  hi: { label: 'हिं', native: 'हिंदी', speechLang: 'hi-IN' },
  hinglish: { label: 'Hinglish', native: 'Hinglish', speechLang: 'en-IN' },
};
