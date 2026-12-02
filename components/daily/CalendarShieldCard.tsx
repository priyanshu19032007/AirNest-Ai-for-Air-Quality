'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Check, Copy, Upload } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { analyzeIcsForAirClashes, buildSampleFamilyIcs } from '@/lib/daily/calendarShield';
import { buildManualEventIcs } from '@/lib/icsShield';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

export function CalendarShieldCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const locale = useProfileStore((s) => s.locale);
  const copy = DRAFT_UI_LABELS[locale];

  const [icsSource, setIcsSource] = useState<string>('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [copiedParentsMsg, setCopiedParentsMsg] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [manualCheckOpen, setManualCheckOpen] = useState(false);
  const [manualEventTitle, setManualEventTitle] = useState('Outdoor activity');
  const [manualEventDate, setManualEventDate] = useState('');
  const [manualEventHour, setManualEventHour] = useState('');
  const [manualEventMinute, setManualEventMinute] = useState('');
  const [manualEventPeriod, setManualEventPeriod] = useState<'AM' | 'PM'>('AM');

  const result = useMemo(() => {
    if (!icsSource) return null;
    return analyzeIcsForAirClashes(icsSource, snapshot, locale);
  }, [icsSource, snapshot, locale]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.currentTarget.value = '';
    setIcsSource('');
    setFileName(null);
    setUploadError(null);

    if (!file.name.toLowerCase().endsWith('.ics')) {
      setUploadError('Choose a calendar export with the .ics file extension.');
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        setUploadError(
          'This .ics file is empty. Export your calendar again and choose the new file.',
        );
        return;
      }
      setFileName(file.name);
      setIcsSource(text);
    } catch {
      setUploadError('Could not read this file. Export your calendar as .ics and try again.');
    }
  };

  const handleLoadDemo = () => {
    setFileName('sample-family-schedule.ics (demo)');
    setIcsSource(buildSampleFamilyIcs(snapshot));
    setUploadError(null);
  };

  const handleManualCheck = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const [year, month, day] = manualEventDate.split('-').map(Number);
    const hour = Number(manualEventHour);
    const minute = Number(manualEventMinute);
    const now = Date.now();
    const title = manualEventTitle.trim();

    if (
      !title ||
      !year ||
      !month ||
      !day ||
      !manualEventHour ||
      !manualEventMinute ||
      !Number.isInteger(hour) ||
      hour < 1 ||
      hour > 12 ||
      !Number.isInteger(minute) ||
      minute < 0 ||
      minute > 59
    ) {
      setUploadError('Enter an event name, date, and valid 12-hour time.');
      return;
    }
    const localHour = (hour % 12) + (manualEventPeriod === 'PM' ? 12 : 0);
    const start = new Date(year, month - 1, day, localHour, minute);
    if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) {
      setUploadError('Choose a valid calendar date.');
      return;
    }
    if (start.getTime() < now || start.getTime() > now + 48 * 60 * 60_000) {
      setUploadError('Choose a future time within the next 48 hours.');
      return;
    }

    setIcsSource(buildManualEventIcs(title, start));
    setFileName(`Manual time check: ${title}`);
    setUploadError(null);
    setManualCheckOpen(false);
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
    <GlassCard className="p-4 sm:p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          D4 · Calendar Auto-Shield (48h)
        </p>
        <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">{copy.calendarTitle}</h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          An <code>.ics</code> file is a calendar export. In your calendar app, choose Export or
          Save as iCalendar, then upload the <code>.ics</code> file here. If the export is a ZIP,
          unzip it first. The check stays on this device.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/15 px-4 text-xs font-semibold text-[var(--text-primary)] transition focus-within:ring-2 focus-within:ring-[var(--aqi-accent)] hover:bg-white/25">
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

        <div className="mt-2">
          <button
            type="button"
            onClick={() => setManualCheckOpen((open) => !open)}
            aria-expanded={manualCheckOpen}
            className="min-h-[40px] text-xs font-semibold text-[var(--aqi-accent)] underline decoration-dotted underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          >
            {manualCheckOpen ? 'Close manual check' : "Don't have an .ics file? Check one time"}
          </button>
          {manualCheckOpen && (
            <form
              onSubmit={handleManualCheck}
              className="mt-2 grid grid-cols-1 gap-3 rounded-2xl border border-[var(--glass-border)] bg-black/5 p-3 dark:bg-white/5 md:grid-cols-2"
              data-testid="d4-manual-check-form"
            >
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Event name
                <input
                  type="text"
                  value={manualEventTitle}
                  onChange={(event) => setManualEventTitle(event.target.value)}
                  required
                  maxLength={100}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--glass-border)] bg-transparent px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Event date and time (your device’s local time)
                <span className="mt-1 grid grid-cols-[minmax(0,1.3fr)_minmax(3.5rem,0.7fr)_minmax(3.5rem,0.7fr)_auto] gap-1.5">
                  <input
                    type="date"
                    value={manualEventDate}
                    onChange={(event) => setManualEventDate(event.target.value)}
                    required
                    aria-label="Event date"
                    className="min-h-[44px] min-w-0 rounded-xl border border-[var(--glass-border)] bg-transparent px-2 text-sm text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={manualEventHour}
                    onChange={(event) => setManualEventHour(event.target.value)}
                    required
                    aria-label="Event hour"
                    placeholder="HH"
                    className="min-h-[44px] min-w-0 rounded-xl border border-[var(--glass-border)] bg-transparent px-2 text-sm text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={manualEventMinute}
                    onChange={(event) => setManualEventMinute(event.target.value)}
                    required
                    aria-label="Event minute"
                    placeholder="MM"
                    className="min-h-[44px] min-w-0 rounded-xl border border-[var(--glass-border)] bg-transparent px-2 text-sm text-[var(--text-primary)]"
                  />
                  <select
                    value={manualEventPeriod}
                    onChange={(event) => setManualEventPeriod(event.target.value as 'AM' | 'PM')}
                    aria-label="AM or PM"
                    className="min-h-[44px] rounded-xl border border-[var(--glass-border)] bg-transparent px-2 text-sm text-[var(--text-primary)]"
                  >
                    <option>AM</option>
                    <option>PM</option>
                  </select>
                </span>
              </label>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)] md:col-span-2 md:justify-self-end"
              >
                Check time
              </button>
            </form>
          )}
        </div>

        {fileName && (
          <p className="mt-2 truncate text-xs font-medium text-[var(--aqi-accent)]">
            Loaded: {fileName}
          </p>
        )}

        {uploadError && (
          <p
            role="alert"
            className="mt-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-700 dark:text-rose-200"
          >
            {uploadError}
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
                className="max-h-56 space-y-2 overflow-x-auto overflow-y-auto pr-1"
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
                      Safer slot:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {clash.betterSlotLabel}
                      </strong>{' '}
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
            <span>
              {copiedParentsMsg ? 'Copied for Parents’ Group' : 'Copy Parents’ Group Message'}
            </span>
          </button>
        </div>
      )}
    </GlassCard>
  );
}
