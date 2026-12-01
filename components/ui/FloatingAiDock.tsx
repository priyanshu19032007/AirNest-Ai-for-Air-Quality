'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { buildExposureContextPayload } from '@/lib/exposureContext';
import { formatAiSourceLabel, streamAssistantReply } from '@/lib/aiClient';
import type { AssistantStructuredResponse } from '@/lib/schema';
import { useAirStore } from '@/store/useAir';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';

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
  const [reply, setReply] = useState<AssistantStructuredResponse | null>(null);
  const [replySource, setReplySource] = useState<string>('');

  const handleQuickAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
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
        messages: [{ role: 'user', content: query.trim() }],
        profile,
        air: snapshot,
        locale,
        exposureContext,
        onDelta: (partial) => setStreamingText(partial),
      });
      if (data) {
        setReply(data);
        setReplySource(source);
      } else if (streamedText) {
        setReply({ answer: streamedText });
        setReplySource(source);
      }
    } finally {
      setLoading(false);
      setStreamingText('');
    }
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            className="mb-3 w-[320px] sm:w-[360px]"
          >
            <GlassCard variant="elevated" refraction className="p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[var(--aqi-accent)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    AirNest Quick AI
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/assistant"
                    className="text-[11px] font-medium text-[var(--aqi-accent)] hover:underline"
                  >
                    Expand
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close AI dock"
                    className="rounded-full p-1 text-[var(--text-muted)] hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {loading && streamingText ? (
                <div className="mb-3 max-h-60 space-y-2 overflow-y-auto rounded-2xl bg-white/10 p-3 text-xs">
                  <p className="whitespace-pre-line text-[var(--text-primary)]">{streamingText}</p>
                </div>
              ) : reply ? (
                <div className="mb-3 max-h-60 space-y-2 overflow-y-auto rounded-2xl bg-white/10 p-3 text-xs">
                  <p className="whitespace-pre-line text-[var(--text-primary)]">{reply.answer}</p>
                  {replySource && (
                    <p className="text-[10px] font-semibold text-[var(--aqi-accent)]">
                      Engine: {formatAiSourceLabel(replySource)}
                    </p>
                  )}
                  {reply.actionCard && (
                    <>
                      <p className="font-semibold text-[var(--aqi-accent)]">
                        <Sparkles className="mr-1 inline h-3 w-3" />
                        {reply.actionCard.title} ({reply.actionCard.cost})
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {reply.actionCard.impact.pm25} • {reply.actionCard.impact.cigEq}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <p className="mb-3 text-xs text-[var(--text-secondary)]">
                  Ask anything grounded in {snapshot.location.name} AQI {snapshot.current.usAqi}.
                </p>
              )}

              <form onSubmit={handleQuickAsk} className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Quick question..."
                  className="min-h-[42px] flex-1 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--aqi-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Send quick AI question"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle AirNest AI Dock"
        className="liquid-glass-elevated flex min-h-[52px] items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] shadow-2xl transition hover:scale-105"
      >
        <Bot className="h-5 w-5 text-[var(--aqi-accent)]" />
        <span className="hidden sm:inline">Ask AirNest AI</span>
      </button>
    </div>
  );
}
