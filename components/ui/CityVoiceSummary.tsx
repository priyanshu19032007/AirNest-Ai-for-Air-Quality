'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, Volume2 } from 'lucide-react';
import { CITY_SUMMARY_LANGUAGES, formatCityWeatherSummary } from '@/lib/indianLanguages';
import {
  getTtsVoices,
  preloadBrowserSpeechVoices,
  prefetchSpeech,
  speakText,
  type SpeechPlayback,
  type TtsVoiceStyle,
} from '@/lib/speech';
import type { AirSnapshot } from '@/lib/schema';
import { useProfileStore } from '@/store/useProfile';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface CityVoiceSummaryProps {
  snapshot: AirSnapshot;
  variant?: 'hero' | 'chat';
  onVoiceQuestion?: (
    spoken: string,
    summary: string,
    language: (typeof CITY_SUMMARY_LANGUAGES)[number]['code'],
    voice: string | null,
  ) => void;
}

export function CityVoiceSummary({
  snapshot,
  variant = 'chat',
  onVoiceQuestion,
}: CityVoiceSummaryProps) {
  const selectedLanguage = useProfileStore((state) => state.citySummaryLanguage);
  const setCitySummaryLanguage = useProfileStore((state) => state.setCitySummaryLanguage);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [speechGender, setSpeechGender] = useState<TtsVoiceStyle>('Female');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speechRequestRef = useRef<AbortController | null>(null);
  const speechPlaybackRef = useRef<SpeechPlayback | null>(null);

  const language =
    CITY_SUMMARY_LANGUAGES.find((item) => item.code === selectedLanguage) ??
    CITY_SUMMARY_LANGUAGES[0];
  const summary = formatCityWeatherSummary(snapshot, language.code);
  const isHero = variant === 'hero';
  const speechVoices = getTtsVoices(language.code);
  const selectedVoice =
    speechVoices.find((item) => item.gender === speechGender) ?? speechVoices[0];

  useEffect(() => {
    preloadBrowserSpeechVoices();
  }, []);

  useEffect(() => {
    if (['en', 'hi', 'mr'].includes(language.code) || !selectedVoice) return;

    const timerId = window.setTimeout(() => {
      void prefetchSpeech(summary, selectedVoice.id).catch(() => {
        // Prefetch is optional; on-demand playback retries and reports any error.
      });
    }, 500);
    return () => window.clearTimeout(timerId);
  }, [language.code, selectedVoice, summary]);

  useEffect(
    () => () => {
      speechRequestRef.current?.abort();
      speechPlaybackRef.current?.stop();
    },
    [],
  );

  const speakSummary = async () => {
    if (!selectedVoice) return;
    speechRequestRef.current?.abort();
    speechPlaybackRef.current?.stop();
    const controller = new AbortController();
    speechRequestRef.current = controller;
    setSpeechLoading(true);
    setVoiceError(null);

    try {
      const playback = await speakText(summary, selectedVoice.id, controller.signal);
      speechPlaybackRef.current = playback;
      playback.addEventListener(
        'ended',
        () => {
          if (speechPlaybackRef.current === playback) {
            speechPlaybackRef.current = null;
            setSpeaking(false);
          }
        },
        { once: true },
      );
      playback.addEventListener(
        'error',
        () => {
          if (speechPlaybackRef.current === playback) {
            speechPlaybackRef.current = null;
            setSpeaking(false);
            setVoiceError('Audio playback stopped unexpectedly.');
          }
        },
        { once: true },
      );
      setSpeaking(true);
    } catch (error) {
      if (!controller.signal.aborted) {
        setVoiceError(error instanceof Error ? error.message : 'Could not create speech audio.');
      }
    } finally {
      if (speechRequestRef.current === controller) {
        speechRequestRef.current = null;
        setSpeechLoading(false);
      }
    }
  };

  const stopSummary = () => {
    speechRequestRef.current?.abort();
    speechRequestRef.current = null;
    speechPlaybackRef.current?.stop();
    speechPlaybackRef.current = null;
    setSpeechLoading(false);
    setSpeaking(false);
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError(
        'Voice input is not supported in this browser. You can still read the summary.',
      );
      return;
    }

    const recognition = new Recognition();
    recognition.lang = language.speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? '';
      if (!spoken) return;
      onVoiceQuestion?.(spoken, summary, language.code, selectedVoice?.id ?? null);
      if (!onVoiceQuestion) void speakSummary();
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError(
        'Voice input may not support this language, or microphone permission was blocked. Try again or read the summary.',
      );
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setVoiceError(null);
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError(
        'Could not start voice input. Check microphone permission and language support.',
      );
    }
  };

  const surfaceClass = isHero
    ? 'border-slate-200 bg-white/85 dark:border-slate-700 dark:bg-slate-800/80'
    : 'border-white/15 bg-white/5';

  return (
    <div className={`mt-4 rounded-2xl border p-3 sm:p-4 ${surfaceClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">City air update</h2>
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <span>Language</span>
          <select
            value={language.code}
            onChange={(event) => {
              const nextLanguage = CITY_SUMMARY_LANGUAGES.find(
                (item) => item.code === event.target.value,
              );
              if (nextLanguage) setCitySummaryLanguage(nextLanguage.code);
            }}
            aria-label="Select an Indian language for the city summary and voice input"
            className={`min-h-[40px] max-w-[min(70vw,18rem)] rounded-xl border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] ${
              isHero
                ? 'border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white'
                : 'border-white/20 bg-slate-900 text-white'
            }`}
          >
            {CITY_SUMMARY_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.nativeName})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <span>Voice</span>
          <select
            value={selectedVoice?.gender ?? speechGender}
            onChange={(event) => setSpeechGender(event.target.value as TtsVoiceStyle)}
            aria-label="Select speech voice"
            className={`min-h-[40px] max-w-[min(70vw,18rem)] rounded-xl border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:opacity-60 ${
              isHero
                ? 'border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white'
                : 'border-white/20 bg-slate-900 text-white'
            }`}
          >
            {speechVoices.map((item) => (
              <option key={item.id} value={item.gender}>
                {item.gender === 'Default' ? item.name : `${item.gender} · ${item.name}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <pre
        dir="auto"
        aria-live="polite"
        className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]"
      >
        {summary}
      </pre>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={listening ? 'Stop voice input' : `Ask about city air in ${language.name}`}
          aria-pressed={listening}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--aqi-badge-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {listening ? 'Listening…' : 'Ask by voice'}
        </button>
        <button
          type="button"
          onClick={() => void speakSummary()}
          disabled={speechLoading}
          aria-label={`Read city update aloud in ${language.name}`}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Volume2 className="h-4 w-4" />
          {speechLoading ? 'Preparing audio…' : 'Listen / Speak'}
        </button>
        {(speechLoading || speaking) && (
          <button
            type="button"
            onClick={stopSummary}
            aria-label="Stop reading aloud"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-rose-300 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-rose-500/50 dark:text-rose-200 dark:hover:bg-rose-950/40"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        )}
        <span className="text-xs text-[var(--text-muted)]">
          Allow microphone access when your browser asks.
        </span>
      </div>
      <p className="mt-2 text-xs text-[var(--text-muted)]" role="note">
        Voice output uses the selected language when your device or configured TTS service has a
        matching voice.
      </p>
      {voiceError && (
        <p
          className={`mt-2 text-xs ${isHero ? 'text-rose-700 dark:text-rose-300' : 'text-rose-300'}`}
          role="status"
        >
          {voiceError}
        </p>
      )}
    </div>
  );
}
