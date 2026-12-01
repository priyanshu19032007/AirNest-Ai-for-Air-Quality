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
import { Award, CheckCircle2, Download, History, Sparkles } from 'lucide-react';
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
      `What You Did: ${summary.totalActualDoseUg.toLocaleString()} µg  vs  Plan: ${summary.totalPlanDoseUg.toLocaleString()} µg`,
      125,
      320,
    );

    ctx.fillStyle = '#2ee6c5';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(
      `Biggest Single Win: −${summary.biggestSingleWin.doseSavedUg} µg`,
      125,
      430,
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText(summary.biggestSingleWin.note, 125, 485);

    ctx.fillText(
      `Potential Extra Savings: −${summary.potentialExtraSavingsUg.toLocaleString()} µg (~${summary.cigEqDifference} cig-eq*)`,
      125,
      620,
    );
    ctx.fillText(
      `CO₂ Saved: ${summary.co2SavedKg} kg  •  Money Saved: ₹${summary.moneySavedInr}`,
      125,
      690,
    );

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(
      '*Estimates via AirNest IndexedDB logs & Berkeley Earth ~22 µg/m³ approximation.',
      125,
      920,
    );

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `airnest-smog-replay-${replayWindowDays}d.png`;
    a.click();
  };

  const chartData = summary.timeline.map((item) => ({
    date: item.date.slice(5),
    actual: item.actualDoseUg,
    plan: item.planDoseUg,
  }));

  return (
    <section id="smog-replay" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              Alternate You • Saved Daily Logs + Past Air Data
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Smog Replay
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              Compare the last {replayWindowDays} days side by side: what you actually breathed vs.
              following your clean-air plan—celebrate every win with zero guilt.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="liquid-glass flex rounded-full p-1">
              {([7, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setReplayWindowDays(days)}
                  className={clsx(
                    'min-h-[38px] rounded-full px-4 text-xs font-semibold transition',
                    replayWindowDays === days
                      ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]',
                  )}
                >
                  Last {days} Days
                </button>
              ))}
            </div>

            <ExplainWhyPopover
              title="How Smog Replay Works"
              explanation="Compares your saved daily logs (stored safely on your device) against past local PM2.5 levels and a clean-air plan (timed windows, bedroom filter, and N95 travel)."
              metric={`Window: ${replayWindowDays} days • Saved vs no fixes: −${summary.actualAvoidedVsUnmitigatedUg.toLocaleString()} µg`}
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Dual Timeline Chart */}
          <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <History className="h-4 w-4 text-[var(--aqi-accent)]" />
                &ldquo;What You Did&rdquo; (Amber) vs &ldquo;Clean-Air Plan&rdquo; (Aqua)
              </span>
              <span className="text-[var(--text-muted)]">Estimated daily inhaled PM2.5 (µg)</span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="replayActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ff9f43" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#ff9f43" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="replayPlan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2ee6c5" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#2ee6c5" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(12, 28, 54, 0.85)',
                      border: '1px solid rgba(255,255,255,0.25)',
                      borderRadius: '14px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="What you did (µg)"
                    stroke="#ff9f43"
                    strokeWidth={2}
                    fill="url(#replayActual)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="plan"
                    name="With clean-air plan (µg)"
                    stroke="#2ee6c5"
                    strokeWidth={2.5}
                    fill="url(#replayPlan)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <MagneticButton type="button" size="sm" onClick={handleLogTodayWin}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Log Today&apos;s Clean-Air Win</span>
              </MagneticButton>

              <button
                type="button"
                onClick={handleExportReplayPng}
                className="liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
              >
                <Download className="h-4 w-4 text-[var(--aqi-accent)]" />
                <span>Shareable Replay Card (PNG)</span>
              </button>
            </div>
            {winSavedToast && (
              <p className="mt-2 text-xs text-emerald-300">
                <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                Today&apos;s win saved privately on your device!
              </p>
            )}
          </GlassCard>

          {/* Right Metrics + Biggest Single Win Celebration Card */}
          <div className="space-y-4 lg:col-span-5">
            <GlassCard refraction className="border border-emerald-400/35 p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                  <Award className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Biggest Single Win ({summary.biggestSingleWin.date})
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                    −{summary.biggestSingleWin.doseSavedUg} µg avoided
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {summary.biggestSingleWin.note}
                  </p>
                </div>
              </div>
            </GlassCard>

            <div className="grid grid-cols-2 gap-3">
              <GlassCard className="p-4">
                <p className="text-[11px] text-[var(--text-muted)]">Extra Savings Possible</p>
                <p className="mt-1 text-xl font-bold text-[var(--aqi-accent)]">
                  −{summary.potentialExtraSavingsUg.toLocaleString()} µg
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  If plan followed {replayWindowDays}d
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <p className="text-[11px] text-[var(--text-muted)]">Cigarette-Eq Gap*</p>
                <p className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                  {summary.cigEqDifference} cigs
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                  *Berkeley Earth approx.
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <p className="text-[11px] text-[var(--text-muted)]">CO₂ Saved ({replayWindowDays}d)</p>
                <p className="mt-1 text-xl font-bold text-emerald-300">
                  {summary.co2SavedKg} kg
                </p>
              </GlassCard>

              <GlassCard className="p-4">
                <p className="text-[11px] text-[var(--text-muted)]">Money Saved</p>
                <p className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                  ₹{summary.moneySavedInr}
                </p>
              </GlassCard>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
