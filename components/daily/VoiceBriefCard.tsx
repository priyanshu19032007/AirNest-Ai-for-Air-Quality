'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { buildVoiceBriefScript, type VoiceBriefLang } from '@/lib/daily/voiceBrief';
import { getTtsVoices, speakText, type SpeechPlayback } from '@/lib/speech';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

const LANG_OPTIONS: Array<{ id: VoiceBriefLang; label: string }> = [
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'en', label: 'English' },
];

export function VoiceBriefCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const copy = DRAFT_UI_LABELS[locale];
  const voiceLang = useDailyStore((s) => s.voiceLang);
  const setVoiceLang = useDailyStore((s) => s.setVoiceLang);

  const [speakingState, setSpeakingState] = useState<'idle' | 'loading' | 'speaking' | 'paused'>(
    'idle',
  );
  const [speechError, setSpeechError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const playbackRef = useRef<SpeechPlayback | null>(null);

  const voice = getTtsVoices(voiceLang).find((item) => item.gender === 'Female');

  const briefText = useMemo(
    () => buildVoiceBriefScript(snapshot, profile, voiceLang),
    [snapshot, profile, voiceLang],
  );

  useEffect(
    () => () => {
      requestRef.current?.abort();
      playbackRef.current?.stop();
    },
    [],
  );

  const handlePlay = async () => {
    if (speakingState === 'loading') return;
    if (speakingState === 'paused' && playbackRef.current) {
      try {
        await playbackRef.current.play();
        setSpeakingState('speaking');
      } catch (error) {
        setSpeechError(error instanceof Error ? error.message : 'Could not resume audio.');
        setSpeakingState('idle');
      }
      return;
    }
    if (!voice) return;

    handleStop();
    const controller = new AbortController();
    requestRef.current = controller;
    setSpeakingState('loading');
    setSpeechError(null);
    try {
      const playback = await speakText(briefText, voice.id, controller.signal);
      playbackRef.current = playback;
      playback.addEventListener(
        'ended',
        () => {
          if (playbackRef.current === playback) {
            playbackRef.current = null;
            setSpeakingState('idle');
          }
        },
        { once: true },
      );
      playback.addEventListener(
        'error',
        () => {
          if (playbackRef.current === playback) {
            playbackRef.current = null;
            setSpeakingState('idle');
            setSpeechError('Audio playback stopped unexpectedly.');
          }
        },
        { once: true },
      );
      setSpeakingState('speaking');
    } catch (error) {
      if (!controller.signal.aborted) {
        setSpeechError(error instanceof Error ? error.message : 'Could not play the voice brief.');
        setSpeakingState('idle');
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
    }
  };

  const handlePause = () => {
    playbackRef.current?.pause();
    setSpeakingState('paused');
  };

  const handleStop = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    playbackRef.current?.stop();
    playbackRef.current = null;
    setSpeakingState('idle');
  };

  const handleSelectLang = (lang: VoiceBriefLang) => {
    handleStop();
    setVoiceLang(lang);
  };

  const canSpeakSelectedLang = voice !== undefined;

  return (
    <GlassCard className="p-4 sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          D3 · Voice Brief (&lt;20s)
        </p>
        <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">{copy.voiceTitle}</h3>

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
              onClick={() => void handlePlay()}
              disabled={speakingState === 'loading'}
              data-testid="d3-play-brief"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:opacity-50 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
            >
              {speakingState === 'speaking' ? (
                <Volume2 className="h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
              ) : (
                <Play className="h-4 w-4 shrink-0" />
              )}
              <span>
                {speakingState === 'loading'
                  ? 'Preparing…'
                  : speakingState === 'paused'
                    ? 'Resume brief'
                    : 'Play brief'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePause}
              disabled={speakingState !== 'speaking'}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:opacity-40"
            >
              <Pause className="h-4 w-4" />
              <span>Pause</span>
            </button>

            <button
              type="button"
              onClick={handleStop}
              disabled={speakingState === 'idle'}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:opacity-40"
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
            This language does not have a configured TTS voice. The written brief is still
            available.
          </p>
        )}
        {speechError && (
          <p className="mt-2 text-xs text-rose-300" role="status">
            {speechError}
          </p>
        )}
      </div>
    </GlassCard>
  );
}
