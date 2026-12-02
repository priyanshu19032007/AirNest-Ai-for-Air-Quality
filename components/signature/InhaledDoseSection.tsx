'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { clsx } from 'clsx';
import {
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

function roundWhole(val: number): number {
  return Math.round(Number.isFinite(val) ? val : 0);
}

export function InhaledDoseSection() {
  const snapshot = useAirStore((s) => s.snapshot);
  const { rooms, manualSensorPm25 } = useHomeStore();
  const { members, updateMember, addMember, removeMember } = useFamilyStore();

  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<DoseAgeGroup>('child');
  const [showFullBreakdown, setShowFullBreakdown] = useState(false);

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
  const playWindow = findLowestDosePlayWindow(
    snapshot.hourly,
    'child',
    'playing',
    snapshot.location.utcOffsetSeconds,
  );

  // Actionable headline rounded to whole numbers (no false micro-decimals)
  const sortedByPerKg = [...breakdowns].sort((a, b) => b.dosePerKg - a.dosePerKg);
  const highestPerson = sortedByPerKg[0];
  const conciseActionHeadline = highestPerson
    ? `${highestPerson.member.name} breathes the highest load (~${roundWhole(highestPerson.dosePerKg)} µg/kg). Keep them indoors or wearing an N95 outside.`
    : 'Track each family member’s daily PM2.5 exposure.';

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

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="dose-meter" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              Daily Exposure Check
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Family Inhaled Dose Meter
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">
              Simple daily PM2.5 estimates per family member with recommended outdoor windows.
            </p>
          </div>

          <ExplainWhyPopover
            title="How Daily Dose Is Estimated"
            explanation="Combines indoor room PM2.5, outdoor hours, breathing activity, and mask protection. Active children breathe more air per kg of body weight."
            metric={`Outside ~${roundWhole(snapshot.current.pm25)} µg/m³ • Indoor avg ~${roundWhole(homeSummary.averageIndoorPm25)} µg/m³`}
          />
        </div>

        {/* Actionable Summary Row */}
        <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <GlassCard
            variant="elevated"
            className={`${cardSurface} flex items-start gap-4 p-6 sm:p-8 lg:col-span-7`}
          >
            <Activity className="mt-1 h-6 w-6 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <div>
              <p className="text-base font-semibold uppercase tracking-wide text-teal-800 dark:text-[var(--aqi-accent)]">
                Key Family Takeaway
              </p>
              <p className="mt-2 text-lg font-semibold leading-relaxed text-slate-900 dark:text-white">
                {conciseActionHeadline}
              </p>
            </div>
          </GlassCard>

          {playWindow && (
            <GlassCard
              className={`${cardSurface} flex items-start justify-between gap-4 p-6 sm:p-8 lg:col-span-5`}
            >
              <div className="flex items-start gap-3">
                <Clock className="mt-1 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-300" />
                <div>
                  <p className="text-base font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Lowest-Dose Play Time
                  </p>
                  <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                    {playWindow.bestTimeLabel}
                  </p>
                  <p className="mt-1 text-base text-slate-700 dark:text-slate-300">
                    ~{roundWhole(playWindow.savingsPct)}% lower dose than peak hours
                  </p>
                </div>
              </div>
              <ExplainWhyPopover
                title="Play Planner Math"
                explanation="Checks daytime hours using a child's active breathing rate to find the cleanest window."
                metric={`Best ~${roundWhole(playWindow.bestDoseUgPerHr)} µg/hr vs Peak ~${roundWhole(playWindow.worstDoseUgPerHr)} µg/hr`}
              />
            </GlassCard>
          )}
        </div>

        {/* Default Clean View: Summary Cards per Family Member */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {breakdowns.map((b) => {
            const { member } = b;
            const maskInfo = getMaskTransmissionFactor(member.maskType, member.maskFit);
            const radius = 38;
            const circ = 2 * Math.PI * radius;
            const pctFill = Math.min(100, Math.round((b.totalDoseUg / maxDose) * 100));
            const dashOffset = circ - (pctFill / 100) * circ;
            const totalRounded = roundWhole(b.totalDoseUg);
            const perKgRounded = roundWhole(b.dosePerKg);
            const indoorDoseRounded = roundWhole(b.indoorDoseUg);
            const outdoorDoseRounded = roundWhole(b.outdoorDoseUg);
            const maskSavedRounded = roundWhole(b.maskSavedUg);

            const ringColor =
              b.status === 'Safe' ? '#10b981' : b.status === 'Elevated' ? '#f59e0b' : '#ef4444';

            return (
              <GlassCard
                key={member.id}
                variant="elevated"
                className={`${cardSurface} flex flex-col justify-between p-6 sm:p-8`}
              >
                <div>
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-badge-text)]">
                        <UserRound className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                          {member.name}
                        </h3>
                        <p className="text-base text-slate-700 dark:text-slate-300">
                          Room ~{roundWhole(b.indoorPm25)} µg/m³
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <ExplainWhyPopover
                        title={`${member.name} Breakdown`}
                        explanation={`Indoor (${member.indoorHours}h) + Outdoor (${member.outdoorHours}h, mask: ${maskInfo.efficiencyLabel}).`}
                        metric={`Total ~${totalRounded} µg • ~${perKgRounded} µg/kg • WHO ref ~${roundWhole(b.whoReferenceDoseUg)} µg`}
                      />
                      {members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMember(member.id)}
                          aria-label={`Remove ${member.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Visual Ring + Action Summary */}
                  <div className="my-4 flex items-center gap-5">
                    <div className="relative h-24 w-24 shrink-0">
                      <svg
                        viewBox="0 0 96 96"
                        className="h-full w-full -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke="rgba(148,163,184,0.28)"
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
                        <span className="text-lg font-bold text-slate-900 dark:text-white">
                          ~{totalRounded}
                        </span>
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          µg/day
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2 text-base">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-700 dark:text-slate-300">Per kg:</span>
                        <strong className="text-slate-900 dark:text-white">
                          ~{perKgRounded} µg/kg
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-700 dark:text-slate-300">Status:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {b.status}
                        </span>
                      </div>
                      {maskSavedRounded > 0 && (
                        <p className="flex items-center gap-1.5 text-base font-medium text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span>Mask cuts ~{maskSavedRounded} µg</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Deep Controls Hidden Behind Show Details Accordion */}
                  {showFullBreakdown && (
                    <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 text-base dark:border-slate-700">
                      <div className="flex justify-between text-base text-slate-700 dark:text-slate-300">
                        <span>Indoor ~{indoorDoseRounded} µg</span>
                        <span>Outdoor ~{outdoorDoseRounded} µg</span>
                      </div>

                      <div>
                        <div className="mb-1.5 flex justify-between">
                          <span className="text-slate-700 dark:text-slate-300">Outdoor hours</span>
                          <strong className="text-slate-900 dark:text-white">
                            {member.outdoorHours}h / day
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={8}
                          step={1}
                          value={member.outdoorHours}
                          aria-label={`Outdoor hours for ${member.name}`}
                          onChange={(e) => {
                            const outH = Number(e.target.value);
                            updateMember(member.id, {
                              outdoorHours: outH,
                              indoorHours: Math.max(12, 24 - outH),
                            });
                          }}
                          className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          value={member.outdoorActivity}
                          aria-label={`Outdoor activity for ${member.name}`}
                          onChange={(e) =>
                            updateMember(member.id, {
                              outdoorActivity: e.target.value as DoseActivity,
                            })
                          }
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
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
                          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                        >
                          {homeSummary.rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} (~{roundWhole(r.estimatedPm25)})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {(['none', 'cloth', 'surgical', 'n95'] as MaskType[]).map((mt) => (
                          <button
                            key={mt}
                            type="button"
                            onClick={() => updateMember(member.id, { maskType: mt })}
                            className={clsx(
                              'min-h-[44px] rounded-xl text-sm font-semibold uppercase transition',
                              member.maskType === mt
                                ? 'bg-slate-900 text-white ring-2 ring-[var(--aqi-accent)] dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]'
                                : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                            )}
                          >
                            {mt}
                          </button>
                        ))}
                      </div>

                      {member.maskType === 'n95' && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                          <span className="text-base text-slate-700 dark:text-slate-300">
                            Fit seal:
                          </span>
                          <div className="flex gap-1.5">
                            {(['loose', 'standard', 'snug'] as MaskFitQuality[]).map((fq) => (
                              <button
                                key={fq}
                                type="button"
                                onClick={() => updateMember(member.id, { maskFit: fq })}
                                className={clsx(
                                  'min-h-[40px] rounded-lg px-2.5 text-sm font-semibold capitalize',
                                  member.maskFit === fq
                                    ? 'bg-teal-600 text-white dark:bg-[var(--aqi-accent)] dark:text-slate-950'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
                                )}
                              >
                                {fq}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Progressive Disclosure Toggle + Add Family Member */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            aria-expanded={showFullBreakdown}
            onClick={() => setShowFullBreakdown((v) => !v)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-6 py-3 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <span>
              {showFullBreakdown ? 'Hide Details & Controls' : 'Show Details & Customize'}
            </span>
            {showFullBreakdown ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </button>

          <p className="flex items-center gap-2 text-base text-[var(--text-secondary)]">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-500" />
            <span>Model estimates only — seek urgent medical care for breathing distress.</span>
          </p>
        </div>

        {showFullBreakdown && (
          <form
            onSubmit={handleAddMember}
            className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/95 p-6 dark:border-slate-700 dark:bg-slate-900/90"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Add family member (e.g. Mom)"
              aria-label="New family member name"
              className="min-h-[48px] min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
            <select
              value={newAge}
              onChange={(e) => setNewAge(e.target.value as DoseAgeGroup)}
              aria-label="New family member age group"
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <option value="child">Child</option>
              <option value="adult">Adult</option>
              <option value="elderly">Elderly</option>
            </select>
            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
            >
              <Plus className="h-5 w-5" /> Add Person
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
