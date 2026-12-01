'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarCheck2,
  CalendarClock,
  Check,
  Copy,
  Upload,
} from 'lucide-react';
import { analyzeCalendarClashes, buildSampleFamilyIcs } from '@/lib/icsShield';
import { useAirStore } from '@/store/useAir';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

export function CalendarShieldSection() {
  const snapshot = useAirStore((s) => s.snapshot);
  const [icsText, setIcsText] = useState<string>(() => buildSampleFamilyIcs());
  const [fileName, setFileName] = useState<string>('Sample Family Calendar (.ics)');
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [notifyToast, setNotifyToast] = useState<string | null>(null);

  const report = useMemo(
    () => analyzeCalendarClashes(icsText, snapshot.hourly, snapshot.location.name),
    [icsText, snapshot.hourly, snapshot.location.name],
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setIcsText(text);
    setFileName(file.name);
  };

  const handleCopyWhatsapp = async () => {
    try {
      await navigator.clipboard.writeText(report.whatsappDraft);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleScheduleNotification = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification('AirNest Calendar Auto-Shield', {
            body: report.notificationAdvice,
            icon: '/icons/icon-192.svg',
          });
          setNotifyToast(`Alert sent: ${report.notificationAdvice}`);
          return;
        }
      } catch {
        // fallback toast
      }
    }
    setNotifyToast(report.notificationAdvice);
  };

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="calendar-shield" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              On-Device Schedule Check
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Calendar Auto-Shield
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">
              Import an <code>.ics</code> file privately on your device to spot high-smog clashes.
            </p>
          </div>

          <ExplainWhyPopover
            title="How Calendar Auto-Shield Works"
            explanation="Reads your .ics file locally in your browser and checks upcoming events against the 48h forecast."
            metric={`Scanned ${report.totalScannedEvents} events • ${report.clashes.length} clash(es)`}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Upload + Detected 48h Clashes */}
          <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8 lg:col-span-7`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Active calendar
                </p>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{fileName}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                  <Upload className="h-4 w-4 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <span>Import .ics File</span>
                  <input
                    type="file"
                    accept=".ics,.ical,text/calendar"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setIcsText(buildSampleFamilyIcs());
                    setFileName('Sample Family Calendar (.ics)');
                  }}
                  className="min-h-[48px] rounded-full border border-slate-300 bg-white px-4 text-base font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  Load Sample 48h
                </button>
              </div>
            </div>

            {report.clashes.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-base font-medium text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200">
                <CalendarCheck2 className="h-5 w-5 shrink-0" />
                <span>
                  No high-smog clashes detected across {report.totalScannedEvents} upcoming events!
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                {report.clashes.map((c) => (
                  <div
                    key={c.event.id}
                    className="rounded-2xl border border-amber-300 bg-white p-5 text-base dark:border-amber-500/40 dark:bg-slate-800/80"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-300" />
                        {c.event.summary}
                      </span>
                      <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-900 dark:bg-rose-500/25 dark:text-rose-200">
                        US AQI {Math.round(c.forecastAqi)} • {c.severity}
                      </span>
                    </div>

                    <p className="mt-1.5 text-base text-slate-700 dark:text-slate-300">
                      {new Date(c.event.startIso).toLocaleString([], {
                        weekday: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                      {c.event.location ? ` • ${c.event.location}` : ''}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/70">
                      <span className="font-medium text-teal-800 dark:text-[var(--aqi-accent)]">
                        <strong>Fix:</strong> {c.suggestedAction}
                      </span>
                      <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-300">
                        ~{Math.round(c.doseReductionPct)}% lower dose
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Right Column: Parents WhatsApp Draft + Notification Reminder */}
          <div className="space-y-6 lg:col-span-5">
            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <div className="mb-4 flex items-center gap-2.5">
                <CalendarClock className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Parents&apos; WhatsApp Draft
                </h3>
              </div>

              <pre className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-5 font-sans text-base leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                {report.whatsappDraft}
              </pre>

              <div className="mt-5 flex flex-wrap gap-3">
                <MagneticButton type="button" size="md" onClick={handleCopyWhatsapp}>
                  {copiedDraft ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedDraft ? 'Copied Draft!' : 'Copy for WhatsApp'}</span>
                </MagneticButton>

                <button
                  type="button"
                  onClick={handleScheduleNotification}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <Bell className="h-4 w-4 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <span>Leave-Time Alert</span>
                </button>
              </div>

              {notifyToast && (
                <p className="mt-4 rounded-xl bg-[var(--aqi-badge-bg)] px-4 py-3 text-base text-[var(--aqi-badge-text)]">
                  {notifyToast}
                </p>
              )}
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
