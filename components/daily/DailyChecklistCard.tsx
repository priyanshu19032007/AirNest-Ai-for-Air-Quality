'use client';

import React, { useEffect, useMemo } from 'react';
import { CheckSquare, Flame, Square } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { getLocalDateKey, selectDailyChecklistTasks } from '@/lib/daily/checklist';
import { useAirStore } from '@/store/useAir';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';

export function DailyChecklistCard() {
  const snapshot = useAirStore((s) => s.snapshot);
  const profile = useProfileStore((s) => s.profile);
  const locale = useProfileStore((s) => s.locale);
  const cleanAirPoints = useProfileStore((s) => s.cleanAirPoints);

  const checklistDateKey = useDailyStore((s) => s.checklistDateKey);
  const completedTaskIds = useDailyStore((s) => s.completedTaskIds);
  const streak = useDailyStore((s) => s.streak);
  const savedUgHrsToday = useDailyStore((s) => s.savedUgHrsToday);
  const syncChecklistDay = useDailyStore((s) => s.syncChecklistDay);
  const toggleChecklistTask = useDailyStore((s) => s.toggleChecklistTask);

  useEffect(() => {
    syncChecklistDay();
  }, [syncChecklistDay]);

  const todayKey = getLocalDateKey();
  const activeCompletedIds = useMemo(
    () => (checklistDateKey === todayKey ? completedTaskIds : []),
    [checklistDateKey, todayKey, completedTaskIds],
  );

  const tasks = useMemo(
    () => selectDailyChecklistTasks(snapshot, profile, locale, todayKey),
    [snapshot, profile, locale, todayKey],
  );

  const completedCount = tasks.filter((t) => activeCompletedIds.includes(t.id)).length;

  return (
    <GlassCard className="flex h-full flex-col justify-between p-4 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              D2 · Daily Checklist &amp; Streak
            </p>
            <h3 className="mt-1 font-serif text-xl text-[var(--text-primary)]">
              {locale === 'hi'
                ? 'आज के 3–5 सुरक्षित कदम'
                : locale === 'hinglish'
                  ? 'Aaj Ke Clean-Air Tasks'
                  : 'Today’s Clean-Air Steps'}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              data-testid="d2-streak-badge"
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-200"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Streak: {streak}d
            </span>
            <span
              data-testid="d2-points-badge"
              className="inline-flex items-center rounded-full border border-[var(--glass-border)] bg-white/10 px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
            >
              {cleanAirPoints} pts
            </span>
          </div>
        </div>

        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          {completedCount}/{tasks.length} done · Breath Budget bonus: ~{savedUgHrsToday} µg·h
          (estimate)
        </p>

        <div className="mt-3 space-y-2">
          {tasks.map((task) => {
            const done = activeCompletedIds.includes(task.id);
            return (
              <button
                key={task.id}
                type="button"
                role="checkbox"
                aria-checked={done}
                data-testid={`d2-task-${task.id}`}
                onClick={() =>
                  toggleChecklistTask(task.id, task.points, task.ugHrsSavedEstimate)
                }
                className="flex min-h-[44px] w-full items-start gap-3 rounded-2xl border border-[var(--glass-border)] bg-black/5 px-3 py-2.5 text-left transition hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:bg-white/5 dark:hover:bg-white/10"
              >
                {done ? (
                  <CheckSquare
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium ${
                      done ? 'line-through opacity-65' : ''
                    } text-[var(--text-primary)]`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{task.detail}</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--aqi-accent)]">
                  +{task.points}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        Resets automatically each calendar day; missing a full day resets streak to 0.
      </p>
    </GlassCard>
  );
}
