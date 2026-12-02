'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CostOptionId, LetterAskId } from '@/lib/constants';
import {
  getLocalDateKey,
  normalizeStreakForDate,
  updateStreakOnTaskToggle,
  type DailyChecklistTask,
} from '@/lib/daily/checklist';
import {
  createHelplineEntry,
  INITIAL_HELPLINES,
  type HelplineEntry,
} from '@/lib/daily/helplines';
import type { VoiceBriefLang } from '@/lib/daily/voiceBrief';
import { useProfileStore } from '@/store/useProfile';

interface DailyStoreState {
  checklistDateKey: string;
  completedTaskIds: string[];
  completedTaskUgHrs: Record<string, number>;
  savedUgHrsToday: number;
  dailyPoints: number;
  streak: number;
  lastCompletedDateKey: string | null;

  alertNotifyTime: string;
  alertNotifyEnabled: boolean;
  lastNotifiedDateKey: string | null;

  voiceLang: VoiceBriefLang;

  letterAskId: LetterAskId;
  letterRecipient: 'school' | 'society';
  letterLang: 'en' | 'hi';

  costPrices: Partial<Record<CostOptionId, number | null>>;
  costBudgetInr: number | null;

  helplines: HelplineEntry[];

  syncToday: () => void;
  syncChecklistDay: () => void;
  toggleChecklistTask: (
    taskOrId: DailyChecklistTask | string,
    pointsArg?: number,
    ugHrsArg?: number,
  ) => void;
  setAlertNotify: (enabled: boolean, time?: string) => void;
  setAlertNotifyEnabled: (enabled: boolean) => void;
  setAlertNotifyTime: (time: string) => void;
  markNotifiedToday: () => void;
  setVoiceLang: (lang: VoiceBriefLang) => void;
  setLetterConfig: (
    patch: Partial<{
      letterAskId: LetterAskId;
      letterRecipient: 'school' | 'society';
      letterLang: 'en' | 'hi';
    }>,
  ) => void;
  setCostPrice: (id: CostOptionId, price: number | null) => void;
  setCostBudgetInr: (budget: number | null) => void;
  addHelpline: (name: string, contact: string) => boolean;
  removeHelpline: (id: string) => void;
}

export const useDailyStore = create<DailyStoreState>()(
  persist(
    (set, get) => ({
      checklistDateKey: getLocalDateKey(),
      completedTaskIds: [],
      completedTaskUgHrs: {},
      savedUgHrsToday: 0,
      dailyPoints: 0,
      streak: 0,
      lastCompletedDateKey: null,

      alertNotifyTime: '07:30',
      alertNotifyEnabled: false,
      lastNotifiedDateKey: null,

      voiceLang: 'en',

      letterAskId: 'avoid_outdoor_assembly',
      letterRecipient: 'school',
      letterLang: 'en',

      costPrices: {},
      costBudgetInr: null,

      helplines: INITIAL_HELPLINES,

      syncToday: () => {
        const today = getLocalDateKey();
        const state = get();
        const normalizedStreak = normalizeStreakForDate(
          state.lastCompletedDateKey,
          state.streak,
          today,
        );
        if (state.checklistDateKey !== today) {
          set({
            checklistDateKey: today,
            completedTaskIds: [],
            completedTaskUgHrs: {},
            savedUgHrsToday: 0,
            streak: normalizedStreak,
          });
        } else {
          const totalUg = Object.values(state.completedTaskUgHrs).reduce((a, b) => a + b, 0);
          if (normalizedStreak !== state.streak || totalUg !== state.savedUgHrsToday) {
            set({ streak: normalizedStreak, savedUgHrsToday: totalUg });
          }
        }
      },

      syncChecklistDay: () => {
        get().syncToday();
      },

      toggleChecklistTask: (taskOrId, pointsArg = 10, ugHrsArg = 20) => {
        const taskId = typeof taskOrId === 'string' ? taskOrId : taskOrId.id;
        const points = typeof taskOrId === 'string' ? pointsArg : taskOrId.points;
        const ugHrsSavedEstimate =
          typeof taskOrId === 'string' ? ugHrsArg : taskOrId.ugHrsSavedEstimate;

        const today = getLocalDateKey();
        const state = get();
        const isNewDay = state.checklistDateKey !== today;
        const currentIds = isNewDay ? [] : state.completedTaskIds;
        const currentUgMap = isNewDay ? {} : state.completedTaskUgHrs;
        const baseStreak = normalizeStreakForDate(
          state.lastCompletedDateKey,
          state.streak,
          today,
        );

        const exists = currentIds.includes(taskId);
        const nextIds = exists
          ? currentIds.filter((id) => id !== taskId)
          : [...currentIds, taskId];

        const nextUgMap = { ...currentUgMap };
        if (exists) {
          delete nextUgMap[taskId];
        } else {
          nextUgMap[taskId] = ugHrsSavedEstimate;
        }
        const nextSavedUgHrsToday = Object.values(nextUgMap).reduce((sum, val) => sum + val, 0);

        const nextStreakState = updateStreakOnTaskToggle({
          lastActiveDateKey: state.lastCompletedDateKey,
          currentStreak: baseStreak,
          todayKey: today,
          completedCountToday: nextIds.length,
        });

        const pointsDelta = exists ? -points : points;
        if (pointsDelta > 0) {
          useProfileStore.getState().addCleanAirPoints(pointsDelta);
        }

        set({
          checklistDateKey: today,
          completedTaskIds: nextIds,
          completedTaskUgHrs: nextUgMap,
          savedUgHrsToday: nextSavedUgHrsToday,
          dailyPoints: Math.max(0, state.dailyPoints + pointsDelta),
          streak: nextStreakState.streak,
          lastCompletedDateKey: nextStreakState.lastActiveDateKey,
        });
      },

      setAlertNotify: (enabled, time) =>
        set((s) => ({
          alertNotifyEnabled: enabled,
          alertNotifyTime: time ?? s.alertNotifyTime,
        })),

      setAlertNotifyEnabled: (alertNotifyEnabled) => set({ alertNotifyEnabled }),

      setAlertNotifyTime: (alertNotifyTime) => set({ alertNotifyTime }),

      markNotifiedToday: () => set({ lastNotifiedDateKey: getLocalDateKey() }),

      setVoiceLang: (voiceLang) => set({ voiceLang }),

      setLetterConfig: (patch) => set((s) => ({ ...s, ...patch })),

      setCostPrice: (id, price) =>
        set((s) => ({
          costPrices: {
            ...s.costPrices,
            [id]: price !== null && Number.isFinite(price) && price > 0 ? price : null,
          },
        })),

      setCostBudgetInr: (budget) =>
        set({
          costBudgetInr:
            budget !== null && Number.isFinite(budget) && budget > 0 ? budget : null,
        }),

      addHelpline: (name, contact) => {
        const entry = createHelplineEntry(name, contact);
        if (!entry) return false;
        set((s) => ({ helplines: [entry, ...s.helplines] }));
        return true;
      },

      removeHelpline: (id) =>
        set((s) => ({ helplines: s.helplines.filter((item) => item.id !== id) })),
    }),
    {
      name: 'airnest-daily-v1',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        state?.syncToday();
      },
    },
  ),
);
