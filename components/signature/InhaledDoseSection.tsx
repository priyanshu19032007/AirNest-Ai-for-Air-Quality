'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Clock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { clsx } from 'clsx';
import {
  buildDoseComparisonSentence,
  calculateMemberDailyDose,
  findLowestDosePlayWindow,
  getMaskTransmissionFactor,
  type DoseActivity,
  type DoseAgeGroup,
  type MaskFitQuality,
  type MaskType,
} from '@/lib/doseCalc';
import { simulateHomeTwin } from '@/lib/homeTwin';
import { useAirStore } from '@/store/useAir';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

export function InhaledDoseSection() {
  const snapshot = useAirStore((s) => s.snapshot);
  const { rooms, manualSensorPm25 } = useHomeStore();
  const { members, updateMember, addMember, removeMember } = useFamilyStore();

  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<DoseAgeGroup>('child');

  const homeSummary = simulateHomeTwin(rooms, snapshot.current.pm25, manualSensorPm25);

  const breakdowns = members.map((member) => {
    const room =
      homeSummary.rooms.find((r) => r.id === member.roomId) ?? homeSummary.cleanestSleepRoom;
    const indoorPm25 = room?.estimatedPm25 ?? homeSummary.averageIndoorPm25;
    return calculateMemberDailyDose({
      member,
      indoorPm25,
      outdoorPm25: snapshot.current.pm25,
    });
  });

  const maxDose = Math.max(100, ...breakdowns.map((b) => b.totalDoseUg));
  const comparisonSentence = buildDoseComparisonSentence(breakdowns);
  const playWindow = findLowestDosePlayWindow(snapshot.hourly, 'child', 'playing');

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addMember({
      name: newName.trim(),
      ageGroup: newAge,
      weightKg: newAge === 'child' ? 25 : newAge === 'elderly' ? 60 : 68,
      indoorHours: 22,
      outdoorHours: 2,
      outdoorActivity: newAge === 'child' ? 'playing' : 'walking',
      indoorActivity: 'sitting',
      maskType: 'none',
      maskFit: 'standard',
      roomId: homeSummary.cleanestSleepRoom.id,
    });
    setNewName('');
  };

  return (
    <section id="dose-meter" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              What You Actually Breathe • Rough Estimate
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Family Inhaled Dose Meter
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              See roughly how much PM2.5 smoke each family member breathes today—based on their age,
              activity, indoor room air, and mask fit.
            </p>
          </div>

          <ExplainWhyPopover
            title="How Daily Dose Is Estimated"
            explanation="Daily Dose (µg) = Air PM2.5 × Breathing Speed × Hours × Mask Filter. Kids breathe 2–3× more air per kg of body weight while playing, so we show both total smoke and per-kg load."
            metric={`Outside now: ${snapshot.current.pm25} µg/m³ • Indoor Twin Avg: ${homeSummary.averageIndoorPm25} µg/m³`}
          />
        </div>

        {/* Human Comparison Insight + Play Planner */}
        <div className="mb-6 grid gap-4 lg:grid-cols-12">
          <GlassCard variant="elevated" className="flex items-start gap-3 p-5 lg:col-span-7">
            <Activity className="mt-0.5 h-5 w-5 shrink-0 text-[var(--aqi-accent)]" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
                Why One AQI Hits Every Person Differently
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                {comparisonSentence}
              </p>
            </div>
          </GlassCard>

          {playWindow && (
            <GlassCard className="flex items-center justify-between gap-3 p-5 lg:col-span-5">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Lowest-Dose Play Planner
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    Best window: {playWindow.bestTimeLabel} (~{playWindow.bestDoseUgPerHr} µg/hr)
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {playWindow.savingsPct}% lower child dose than peak ({playWindow.worstTimeLabel})
                  </p>
                </div>
              </div>
              <ExplainWhyPopover
                title="Play Planner Math"
                explanation="Scans the next 24h hourly PM2.5 forecast (06:00–20:00) using a child's playing ventilation rate (~1.85 m³/h) to minimize acute lung dose."
                metric={`Best: ${playWindow.pm25AtBest} µg/m³ (${playWindow.bestDoseUgPerHr} µg/h) vs Peak (${playWindow.worstDoseUgPerHr} µg/h)`}
              />
            </GlassCard>
          )}
        </div>

        {/* Per-Member Animated Rings, Dose/kg Bars & Interactive Controls */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {breakdowns.map((b) => {
            const { member } = b;
            const maskInfo = getMaskTransmissionFactor(member.maskType, member.maskFit);
            const radius = 38;
            const circ = 2 * Math.PI * radius;
            const pctFill = Math.min(100, Math.round((b.totalDoseUg / maxDose) * 100));
            const dashOffset = circ - (pctFill / 100) * circ;

            const ringColor =
              b.status === 'Safe' ? '#2ee6c5' : b.status === 'Elevated' ? '#f2c94c' : '#ff5c77';

            return (
              <GlassCard key={member.id} variant="elevated" className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
                        <UserRound className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {member.name}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {member.weightKg} kg • Room PM2.5: {b.indoorPm25} µg/m³
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <ExplainWhyPopover
                        title={`${member.name} Dose`}
                        explanation={`Indoor (${member.indoorHours}h × ${b.indoorPm25} µg/m³) + Outdoor (${member.outdoorHours}h × ${b.outdoorPm25} µg/m³ during ${member.outdoorActivity}, mask ${maskInfo.efficiencyLabel}).`}
                        metric={`Total: ${b.totalDoseUg} µg est. (${b.dosePerKg} µg/kg) • WHO ref: ~${b.whoReferenceDoseUg} µg`}
                      />
                      {members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMember(member.id)}
                          aria-label={`Remove ${member.name}`}
                          className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Animated Glass Ring + Dose/kg */}
                  <div className="my-3 flex items-center gap-4">
                    <div className="relative h-24 w-24 shrink-0">
                      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke="rgba(255,255,255,0.14)"
                          strokeWidth="8"
                        />
                        <motion.circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          animate={{ strokeDashoffset: dashOffset }}
                          transition={{ duration: 0.7 }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          {Math.round(b.totalDoseUg)}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">µg est.</span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">Dose per kg:</span>
                        <strong className="text-[var(--aqi-accent)]">{b.dosePerKg} µg/kg</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">Status vs WHO:</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {b.ratioToWho}× ({b.status})
                        </span>
                      </div>
                      {/* Indoor vs Outdoor stacked bar */}
                      <div className="h-2.5 flex overflow-hidden rounded-full bg-white/10">
                        <div
                          className="bg-sky-400"
                          title={`Indoor: ${b.indoorDoseUg} µg`}
                          style={{
                            width: `${b.totalDoseUg > 0 ? Math.round((b.indoorDoseUg / b.totalDoseUg) * 100) : 50}%`,
                          }}
                        />
                        <div
                          className="bg-amber-400"
                          title={`Outdoor: ${b.outdoorDoseUg} µg`}
                          style={{
                            width: `${b.totalDoseUg > 0 ? Math.round((b.outdoorDoseUg / b.totalDoseUg) * 100) : 50}%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                        <span>Indoor: {b.indoorDoseUg} µg</span>
                        <span>Outdoor: {b.outdoorDoseUg} µg</span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Activity & Mask Controls */}
                  <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3 text-xs">
                    <div>
                      <div className="mb-1 flex justify-between">
                        <span className="text-[var(--text-muted)]">Outdoor time</span>
                        <strong className="text-[var(--text-primary)]">{member.outdoorHours}h / day</strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={8}
                        step={0.5}
                        value={member.outdoorHours}
                        aria-label={`Outdoor hours for ${member.name}`}
                        onChange={(e) => {
                          const outH = Number(e.target.value);
                          updateMember(member.id, {
                            outdoorHours: outH,
                            indoorHours: Math.max(12, 24 - outH),
                          });
                        }}
                        className="h-1.5 w-full cursor-pointer accent-[var(--aqi-accent)]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={member.outdoorActivity}
                        aria-label={`Outdoor activity for ${member.name}`}
                        onChange={(e) =>
                          updateMember(member.id, { outdoorActivity: e.target.value as DoseActivity })
                        }
                        className="min-h-[38px] rounded-xl border border-white/15 bg-slate-900/60 px-2.5 text-xs text-[var(--text-primary)]"
                      >
                        <option value="sitting">Sitting</option>
                        <option value="walking">Walking</option>
                        <option value="cycling">Cycling</option>
                        <option value="playing">Running / Play</option>
                      </select>

                      <select
                        value={member.roomId}
                        aria-label={`Assigned Home Twin room for ${member.name}`}
                        onChange={(e) => updateMember(member.id, { roomId: e.target.value })}
                        className="min-h-[38px] rounded-xl border border-white/15 bg-slate-900/60 px-2.5 text-xs text-[var(--text-primary)]"
                      >
                        {homeSummary.rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.estimatedPm25})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Mask Toggle + Fit Caveat */}
                    <div className="grid grid-cols-4 gap-1">
                      {(['none', 'cloth', 'surgical', 'n95'] as MaskType[]).map((mt) => (
                        <button
                          key={mt}
                          type="button"
                          onClick={() => updateMember(member.id, { maskType: mt })}
                          className={clsx(
                            'min-h-[34px] rounded-xl text-[11px] font-semibold uppercase transition',
                            member.maskType === mt
                              ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                              : 'bg-white/10 text-[var(--text-muted)]',
                          )}
                        >
                          {mt}
                        </button>
                      ))}
                    </div>

                    {member.maskType === 'n95' && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-2.5 py-1.5">
                        <span className="text-[11px] text-[var(--text-secondary)]">Fit seal:</span>
                        <div className="flex gap-1">
                          {(['loose', 'standard', 'snug'] as MaskFitQuality[]).map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              onClick={() => updateMember(member.id, { maskFit: fq })}
                              className={clsx(
                                'rounded-lg px-2 py-0.5 text-[10px] font-semibold capitalize',
                                member.maskFit === fq
                                  ? 'bg-[var(--aqi-accent)] text-slate-950'
                                  : 'bg-white/10 text-[var(--text-secondary)]',
                              )}
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-[var(--text-muted)]">
                      {b.maskSavedUg > 0 ? (
                        <span className="text-emerald-300">
                          <ShieldCheck className="mr-1 inline h-3 w-3" />
                          Mask saves ~{b.maskSavedUg} µg today. {maskInfo.fitCaveat}
                        </span>
                      ) : (
                        maskInfo.fitCaveat
                      )}
                    </p>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Add Member + Medical Disclaimer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <form onSubmit={handleAddMember} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Add family member (e.g. Mom)"
              aria-label="New family member name"
              className="min-h-[42px] rounded-full border border-white/20 bg-white/10 px-4 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <select
              value={newAge}
              onChange={(e) => setNewAge(e.target.value as DoseAgeGroup)}
              aria-label="New family member age group"
              className="min-h-[42px] rounded-full border border-white/20 bg-slate-900/70 px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="child">Child</option>
              <option value="adult">Adult</option>
              <option value="elderly">Elderly</option>
            </select>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Person
            </button>
          </form>

          <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
            <span>
              <Sparkles className="mr-1 inline h-3 w-3" />
              Model estimates only, not a medical device. Seek urgent medical help for breathing
              distress or chest pain.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
