'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { buildCleanAirRoutine } from '@/lib/airApi';
import { buildExposureContextPayload } from '@/lib/exposureContext';
import { formatAiSourceLabel, streamAssistantReply } from '@/lib/aiClient';
import { calculateVulnerabilityScore, getAqiMeta, pm25ToCigarettes } from '@/lib/aqiMath';
import { useAirStore } from '@/store/useAir';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { Navbar } from '@/components/ui/Navbar';

export default function FamilyBriefPage() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const familyMembers = useFamilyStore((s) => s.members);
  const { rooms, manualSensorPm25 } = useHomeStore();

  const [copied, setCopied] = useState(false);
  const [aiBrief, setAiBrief] = useState<string>('');
  const [aiSource, setAiSource] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);

  const handleGenerateAiBrief = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiBrief('');
    try {
      const exposureContext = buildExposureContextPayload({
        air: snapshot,
        familyMembers,
        rooms,
        manualSensorPm25,
      });
      const { data, source, streamedText } = await streamAssistantReply({
        messages: [
          {
            role: 'user',
            content:
              'Give a concise 4-bullet Family & School Safety Plan for today based on our live AQI, kids/elderly dose, and cleanest room.',
          },
        ],
        profile,
        air: snapshot,
        locale,
        exposureContext,
        onDelta: (partial) => setAiBrief(partial),
      });
      setAiBrief(data?.answer || streamedText || 'Keep windows shut during peak hours and prioritize N95 masks outdoors.');
      setAiSource(source);
    } catch {
      setAiBrief('Could not reach GenAI right now — follow the checklist below for today.');
    } finally {
      setAiLoading(false);
    }
  };

  const meta = getAqiMeta(snapshot.current.usAqi);
  const vuln = calculateVulnerabilityScore(profile);
  const routine = buildCleanAirRoutine(snapshot, profile, 0);
  const cigs = pm25ToCigarettes(snapshot.current.pm25, 24);
  const vent = routine.find((r) => r.id === 'ventilation')?.bestWindow ?? '1:00 PM – 3:00 PM';
  const play = routine.find((r) => r.id === 'kids-play');

  const whatsappText = [
    `🌬️ *AirNest Family & School Safety Brief*`,
    `📍 *City:* ${snapshot.location.name}`,
    `📊 *US AQI:* ${snapshot.current.usAqi} (${meta.category}) • PM2.5: ${snapshot.current.pm25} µg/m³`,
    `🚬 *24h Context:* ≈ ~${cigs} cigarettes equiv. (Berkeley Earth approx.)`,
    `🌡️ *Inversion Risk:* ${snapshot.current.inversionRisk}`,
    ``,
    `🚦 *Today's Calls:*`,
    `• Outdoor Play: *${meta.outdoorPlayStatus}* (${play?.bestWindow ?? 'Midday only'})`,
    `• Window Ventilation: *${meta.openWindowsStatus}* (Best window: ${vent})`,
    `• School Commute: Enclosed transit or snug N95/KF94 for kids`,
    `• Home Action: Wet mop, seal door gaps, avoid incense/coils`,
    ``,
    `Generated locally via AirNest (zero tracking).`,
  ].join('\n');

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleDownloadBriefPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0b2230');
    grad.addColorStop(1, '#182436');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(60, 60, 960, 1230, 40);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2ee6c5';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('AIRNEST • FAMILY & SCHOOL SAFETY BRIEF', 110, 150);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(snapshot.location.name, 110, 230);

    ctx.fillStyle = '#ffb3c1';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText(
      `US AQI ${snapshot.current.usAqi} (${meta.category}) • PM2.5 ${snapshot.current.pm25} µg/m³`,
      110,
      305,
    );

    const lines = [
      `• Outdoor Play Status: ${meta.outdoorPlayStatus}`,
      `• Window Ventilation: ${meta.openWindowsStatus} (Best: ${vent})`,
      `• Inversion Trapping Risk: ${snapshot.current.inversionRisk}`,
      `• Outdoor 24h Equiv: ~${cigs} cigarettes (Berkeley Earth approx.)`,
      `• School Transit: Use enclosed cabin or fitted N95/KF94`,
      `• Bedroom Protocol: Seal door gaps, wet mop, zero coils/incense`,
    ];

    ctx.fillStyle = '#e2f1f8';
    ctx.font = '32px system-ui, sans-serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 110, 420 + idx * 88);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(
      'Not a medical device. Seek medical help immediately for breathing distress.',
      110,
      1210,
    );

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `airnest-family-brief-${snapshot.location.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  return (
    <div className="min-h-screen px-4 pb-24 pt-24 sm:px-6 lg:px-8">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main id="main-content" className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="liquid-glass inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>

          <div className="flex flex-wrap gap-2">
            <MagneticButton type="button" size="sm" onClick={handleCopyWhatsApp}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied for WhatsApp!' : 'Copy for School WhatsApp'}</span>
            </MagneticButton>
            <button
              type="button"
              onClick={() => void handleGenerateAiBrief()}
              disabled={aiLoading}
              className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--aqi-accent)] hover:bg-[var(--glass-bg-hover)]"
            >
              {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{aiLoading ? 'Generating GenAI Plan...' : '✨ GenAI Summary'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBriefPng}
              className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Download className="h-4 w-4 text-[var(--aqi-accent)]" />
              <span>Save PNG</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Printer className="h-4 w-4 text-[var(--aqi-accent)]" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <GlassCard variant="elevated" className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/15 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
                AirNest One-Tap Family Safety Brief
              </p>
              <h1 className="mt-1 text-3xl font-semibold text-[var(--text-primary)]">
                {snapshot.location.name}
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Generated {new Date().toLocaleDateString()} • Household Vulnerability: {vuln.score}
                /100 ({vuln.level})
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--aqi-badge-bg)] px-4 py-3 text-right">
              <p className="text-xs font-medium text-[var(--text-muted)]">US AQI</p>
              <p className="text-4xl font-bold text-[var(--aqi-accent)]">
                {snapshot.current.usAqi}
              </p>
              <p className="text-xs font-semibold text-[var(--aqi-badge-text)]">{meta.category}</p>
            </div>
          </div>

          <div className="my-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-xs text-[var(--text-muted)]">Outdoor Play</p>
              <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                {meta.outdoorPlayStatus}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-xs text-[var(--text-muted)]">Best Ventilation Window</p>
              <p className="mt-1 text-sm font-bold text-[var(--aqi-accent)]">{vent}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-xs text-[var(--text-muted)]">Inversion Risk</p>
              <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                {snapshot.current.inversionRisk}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {aiBrief && (
              <div className="mb-4 rounded-2xl border border-[var(--aqi-accent)]/40 bg-[var(--aqi-badge-bg)] p-4 text-xs">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--aqi-accent)]">
                    <Sparkles className="h-3.5 w-3.5" /> GenAI Personalized Daily Summary
                  </span>
                  {aiSource && (
                    <span className="text-[10px] font-semibold text-[var(--aqi-badge-text)]">
                      {formatAiSourceLabel(aiSource)}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-line leading-relaxed text-[var(--text-primary)]">
                  {aiBrief}
                </p>
              </div>
            )}

            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Daily Action Checklist
            </h2>
            {routine.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-4 py-3 text-xs"
              >
                <div>
                  <strong className="text-sm text-[var(--text-primary)]">{r.activity}</strong>
                  <p className="text-[var(--text-secondary)]">Best: {r.bestWindow}</p>
                </div>
                <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 font-semibold text-[var(--aqi-badge-text)]">
                  {r.status} • {r.impactChip}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p>
              Educational planning tool only—not a medical device. Seek medical help immediately for
              chest pain, wheezing, or acute breathing difficulty.
            </p>
          </div>
        </GlassCard>
      </main>
    </div>
  );
}
