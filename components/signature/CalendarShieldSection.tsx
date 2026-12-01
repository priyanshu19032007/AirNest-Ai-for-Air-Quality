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

  return (
    <section id="calendar-shield" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              100% On-Device Calendar Check • No Google Login
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Calendar Auto-Shield
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              Upload any <code>.ics</code> calendar file—AirNest checks the next 48 hours of school
              runs, sports, and errands privately on your device and warns about heavy-smog times.
            </p>
          </div>

          <ExplainWhyPopover
            title="How Calendar Auto-Shield Works"
            explanation="Reads your .ics file privately in your browser—your schedule never leaves your device. Matches event times with the 48h PM2.5 forecast and suggests cleaner times."
            metric={`Checked ${report.totalScannedEvents} upcoming events • ${report.clashes.length} high-smog clash(es)`}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Upload + Detected 48h Clashes */}
          <GlassCard variant="elevated" className="p-6 lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[var(--text-muted)]">Active calendar</p>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{fileName}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="liquid-glass inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]">
                  <Upload className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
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
                  className="min-h-[42px] rounded-full bg-white/10 px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/20"
                >
                  Load Sample 48h
                </button>
              </div>
            </div>

            {report.clashes.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl bg-emerald-500/15 p-4 text-xs text-emerald-200">
                <CalendarCheck2 className="h-5 w-5 shrink-0" />
                <span>
                  No high-smog calendar clashes detected across {report.totalScannedEvents} events in
                  the next 48 hours!
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                {report.clashes.map((c) => (
                  <div
                    key={c.event.id}
                    className="rounded-2xl border border-amber-400/30 bg-white/10 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        <AlertTriangle className="h-4 w-4 text-amber-300" />
                        {c.event.summary}
                      </span>
                      <span className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                        US AQI {c.forecastAqi} • {c.severity} Clash
                      </span>
                    </div>

                    <p className="mt-1 text-[var(--text-muted)]">
                      {new Date(c.event.startIso).toLocaleString([], {
                        weekday: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                      {c.event.location ? ` • ${c.event.location}` : ''}
                    </p>

                    <p className="mt-2 text-[var(--text-secondary)]">{c.reason}</p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2">
                      <span className="text-[var(--aqi-accent)]">
                        <strong>Shield Fix:</strong> {c.suggestedAction}
                      </span>
                      <span className="shrink-0 font-semibold text-emerald-300">
                        ~{c.doseReductionPct}% lower dose
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Right Column: Parents WhatsApp Draft + Notification Reminder */}
          <div className="space-y-5 lg:col-span-5">
            <GlassCard refraction className="p-6">
              <div className="mb-3 flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-[var(--aqi-accent)]" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Parents&apos; WhatsApp Group Message Draft
                </h3>
              </div>

              <pre className="whitespace-pre-wrap rounded-2xl bg-black/25 p-4 font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
                {report.whatsappDraft}
              </pre>

              <div className="mt-4 flex flex-wrap gap-2">
                <MagneticButton type="button" size="sm" onClick={handleCopyWhatsapp}>
                  {copiedDraft ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedDraft ? 'Copied Draft!' : 'Copy for WhatsApp'}</span>
                </MagneticButton>

                <button
                  type="button"
                  onClick={handleScheduleNotification}
                  className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
                >
                  <Bell className="h-4 w-4 text-[var(--aqi-accent)]" />
                  <span>Test Leave-Time Alert</span>
                </button>
              </div>

              {notifyToast && (
                <p className="mt-3 rounded-xl bg-[var(--aqi-badge-bg)] px-3 py-2 text-xs text-[var(--aqi-badge-text)]">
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
