'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Maximize2,
  Send,
  Shield,
  Sparkles,
} from 'lucide-react';
import { clsx } from 'clsx';
import { buildExposureContextPayload } from '@/lib/exposureContext';
import { CITY_SUMMARY_LANGUAGES, type IndianLanguageCode } from '@/lib/indianLanguages';
import { getTtsVoices, speakText, type SpeechPlayback } from '@/lib/speech';
import {
  fetchAiEngineStatus,
  formatAiSourceLabel,
  streamAssistantReply,
  type AiEngineStatus,
} from '@/lib/aiClient';
import { SAMPLE_CONVERSATIONS } from '@/lib/prompts';
import type { AssistantProvider, AssistantStructuredResponse } from '@/lib/schema';
import { useAirStore } from '@/store/useAir';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { CityVoiceSummary } from '@/components/ui/CityVoiceSummary';
import { MagneticButton } from '@/components/ui/MagneticButton';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  structured?: AssistantStructuredResponse;
  source?: string;
}

const QUICK_PROMPTS = [
  "Health tips for today's AQI",
  'Is it safe for my 5-year-old to cycle to school?',
  'Cheap ways to clean my bedroom air',
  'Which mask should I buy?',
  'Best time to open windows today?',
];

const MASK_COMPARISON = [
  {
    type: 'N95 / FFP2 (Unvalved)',
    filtration: 'Blocks ≥94–95% of tiny 0.3 µm smoke',
    fit: 'Tight nose-clip & cheek fit',
    when: 'Must-have when AQI > 150 or near busy roads',
    recommended: true,
  },
  {
    type: 'KF94 (Child & Adult)',
    filtration: 'Blocks ≥94% of fine dust & smoke',
    fit: '3D boat shape — comfortable for kids',
    when: 'Best for school rides when AQI > 100',
    recommended: true,
  },
  {
    type: 'Blue Surgical Mask',
    filtration: '~45–60% in daily use (loose sides)',
    fit: 'Side gaps let smoke sneak in',
    when: 'Only backup if N95 is missing; knot ear loops',
    recommended: false,
  },
  {
    type: 'Cloth / Hanky',
    filtration: '<25% against fine PM2.5 smoke',
    fit: 'Fabric weave lets tiny smoke pass through',
    when: 'Does not protect well against heavy smog',
    recommended: false,
  },
];

export function AssistantSection({ fullPage = false }: { fullPage?: boolean }) {
  const t = useTranslations('assistant');
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const citySummaryLanguage = useProfileStore((s) => s.citySummaryLanguage);
  const familyMembers = useFamilyStore((s) => s.members);
  const { rooms, manualSensorPm25 } = useHomeStore();

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [voiceDraft, setVoiceDraft] = useState('');
  const [voiceDraftLanguage, setVoiceDraftLanguage] = useState<IndianLanguageCode | null>(null);
  const [voiceDraftVoice, setVoiceDraftVoice] = useState<string | null>(null);
  const [voiceReplyNotice, setVoiceReplyNotice] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [streamingPreview, setStreamingPreview] = useState('');
  const [showSamples, setShowSamples] = useState(false);
  const [showSetupHelp, setShowSetupHelp] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [preferredProvider, setPreferredProvider] = useState<AssistantProvider>('auto');
  const [aiStatus, setAiStatus] = useState<AiEngineStatus>({
    activeProvider: 'local-engine',
    geminiConfigured: false,
    anthropicConfigured: false,
    model: 'contextual-air-engine',
  });
  const feedContainerRef = useRef<HTMLDivElement>(null);
  const voiceReplyPlaybackRef = useRef<SpeechPlayback | null>(null);

  useEffect(() => () => voiceReplyPlaybackRef.current?.stop(), []);

  useEffect(() => {
    void fetchAiEngineStatus().then(setAiStatus);
  }, []);

  useEffect(() => {
    const el = feedContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, streamingPreview]);

  const welcomeMessage = `Hi! I'm synced to ${snapshot.location.name}'s live US AQI (${snapshot.current.usAqi}, PM2.5 ${snapshot.current.pm25} µg/m³). Ask me for quick tips, walk timing, masks, or budget indoor fixes in English, Hindi, or Hinglish.`;

  const sendMessage = async (
    textToSend?: string,
    responseLanguage?: string,
    speakReply = false,
    speechVoice?: string | null,
  ) => {
    const query = (textToSend ?? input).trim();
    if (!query || streaming) return;

    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', text: query };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    if (!textToSend) setInput('');
    setStreaming(true);
    setStreamingPreview('');

    try {
      const apiMessages = nextTurns
        .filter((item) => item.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.text }));

      const exposureContext = buildExposureContextPayload({
        air: snapshot,
        familyMembers,
        rooms,
        manualSensorPm25,
      });

      const {
        data: finalData,
        source: finalSource,
        streamedText,
      } = await streamAssistantReply({
        messages: apiMessages,
        profile,
        air: snapshot,
        locale,
        responseLanguage,
        exposureContext,
        preferredProvider,
        onDelta: (preview) => setStreamingPreview(preview),
      });

      const answer = finalData?.answer || streamedText || 'Here is your personalized guidance.';
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: answer,
          structured: finalData ?? undefined,
          source: finalSource,
        },
      ]);
      if (speakReply && responseLanguage) {
        const language = CITY_SUMMARY_LANGUAGES.find((item) => item.code === responseLanguage);
        if (language) {
          const voice = speechVoice
            ? getTtsVoices(language.code).find((item) => item.id === speechVoice)
            : undefined;
          if (!voice) {
            setVoiceReplyNotice(`No TTS voice is configured for ${language.name}.`);
          } else {
            voiceReplyPlaybackRef.current?.stop();
            void speakText(answer, voice.id)
              .then((playback) => {
                voiceReplyPlaybackRef.current = playback;
                setVoiceReplyNotice(null);
              })
              .catch((error: unknown) => {
                setVoiceReplyNotice(
                  error instanceof Error ? error.message : 'Could not play the spoken reply.',
                );
              });
          }
        }
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Connection hiccup — please try again in a moment, or check the offline Mask Advisor beside this chat.',
        },
      ]);
    } finally {
      setStreaming(false);
      setStreamingPreview('');
    }
  };

  return (
    <section id="assistant-section" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSetupHelp((v) => !v)}
              className={clsx(
                'liquid-glass inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition',
                aiStatus.activeProvider === 'local-engine'
                  ? 'text-amber-200 ring-1 ring-amber-400/40'
                  : 'text-emerald-200 ring-1 ring-emerald-400/40',
              )}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {aiStatus.activeProvider === 'gemini'
                  ? `Live GenAI: ${aiStatus.model}`
                  : aiStatus.activeProvider === 'anthropic'
                    ? 'Live GenAI: Claude AI'
                    : 'Local AI • Connect Gemini Key'}
              </span>
            </button>

            {(aiStatus.geminiConfigured || aiStatus.anthropicConfigured) && (
              <select
                value={preferredProvider}
                onChange={(e) => setPreferredProvider(e.target.value as AssistantProvider)}
                aria-label="Choose GenAI provider"
                className="min-h-[42px] rounded-full border border-white/20 bg-white/10 px-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                <option value="auto">Auto GenAI</option>
                {aiStatus.geminiConfigured && <option value="gemini">Google Gemini</option>}
                {aiStatus.anthropicConfigured && (
                  <option value="anthropic">Anthropic Claude</option>
                )}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowSamples((v) => !v)}
              className="liquid-glass min-h-[42px] rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
            >
              {showSamples ? 'Hide 5 Sample Chats' : 'View 5 Sample AI Chats'}
            </button>
            {!fullPage && (
              <Link
                href="/assistant"
                className="liquid-glass inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--aqi-accent)] hover:bg-[var(--glass-bg-hover)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Full-Page AI</span>
              </Link>
            )}
          </div>
        </div>

        {showSetupHelp && (
          <GlassCard
            variant="elevated"
            className="border-[var(--aqi-accent)]/35 mb-6 border p-5 text-xs"
          >
            {aiStatus.activeProvider === 'local-engine' ? (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-[var(--aqi-accent)]">
                    Connect Free Google Gemini GenAI (
                    {aiStatus.model === 'contextual-air-engine'
                      ? 'gemini-3.5-flash-lite'
                      : aiStatus.model}
                    ) or Claude
                  </p>
                  <p className="mt-1 max-w-2xl text-[var(--text-secondary)]">
                    Get a free API key from Google AI Studio (aistudio.google.com) and save it in a{' '}
                    <code>.env.local</code> file inside the project folder, then restart{' '}
                    <code>npm run dev</code>:
                  </p>
                  <pre className="mt-2 rounded-xl bg-black/35 px-3 py-2 font-mono text-[11px] text-[var(--text-primary)]">
                    GEMINI_API_KEY=your_google_ai_studio_key_here
                  </pre>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText('GEMINI_API_KEY=');
                      setCopiedEnv(true);
                      setTimeout(() => setCopiedEnv(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-3.5 text-xs font-semibold text-[var(--aqi-badge-text)]"
                >
                  {copiedEnv ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedEnv ? 'Copied!' : 'Copy .env.local Line'}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-emerald-300">
                    API Key Masked &amp; Secured Server-Side (••••••••)
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    Active engine: <strong>{aiStatus.model}</strong>. Your key stays strictly inside
                    Next.js server memory (never bundled into browser JS, network responses, error
                    messages, or git thanks to <code>.gitignore</code>).
                  </p>
                </div>
              </div>
            )}
          </GlassCard>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Conversational Streaming Panel */}
          <GlassCard variant="elevated" className="flex flex-col p-5 sm:p-6 lg:col-span-7">
            <CityVoiceSummary
              snapshot={snapshot}
              onVoiceQuestion={(spoken, _summary, language, voice) => {
                setInput(spoken);
                setVoiceDraft(spoken);
                setVoiceDraftLanguage(language);
                setVoiceDraftVoice(voice);
                setVoiceReplyNotice(null);
              }}
            />

            {/* Quick-Reply Chips */}
            <div className="mb-4 flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void sendMessage(qp)}
                  className="min-h-[38px] rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-left text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--aqi-accent)] hover:text-[var(--text-primary)]"
                >
                  {qp}
                </button>
              ))}
            </div>

            {/* Message Feed */}
            <div
              ref={feedContainerRef}
              className="mb-4 max-h-[460px] flex-1 space-y-4 overflow-y-auto pr-1"
            >
              <div className="flex flex-col items-start gap-2">
                <div className="max-w-[92%] rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
                  <p>{welcomeMessage}</p>
                </div>
              </div>

              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={clsx(
                    'flex flex-col gap-2',
                    turn.role === 'user' ? 'items-end' : 'items-start',
                  )}
                >
                  <div
                    className={clsx(
                      'max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
                      turn.role === 'user'
                        ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                        : 'border border-white/15 bg-white/10 text-[var(--text-primary)]',
                    )}
                  >
                    <p className="whitespace-pre-line">{turn.text}</p>
                    {turn.role === 'assistant' && turn.source && (
                      <p className="mt-1.5 text-[10px] font-semibold text-[var(--aqi-accent)]">
                        Engine: {formatAiSourceLabel(turn.source)}
                      </p>
                    )}

                    {turn.structured &&
                      (turn.structured.whyItWorks ||
                        turn.structured.actionCard ||
                        turn.structured.safetyNotice) && (
                        <div className="mt-3 space-y-2.5 border-t border-white/15 pt-3 text-xs">
                          {turn.structured.whyItWorks && (
                            <p className="text-[var(--text-secondary)]">
                              <strong className="text-[var(--aqi-accent)]">Why it works: </strong>
                              {turn.structured.whyItWorks}
                            </p>
                          )}

                          {turn.structured.actionCard && (
                            <div className="rounded-xl bg-black/20 p-3">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="font-semibold text-[var(--text-primary)]">
                                  <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                                  {turn.structured.actionCard.title}
                                </span>
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">
                                  {turn.structured.actionCard.effort} Effort •{' '}
                                  {turn.structured.actionCard.cost}
                                </span>
                              </div>

                              <ul className="space-y-1 text-[var(--text-secondary)]">
                                {turn.structured.actionCard.steps.map((step) => (
                                  <li key={step} className="flex items-start gap-1.5">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--aqi-accent)]" />
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ul>

                              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                                <span className="rounded-full bg-[var(--aqi-badge-bg)] px-2.5 py-0.5 font-medium text-[var(--aqi-badge-text)]">
                                  {turn.structured.actionCard.impact.pm25}
                                </span>
                                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[var(--text-secondary)]">
                                  {turn.structured.actionCard.impact.co2}
                                </span>
                                {turn.structured.actionCard.dose && (
                                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-200">
                                    {turn.structured.actionCard.dose.person}:{' '}
                                    {turn.structured.actionCard.dose.before} →{' '}
                                    {turn.structured.actionCard.dose.after}
                                  </span>
                                )}
                                {turn.structured.actionCard.room && (
                                  <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-sky-200">
                                    Room: {turn.structured.actionCard.room}
                                  </span>
                                )}
                                {turn.structured.actionCard.calendarImpact && (
                                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-amber-200">
                                    Schedule: {turn.structured.actionCard.calendarImpact}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {turn.structured.safetyNotice && (
                            <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 p-2.5 text-[11px] text-amber-100">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                              <span>{turn.structured.safetyNotice}</span>
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              ))}

              {streaming && (
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs text-[var(--text-secondary)]">
                  <div className="mb-1 flex items-center gap-2 font-semibold text-[var(--aqi-accent)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>AirNest AI thinking with live AQI {snapshot.current.usAqi}...</span>
                  </div>
                  {streamingPreview && (
                    <p className="whitespace-pre-line opacity-90">{streamingPreview}</p>
                  )}
                </div>
              )}
            </div>

            {/* Text input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setVoiceDraft('');
                  setVoiceDraftLanguage(null);
                }}
                placeholder={t('placeholder')}
                aria-label="Ask AirNest AI"
                className="min-h-[46px] flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--aqi-accent)] focus:outline-none"
              />

              <MagneticButton type="submit" size="sm" disabled={streaming || !input.trim()}>
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </MagneticButton>
            </form>

            {voiceDraft && (
              <button
                type="button"
                disabled={streaming}
                onClick={() => {
                  const spokenQuestion = voiceDraft;
                  const spokenLanguage = voiceDraftLanguage ?? citySummaryLanguage;
                  const spokenVoice = voiceDraftVoice;
                  setVoiceDraft('');
                  setVoiceDraftLanguage(null);
                  setVoiceDraftVoice(null);
                  setInput('');
                  void sendMessage(spokenQuestion, spokenLanguage, true, spokenVoice);
                }}
                className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--aqi-badge-bg)] px-5 text-sm font-semibold text-[var(--aqi-badge-text)] transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Send spoken question
              </button>
            )}
            {voiceReplyNotice && (
              <p className="mt-2 text-xs text-rose-300" role="status">
                {voiceReplyNotice}
              </p>
            )}

            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              Not a medical device. For chest pain or severe breathlessness, contact a doctor or
              emergency care immediately.
            </p>
          </GlassCard>

          {/* Right Column: Mask Advisor */}
          <div className="space-y-5 lg:col-span-5">
            <GlassCard refraction className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <Shield className="h-5 w-5 text-[var(--aqi-accent)]" />
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  Smart Mask Advisor (AQI {snapshot.current.usAqi})
                </h3>
              </div>

              <div className="space-y-3">
                {MASK_COMPARISON.map((mask) => (
                  <div
                    key={mask.type}
                    className={clsx(
                      'rounded-2xl border p-3.5 text-xs',
                      mask.recommended
                        ? 'border-[var(--aqi-accent)]/40 bg-[var(--aqi-badge-bg)]'
                        : 'border-white/15 bg-white/5',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-[var(--text-primary)]">{mask.type}</strong>
                      <span
                        className={clsx(
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          mask.recommended
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-rose-500/20 text-rose-200',
                        )}
                      >
                        {mask.recommended ? 'Recommended' : 'Weak vs PM2.5'}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      <strong>Filtration:</strong> {mask.filtration}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <strong>Fit & When:</strong> {mask.fit} — {mask.when}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-2xl bg-black/20 p-3.5 text-xs text-[var(--text-secondary)]">
                <strong className="text-[var(--aqi-accent)]">10-Second Fit Check:</strong> Pinch the
                nose clip tightly, exhale sharply, and verify glasses don&apos;t fog and zero air
                leaks beside your nose bridge.
              </div>
            </GlassCard>
          </div>
        </div>

        {/* Optional 5 Sample AI Conversations Reference Drawer */}
        {showSamples && (
          <GlassCard variant="elevated" className="mt-6 p-6">
            <div className="mb-4 flex items-center gap-2">
              <Bot className="h-5 w-5 text-[var(--aqi-accent)]" />
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                5 Grounded Sample Conversations (English, Hindi & Hinglish)
              </h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {SAMPLE_CONVERSATIONS.map((sc) => (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-white/15 bg-white/5 p-4 text-xs"
                >
                  <p className="font-semibold text-[var(--aqi-accent)]">{sc.title}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sc.contextSummary}</p>
                  <p className="mt-2 font-medium text-[var(--text-primary)]">
                    User: &ldquo;{sc.userPrompt}&rdquo;
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                    AirNest: {sc.assistantResponse.answer}
                  </p>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </div>
    </section>
  );
}
