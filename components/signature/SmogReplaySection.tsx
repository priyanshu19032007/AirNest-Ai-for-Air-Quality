'use client';

import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  Sparkles,
} from 'lucide-react';
import { clsx } from 'clsx';
import { summarizeSmogReplay } from '@/lib/smogReplay';
import { useAirStore } from '@/store/useAir';
import { useLogsStore } from '@/store/useLogs';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

export function SmogReplaySection() {
  const snapshot = useAirStore((s) => s.snapshot);
  const {
    dailyLogs,
    replayWindowDays,
    setReplayWindowDays,
    hydrateLogs,
    recordTodayActionWin,
  } = useLogsStore();

  const [winSavedToast, setWinSavedToast] = useState(false);
  const [showReplayDetails, setShowReplayDetails] = useState(false);

  const curPm25 = snapshot.current.pm25;
  const curLat = snapshot.location.lat;
  const curLon = snapshot.location.lon;

  useEffect(() => {
    void hydrateLogs(curPm25, curLat, curLon);
  }, [curPm25, curLat, curLon, hydrateLogs]);

  const summary = summarizeSmogReplay(dailyLogs, replayWindowDays);

  const handleLogTodayWin = async () => {
    await recordTodayActionWin(180, 'Completed clean-air routine & Home Twin seal today');
    setWinSavedToast(true);
    setTimeout(() => setWinSavedToast(false), 2600);
  };

  const handleExportReplayPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#102d54');
    grad.addColorStop(1, '#0c4e5c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(70, 70, 940, 940, 44);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2ee6c5';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`AIRNEST • ${replayWindowDays}-DAY SMOG REPLAY`, 125, 165);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText(snapshot.location.name, 125, 235);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(
      `What You Did: ~${Math.round(summary.totalActualDoseUg).toLocaleString()} µg  vs  Plan: ~${Math.round(summary.totalPlanDoseUg).toLocaleString()} µg`,
      125,
      320,
    );

    ctx.fillStyle = '#2ee6c5';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(
      `Biggest Single Win: −${Math.round(summary.biggestSingleWin.doseSavedUg)} µg`,
      125,
      430,
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText(summary.biggestSingleWin.note, 125, 485);

    ctx.fillText(
      `Potential Extra Savings: −${Math.round(summary.potentialExtraSavingsUg).toLocaleString()} µg`,
      125,
      620,
    );
    ctx.fillText(
      `CO₂ Saved: ~${Math.round(summary.co2SavedKg)} kg  •  Money Saved: ₹${Math.round(summary.moneySavedInr)}`,
      125,
      690,
    );

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Estimated privately from device logs • AirNest', 125, 920);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `airnest-smog-replay-${replayWindowDays}d.png`;
    a.click();
  };

  const chartData = summary.timeline.map((item) => ({
    date: item.date.slice(5),
    actual: Math.round(item.actualDoseUg),
    plan: Math.round(item.planDoseUg),
  }));

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="smog-replay" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              Saved Clean-Air History
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Smog Replay
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">
              Your recent exposure vs. following a clean-air routine — celebrate every small win.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-full border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setReplayWindowDays(days)}
                  className={clsx(
                    'min-h-[44px] rounded-full px-4 text-base font-semibold transition',
                    replayWindowDays === days
                      ? 'bg-slate-900 text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]'
                      : 'text-slate-700 dark:text-slate-300',
                  )}
                >
                  {days} Days
                </button>
              ))}
            </div>

            <ExplainWhyPopover
              title="How Smog Replay Works"
              explanation="Compares your local device logs against outdoor air data and a sealed-room plan."
              metric={`Saved vs no action: −${Math.round(summary.actualAvoidedVsUnmitigatedUg).toLocaleString()} µg`}
            />
          </div>
        </div>

        {/* Summary View First (Progressive Disclosure) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <GlassCard className={`${cardSurface} p-6 sm:p-8 lg:col-span-6`}>
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <Award className="h-6 w-6" />
              </span>
              <div>
                <p className="text-base font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Biggest Single Win ({summary.biggestSingleWin.date})
                </p>
                <p className="mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
                  ~{Math.round(summary.biggestSingleWin.doseSavedUg)} µg avoided
                </p>
                <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                  {summary.biggestSingleWin.note}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <MagneticButton type="button" size="md" onClick={handleLogTodayWin}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Log Today&apos;s Clean-Air Win</span>
              </MagneticButton>
            </div>
            {winSavedToast && (
              <p className="mt-3 text-base font-medium text-emerald-700 dark:text-emerald-300">
                <Sparkles className="mr-1.5 inline h-4 w-4" />
                Saved privately on your device!
              </p>
            )}
          </GlassCard>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-6">
            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                Potential Extra Savings ({replayWindowDays}d)
              </p>
              <p className="mt-2 text-3xl font-bold text-teal-700 dark:text-[var(--aqi-accent)]">
                ~{Math.round(summary.potentialExtraSavingsUg).toLocaleString()} µg
              </p>
            </GlassCard>

            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                Total Avoided vs No Action
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                ~{Math.round(summary.actualAvoidedVsUnmitigatedUg).toLocaleString()} µg
              </p>
            </GlassCard>

            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                CO₂ Saved ({replayWindowDays}d)
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-700 dark:text-emerald-300">
                ~{Math.round(summary.co2SavedKg)} kg
              </p>
            </GlassCard>

            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                Money Saved
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                ₹{Math.round(summary.moneySavedInr)}
              </p>
            </GlassCard>
          </div>
        </div>

        {/* Progressive Disclosure Chart */}
        <button
          type="button"
          aria-expanded={showReplayDetails}
          onClick={() => setShowReplayDetails((v) => !v)}
          className="mt-6 flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-300 bg-slate-50 px-6 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            <History className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <span>{showReplayDetails ? 'Hide Daily Replay Chart' : 'Show Full Timeline Chart & PNG Export'}</span>
          </span>
          {showReplayDetails ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </button>

        {showReplayDetails && (
          <GlassCard variant="elevated" className={`${cardSurface} mt-6 p-6 sm:p-8`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="font-semibold text-slate-900 dark:text-white">
                Daily Exposure (Amber) vs Clean-Air Plan (Teal)
              </span>
              <span className="text-slate-700 dark:text-slate-300">Estimated µg/day</span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="replayActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="replayPlan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.2)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15, 23, 42, 0.92)',
                      border: '1px solid rgba(148,163,184,0.35)',
                      borderRadius: '14px',
                      fontSize: '14px',
                      color: '#fff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Actual (µg)"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    fill="url(#replayActual)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="plan"
                    name="With plan (µg)"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#replayPlan)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <button
              type="button"
              onClick={handleExportReplayPng}
              className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Download className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
              <span>Download Shareable Replay Card (PNG)</span>
            </button>
          </GlassCard>
        )}
      </div>
    </section>
  );
}
