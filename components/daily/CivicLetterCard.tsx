'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, FileText } from 'lucide-react';
import { clsx } from 'clsx';
import { GlassCard } from '@/components/ui/GlassCard';
import { LETTER_ASK_OPTIONS, type LetterAskId } from '@/lib/constants';
import {
  buildCivicLetter,
  type LetterLanguage,
  type LetterRecipientType,
} from '@/lib/daily/letterTemplate';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';

export function CivicLetterCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const locale = useProfileStore((s) => s.locale);

  const letterAskId = useDailyStore((s) => s.letterAskId);
  const letterRecipient = useDailyStore((s) => s.letterRecipient);
  const letterLang = useDailyStore((s) => s.letterLang);
  const setLetterConfig = useDailyStore((s) => s.setLetterConfig);

  const [copied, setCopied] = useState(false);

  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }),
    [],
  );

  const city = snapshot.location.name;
  const currentAqi = snapshot.current.usAqi;
  const pm25 = snapshot.current.pm25;

  const letter = useMemo(
    () =>
      buildCivicLetter({
        city,
        dateLabel,
        currentAqi,
        pm25,
        askId: letterAskId,
        language: letterLang,
        recipientType: letterRecipient,
      }),
    [city, currentAqi, pm25, dateLabel, letterAskId, letterLang, letterRecipient],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(letter.fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <GlassCard className="flex flex-col justify-between p-5 sm:p-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              School / Society Letter
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Uses only {snapshot.location.name} AQI ({Math.round(snapshot.current.usAqi)}) &amp;
              date
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(['school', 'society'] as LetterRecipientType[]).map((rec) => (
            <button
              key={rec}
              type="button"
              onClick={() => setLetterConfig({ letterRecipient: rec })}
              aria-pressed={letterRecipient === rec}
              className={clsx(
                'min-h-[44px] rounded-xl border px-3 text-xs font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
                letterRecipient === rec
                  ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                  : 'border-white/15 bg-white/10 text-[var(--text-secondary)] hover:bg-white/15',
              )}
            >
              {rec === 'school' ? 'School' : 'Society / RWA'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(['en', 'hi'] as LetterLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLetterConfig({ letterLang: lang })}
              aria-pressed={letterLang === lang}
              className={clsx(
                'min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
                letterLang === lang
                  ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                  : 'border-white/15 bg-white/10 text-[var(--text-secondary)] hover:bg-white/15',
              )}
            >
              {lang === 'en' ? 'English' : 'हिंदी (Hindi)'}
            </button>
          ))}
        </div>

        <div>
          <label
            htmlFor="d5-ask-select"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Choose requested action
          </label>
          <select
            id="d5-ask-select"
            value={letterAskId}
            onChange={(e) => setLetterConfig({ letterAskId: e.target.value as LetterAskId })}
            className="min-h-[44px] w-full rounded-xl border border-white/20 bg-white/85 px-3 text-xs font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:bg-slate-900/90 dark:text-white"
          >
            {LETTER_ASK_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {locale === 'hi' || locale === 'hinglish' ? opt.label[locale] : opt.label.en}
              </option>
            ))}
          </select>
        </div>

        <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-2xl border border-white/15 bg-black/15 p-3 font-sans text-xs leading-relaxed text-[var(--text-primary)]">
          {letter.fullText}
        </pre>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:text-sm"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Letter</span>
            </>
          )}
        </button>

        <a
          href={letter.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:text-sm"
        >
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </a>
      </div>
    </GlassCard>
  );
}
