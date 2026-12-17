'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DoseActivity,
  DoseAgeGroup,
  FamilyDoseMember,
  MaskFitQuality,
  MaskType,
} from '@/lib/doseCalc';

interface FamilyState {
  members: FamilyDoseMember[];
  updateMember: (id: string, patch: Partial<FamilyDoseMember>) => void;
  addMember: (member: Omit<FamilyDoseMember, 'id'>) => void;
  removeMember: (id: string) => void;
  setAllMasks: (maskType: MaskType, maskFit?: MaskFitQuality) => void;
  resetDefaults: () => void;
}

// Migration: rename any previously saved "Aarav" to "Child"
function migrateFamilyMembers(members: FamilyDoseMember[]): FamilyDoseMember[] {
  return members.map((m) => ({
    ...m,
    name: m.name === 'Aarav (Child)' ? 'Child' : m.name,
    id: m.id === 'member-aarav' ? 'member-child' : m.id,
  }));
}

const DEFAULT_FAMILY_MEMBERS: FamilyDoseMember[] = [
  {
    id: 'member-child',
    name: 'Child',
    ageGroup: 'child',
    weightKg: 26,
    indoorHours: 21,
    outdoorHours: 2.5,
    outdoorActivity: 'playing',
    indoorActivity: 'sitting',
    maskType: 'none',
    maskFit: 'standard',
    roomId: 'kids-room',
  },
  {
    id: 'member-papa',
    name: 'Papa (Adult)',
    ageGroup: 'adult',
    weightKg: 70,
    indoorHours: 21.5,
    outdoorHours: 2.5,
    outdoorActivity: 'walking',
    indoorActivity: 'sitting',
    maskType: 'n95',
    maskFit: 'standard',
    roomId: 'living',
  },
  {
    id: 'member-dadi',
    name: 'Dadi (Elderly)',
    ageGroup: 'elderly',
    weightKg: 58,
    indoorHours: 23,
    outdoorHours: 1,
    outdoorActivity: 'walking',
    indoorActivity: 'sitting',
    maskType: 'surgical',
    maskFit: 'standard',
    roomId: 'master-bed',
  },
];

export const useFamilyStore = create<FamilyState>()(
  persist(
    (set) => ({
      members: migrateFamilyMembers(DEFAULT_FAMILY_MEMBERS),

      updateMember: (id, patch) =>
        set((state) => ({
          members: state.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        })),

      addMember: (member) =>
        set((state) => ({
          members: [
            ...state.members,
            {
              ...member,
              id: `member-${Date.now()}`,
            },
          ],
        })),

      removeMember: (id) =>
        set((state) => ({
          members:
            state.members.length > 1 ? state.members.filter((m) => m.id !== id) : state.members,
        })),

      setAllMasks: (maskType, maskFit) =>
        set((state) => ({
          members: state.members.map((m) => ({
            ...m,
            maskType,
            ...(maskFit ? { maskFit } : {}),
          })),
        })),

      resetDefaults: () => set({ members: migrateFamilyMembers(DEFAULT_FAMILY_MEMBERS) }),
    }),
    {
      name: 'airnest-family-v1',
      skipHydration: true,
    },
  ),
);

export type { DoseActivity, DoseAgeGroup, FamilyDoseMember, MaskFitQuality, MaskType };