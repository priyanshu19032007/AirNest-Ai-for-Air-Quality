'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { computeBreathBudget, calculateVulnerabilityScore } from '@/lib/aqiMath';
import { simulateHomeTwin } from '@/lib/homeTwin';
import { INDOOR_INTERVENTIONS } from '@/lib/impactCalc';
import { useAirStore } from '@/store/useAir';
import { useBudgetStore } from '@/store/useBudget';
import { useDailyStore } from '@/store/useDaily';
import { useHomeStore } from '@/store/useHome';
import { useProfileStore } from '@/store/useProfile';
import { ExplainWhyPopover } from './ExplainWhyPopover';

export function BreathBudgetRing() {
  const t = useTranslations('hero');
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const activeIndoorIds = useBudgetStore((s) => s.activeIndoorIds);
  const completedRoutineIds = useBudgetStore((s) => s.completedRoutineIds);
  const rawDailySavedUgHrs = useDailyStore((s) =>
    Object.values(s.completedTaskUgHrs).reduce((sum, val) => sum + val, 0),
  );
  const dailySavedUgHrs = mounted ? rawDailySavedUgHrs : 0;
  const { rooms, manualSensorPm25 } = useHomeStore();

  const vuln = calculateVulnerabilityScore(profile);
  const homeTwin = simulateHomeTwin(rooms, snapshot.current.pm25, manualSensorPm25);
  const unmitigatedIndoor = snapshot.current.pm25 * 0.72;
  const homeTwinSavedUgHrs = Math.max(0, (unmitigatedIndoor - homeTwin.averageIndoorPm25) * 16);

  // Saved exposure from Home Air Twin + Indoor Lab choices + completed Routine items
  const indoorSavedUgHrs = activeIndoorIds.reduce((sum, id) => {
    const pct = INDOOR_INTERVENTIONS[id]?.reductionPct ?? 0;
    return sum + snapshot.current.pm25 * 0.3 * (pct / 100) * 12;
  }, 0);
  const routineSavedUgHrs = completedRoutineIds.length * 28;

  const budget = computeBreathBudget(
    snapshot.current.pm25,
    vuln.score,
    homeTwinSavedUgHrs + indoorSavedUgHrs + routineSavedUgHrs + dailySavedUgHrs,
  );

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.min(100, budget.percentUsed);
  const dashOffset = circumference - (clampedPct / 100) * circumference;

  const ringColor =
    budget.status === 'Safe'
      ? '#2ee6c5'
      : budget.status === 'Tight'
        ? '#f2c94c'
        : '#ff5c77';

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="55"
            cy="55"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="10"
          />
          <motion.circle
            cx="55"
            cy="55"
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold leading-none text-[var(--text-primary)]">
            {budget.percentUsed}%
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {budget.status}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
            {t('breathBudgetTitle')}
          </p>
          <ExplainWhyPopover
            title="Daily Breath Budget"
            explanation="Works like a daily budget for clean air based on the safe WHO daily PM2.5 limit (15 µg/m³), tuned for your family's health needs. Clean rooms and smart timing give you more breathing room."
            metric={`Safe daily limit: ${budget.dailyLimitUgHrs} µg·h/m³ • Saved today: ${budget.savedUgHrs} µg·h/m³`}
          />
        </div>
        <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
          Net {budget.netExposureUgHrs} / {budget.dailyLimitUgHrs} µg·h
        </p>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Actions saved{' '}
          <span className="font-semibold text-[var(--aqi-accent)]">
            −{budget.savedUgHrs} µg·h
          </span>{' '}
          today
        </p>
      </div>
    </div>
  );
}
