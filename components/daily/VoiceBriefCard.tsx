'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  buildVoiceBriefScript,
  findMatchingSpeechVoice,
  VOICE_LANG_TAGS,
  type VoiceBriefLang,
} from '@/lib/daily/voiceBrief';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';

const LANG_OPTIONS: Array<{ id: VoiceBriefLang; label: string }> = [
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'en', label: 'English' },
];

export function VoiceBriefCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const voiceLang = useDailyStore((s) => s.voiceLang);
  const setVoiceLang = useDailyStore((s) => s.setVoiceLang);

  const [speechSupported, setSpeechSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speakingState, setSpeakingState] = useState<'idle' | 'speaking' | 'paused'>('idle');

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechSupported(false);
      return;
    }
    setSpeechSupported(true);

    const loadVoices = () => {
      try {
        setVoices(window.speechSynthesis.getVoices());
      } catch {
        setVoices([]);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup cancel errors
      }
    };
  }, []);

  const matchedVoice = useMemo(
    () => (speechSupported ? findMatchingSpeechVoice(voices, voiceLang) : null),
    [speechSupported, voices, voiceLang],
  );

  const briefText = useMemo(
    () => buildVoiceBriefScript(snapshot, profile, voiceLang),
    [snapshot, profile, voiceLang],
  );

  const canSpeakSelectedLang = speechSupported && matchedVoice !== null;

  const handlePlay = () => {
    if (!canSpeakSelectedLang || !matchedVoice) return;
    try {
      const synth = window.speechSynthesis;
      if (speakingState === 'paused' && synth.paused) {
        synth.resume();
        setSpeakingState('speaking');
        return;
      }

      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(briefText);
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang || VOICE_LANG_TAGS[voiceLang];
      utterance.rate = 0.98;
      utterance.onend = () => setSpeakingState('idle');
      utterance.onerror = () => setSpeakingState('idle');
      setSpeakingState('speaking');
      synth.speak(utterance);
    } catch {
      setSpeakingState('idle');
    }
  };

  const handlePause = () => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.pause();
      setSpeakingState('paused');
    } catch {
      setSpeakingState('idle');
    }
  };

  const handleStop = () => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
    } finally {
      setSpeakingState('idle');
    }
  };

  const handleSelectLang = (lang: VoiceBriefLang) => {
    handleStop();
    setVoiceLang(lang);
  };

  return (
    <GlassCard className="flex h-full flex-col justify-between p-4 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          D3 · Voice Brief (&lt;20s)
        </p>
        <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">
          Audio Summary
        </h3>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Voice brief language">
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectLang(opt.id)}
              aria-pressed={voiceLang === opt.id}
              className={`min-h-[44px] flex-1 rounded-full px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] ${
                voiceLang === opt.id
                  ? 'bg-[var(--aqi-badge-bg)] text-[var(--aqi-badge-text)] ring-1 ring-[var(--aqi-accent)]'
                  : 'border border-[var(--glass-border)] bg-white/10 text-[var(--text-secondary)] hover:bg-white/20'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <p
          data-testid="d3-voice-text"
          className="mt-3 rounded-2xl border border-[var(--glass-border)] bg-black/5 p-3 text-sm leading-relaxed text-[var(--text-primary)] dark:bg-white/5"
        >
          {briefText}
        </p>
      </div>

      <div className="mt-4">
        {canSpeakSelectedLang ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePlay}
              data-testid="d3-play-brief"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
            >
              {speakingState === 'speaking' ? (
                <Volume2 className="h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
              ) : (
                <Play className="h-4 w-4 shrink-0" />
              )}
              <span>{speakingState === 'paused' ? 'Resume brief' : 'Play brief'}</span>
            </button>

            <button
              type="button"
              onClick={handlePause}
              disabled={speakingState !== 'speaking'}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
            >
              <Pause className="h-4 w-4" />
              <span>Pause</span>
            </button>

            <button
              type="button"
              onClick={handleStop}
              disabled={speakingState === 'idle'}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
            >
              <Square className="h-4 w-4" />
              <span>Stop</span>
            </button>
          </div>
        ) : (
          <p
            data-testid="d3-voice-missing-fallback"
            className="rounded-2xl border border-[var(--glass-border)] bg-white/10 p-3 text-xs text-[var(--text-secondary)]"
          >
            Voice playback is unavailable because no{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {LANG_OPTIONS.find((l) => l.id === voiceLang)?.label}
            </span>{' '}
            speech voice was found on this device—showing the written brief above instead.
          </p>
        )}
      </div>
    </GlassCard>
  );
}
