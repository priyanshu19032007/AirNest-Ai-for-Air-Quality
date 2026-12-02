'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Check, Copy, Upload } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  analyzeIcsForAirClashes,
  buildSampleFamilyIcs,
} from '@/lib/daily/calendarShield';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';

export function CalendarShieldCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const locale = useProfileStore((s) => s.locale);

  const [icsSource, setIcsSource] = useState<string>('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [copiedParentsMsg, setCopiedParentsMsg] = useState(false);

  const result = useMemo(() => {
    if (!icsSource) return null;
    return analyzeIcsForAirClashes(icsSource, snapshot, locale);
  }, [icsSource, snapshot, locale]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setFileName(file.name);
    setIcsSource(text);
  };

  const handleLoadDemo = () => {
    setFileName('sample-family-schedule.ics (demo)');
    setIcsSource(buildSampleFamilyIcs(snapshot));
  };

  const handleCopyParents = async () => {
    if (!result?.parentsGroupMessage) return;
    try {
      await navigator.clipboard.writeText(result.parentsGroupMessage);
      setCopiedParentsMsg(true);
      window.setTimeout(() => setCopiedParentsMsg(false), 1800);
    } catch {
      setCopiedParentsMsg(false);
    }
  };

  return (
    <GlassCard className="flex h-full flex-col justify-between p-4 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          D4 · Calendar Auto-Shield (48h)
        </p>
        <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">
          48h Outdoor Clash Check
        </h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Upload an <code>.ics</code> file—parsed completely on your device with no account or server
          upload.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-within:ring-2 focus-within:ring-[var(--aqi-accent)]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload .ics</span>
            <input
              type="file"
              accept=".ics,text/calendar"
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
              aria-label="Upload iCalendar .ics file"
            />
          </label>

          <button
            type="button"
            onClick={handleLoadDemo}
            data-testid="d4-load-sample-ics"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Try Sample .ics</span>
          </button>
        </div>

        {fileName && (
          <p className="mt-2 truncate text-xs font-medium text-[var(--aqi-accent)]">
            Loaded: {fileName}
          </p>
        )}

        {result?.error && (
          <p className="mt-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-700 dark:text-rose-200">
            {result.error}
          </p>
        )}

        {result && !result.error && (
          <div className="mt-3 space-y-2.5">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Parsed {result.totalParsed} events · {result.next48hCount} in next 48h ·{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {result.clashes.length} clash{result.clashes.length === 1 ? '' : 'es'}
              </span>
            </p>

            {result.clashes.length > 0 ? (
              <div
                data-testid="d4-clash-list"
                className="max-h-56 space-y-2 overflow-y-auto overflow-x-auto pr-1"
              >
                {result.clashes.map((clash) => (
                  <div
                    key={clash.event.uid + clash.event.startIso}
                    className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        {clash.event.summary}
                      </span>
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-800 dark:text-amber-200">
                        Peak AQI ~{clash.peakAqi}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      Safer slot: <strong className="text-[var(--text-primary)]">{clash.betterSlotLabel}</strong>{' '}
                      (~{clash.betterSlotAqi} AQI)
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-[var(--glass-border)] bg-black/5 p-3 text-xs text-[var(--text-secondary)] dark:bg-white/5">
                No clashes exceed the kids’ threshold over the next 48h.
              </p>
            )}
          </div>
        )}
      </div>

      {result && result.parentsGroupMessage && (
        <div className="mt-3 space-y-2">
          <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--glass-border)] bg-black/5 p-2.5 font-sans text-xs text-[var(--text-primary)] dark:bg-white/5">
            {result.parentsGroupMessage}
          </pre>
          <button
            type="button"
            onClick={() => void handleCopyParents()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          >
            {copiedParentsMsg ? (
              <Check className="h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>{copiedParentsMsg ? 'Copied for Parents’ Group' : 'Copy Parents’ Group Message'}</span>
          </button>
        </div>
      )}
    </GlassCard>
  );
}
