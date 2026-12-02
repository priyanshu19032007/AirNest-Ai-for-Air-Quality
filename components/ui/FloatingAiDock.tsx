'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  CheckCircle2,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { buildExposureContextPayload } from '@/lib/exposureContext';
import {
  fetchAiEngineStatus,
  formatAiSourceLabel,
  streamAssistantReply,
  type AiEngineStatus,
} from '@/lib/aiClient';
import type { AssistantStructuredResponse } from '@/lib/schema';
import { useAirStore } from '@/store/useAir';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { useProfileStore } from '@/store/useProfile';

interface DockTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  structured?: AssistantStructuredResponse;
  source?: string;
}

const QUICK_PROMPTS = [
  'Best outdoor time today?',
  'Which mask for AQI now?',
  'Low-cost room air fixes',
];

export function FloatingAiDock() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const familyMembers = useFamilyStore((s) => s.members);
  const { rooms, manualSensorPm25 } = useHomeStore();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [turns, setTurns] = useState<DockTurn[]>([]);
  const [aiStatus, setAiStatus] = useState<AiEngineStatus>({
    activeProvider: 'local-engine',
    geminiConfigured: false,
    anthropicConfigured: false,
    model: 'contextual-air-engine',
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const cityAqi = Math.round(snapshot.current.usAqi);
  const cityPm25 = Math.round(snapshot.current.pm25);

  useEffect(() => {
    void fetchAiEngineStatus().then(setAiStatus);
  }, []);

  useEffect(() => {
    const handleOpenEvent = () => setOpen(true);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('airnest:open-ai', handleOpenEvent);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('airnest:open-ai', handleOpenEvent);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, streamingText, open]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? query).trim();
    if (!text || loading) return;

    const userTurn: DockTurn = { id: `u-${Date.now()}`, role: 'user', text };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    if (!textOverride) setQuery('');
    setLoading(true);
    setStreamingText('');

    try {
      const exposureContext = buildExposureContextPayload({
        air: snapshot,
        familyMembers,
        rooms,
        manualSensorPm25,
      });
      const { data, source, streamedText } = await streamAssistantReply({
        messages: nextTurns.slice(-6).map((t) => ({ role: t.role, content: t.text })),
        profile,
        air: snapshot,
        locale,
        exposureContext,
        onDelta: (partial) => setStreamingText(partial),
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data?.answer || streamedText || 'Here is your personalized clean-air advice.',
          structured: data ?? undefined,
          source,
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Connection hiccup — please try again in a moment.',
        },
      ]);
    } finally {
      setLoading(false);
      setStreamingText('');
    }
  };

  return (
    <>
      {/* Slide-up Modal Chat Overlay */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end justify-end p-0 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
              aria-hidden="true"
            />

            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              role="dialog"
              aria-modal="true"
              aria-label="AirNest AI Assistant"
              className="relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 md:w-[min(460px,40vw)] md:max-w-[40vw] md:rounded-3xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-200 p-6 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-badge-text)]">
                    <Bot className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      AirNest AI
                    </h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {snapshot.location.name} • AQI {cityAqi} (~{cityPm25} µg/m³)
                      {aiStatus.activeProvider === 'gemini' ? ' • Gemini Live' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href="/assistant"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                    <span>Full</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close AI chat modal"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Quick Suggestions */}
              <div className="flex flex-wrap gap-2 border-b border-slate-200 px-6 py-3 dark:border-slate-800">
                {QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(chip)}
                    className="min-h-[40px] rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Chat Thread */}
              <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-6">
                {turns.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 text-base leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100">
                    Hi! I&apos;m synced to <strong>{snapshot.location.name}</strong> (US AQI{' '}
                    <strong>{cityAqi}</strong>) and your Home Air Twin. Ask anything in English,
                    Hindi, or Hinglish.
                  </div>
                ) : (
                  turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={
                        turn.role === 'user'
                          ? 'ml-auto max-w-[85%] rounded-2xl bg-slate-900 px-4 py-3 text-base text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]'
                          : 'mr-auto max-w-[92%] space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-base leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100'
                      }
                    >
                      <p className="whitespace-pre-line">{turn.text}</p>

                      {turn.structured?.actionCard && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/70">
                          <div className="flex items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                              <Sparkles className="h-4 w-4 shrink-0" />
                              <span>{turn.structured.actionCard.title}</span>
                            </p>
                            <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                              {turn.structured.actionCard.cost}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1.5 text-base">
                            {turn.structured.actionCard.steps.map((step) => (
                              <li key={step} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                                <span>{step}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                            {turn.structured.actionCard.impact.pm25} •{' '}
                            {turn.structured.actionCard.impact.co2}
                          </p>
                        </div>
                      )}

                      {turn.structured?.safetyNotice && (
                        <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-100">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{turn.structured.safetyNotice}</span>
                        </p>
                      )}

                      {turn.source && (
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Engine: {formatAiSourceLabel(turn.source)}
                        </p>
                      )}
                    </div>
                  ))
                )}

                {loading && (
                  <div className="mr-auto max-w-[90%] rounded-2xl border border-slate-200 bg-white p-4 text-base text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                    {streamingText || (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-teal-700 dark:text-[var(--aqi-accent)]" />
                        Checking live air & household context...
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Input Row */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage();
                }}
                className="flex items-center gap-3 border-t border-slate-200 p-6 dark:border-slate-700"
              >
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask AirNest AI..."
                  aria-label="Ask AirNest AI question"
                  className="min-h-[48px] flex-1 rounded-full border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Send AI question"
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom-Right Floating Action Button (FAB) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AirNest AI Chat"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-50 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-slate-900 px-3 py-3 text-base font-semibold text-white shadow-2xl transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:border-white/20 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)] sm:bottom-6 sm:right-6 sm:px-5"
      >
        <Bot className="h-6 w-6 text-[var(--aqi-accent)]" />
        <span className="hidden md:inline">Ask AirNest AI</span>
      </button>
    </>
  );
}
