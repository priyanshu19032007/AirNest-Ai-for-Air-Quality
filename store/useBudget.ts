'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { IndoorInterventionId, SimulatorInput } from '@/lib/impactCalc';

interface BudgetState {
  completedRoutineIds: string[];
  activeIndoorIds: IndoorInterventionId[];
  committedSwapIds: string[];
  simulatorInput: SimulatorInput;

  toggleRoutineDone: (id: string) => void;
  toggleIndoorIntervention: (id: IndoorInterventionId) => void;
  toggleCommittedSwap: (id: string) => void;
  updateSimulatorInput: (patch: Partial<SimulatorInput>) => void;
}

export const useBudgetStore = create<BudgetState>()(
  persist(
    (set) => ({
      completedRoutineIds: ['ventilation', 'cooking'],
      activeIndoorIds: ['seal-doors', 'wet-mop', 'window-timing'],
      committedSwapIds: ['swap-metro', 'swap-no-burn'],
      simulatorInput: {
        purifierHoursPerDay: 10,
        n95CommuteMinutes: 45,
        windowTimingControlled: true,
        inductionSwap: false,
        cleanCommuteDaysPerWeek: 4,
        wetMoppingDaily: true,
        zeroIncenseBiomass: true,
        householdsCount: 1,
      },

      toggleRoutineDone: (id) =>
        set((state) => {
          const exists = state.completedRoutineIds.includes(id);
          return {
            completedRoutineIds: exists
              ? state.completedRoutineIds.filter((item) => item !== id)
              : [...state.completedRoutineIds, id],
          };
        }),

      toggleIndoorIntervention: (id) =>
        set((state) => {
          const exists = state.activeIndoorIds.includes(id);
          return {
            activeIndoorIds: exists
              ? state.activeIndoorIds.filter((item) => item !== id)
              : [...state.activeIndoorIds, id],
          };
        }),

      toggleCommittedSwap: (id) =>
        set((state) => {
          const exists = state.committedSwapIds.includes(id);
          return {
            committedSwapIds: exists
              ? state.committedSwapIds.filter((item) => item !== id)
              : [...state.committedSwapIds, id],
          };
        }),

      updateSimulatorInput: (patch) =>
        set((state) => ({
          simulatorInput: { ...state.simulatorInput, ...patch },
        })),
    }),
    {
      name: 'airnest-budget-v1',
      skipHydration: true,
    },
  ),
);
