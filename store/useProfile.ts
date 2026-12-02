'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AreaType,
  BudgetLevel,
  CommuteMode,
  CookingFuel,
  ExistingDevice,
  HomeType,
  HouseholdMember,
  Locale,
  UserProfile,
} from '@/lib/schema';
import type { IndianLanguageCode } from '@/lib/indianLanguages';

export interface CustomHelpline {
  id: string;
  name: string;
  phone: string;
  category: string;
  isCustom?: boolean;
}

interface ProfileState {
  profile: UserProfile;
  locale: Locale;
  citySummaryLanguage: IndianLanguageCode;
  theme: 'dark' | 'light';
  textSize: 'normal' | 'large' | 'xl';
  reducedMotionOverride: boolean | null;
  airHeroMode: boolean;
  communityGroupCode: string;
  communityAlias: string;
  cleanAirPoints: number;
  streakDays: number;
  completedHeroMissions: string[];
  customHelplines: CustomHelpline[];

  toggleMember: (member: HouseholdMember) => void;
  setAreaType: (areaType: AreaType) => void;
  setHomeType: (homeType: HomeType) => void;
  setCommuteMode: (mode: CommuteMode) => void;
  setCookingFuel: (fuel: CookingFuel) => void;
  toggleDevice: (device: ExistingDevice) => void;
  setBudget: (budget: BudgetLevel) => void;
  setOnboardingComplete: (complete: boolean) => void;

  setLocale: (locale: Locale) => void;
  setCitySummaryLanguage: (language: IndianLanguageCode) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setTextSize: (size: 'normal' | 'large' | 'xl') => void;
  setReducedMotionOverride: (val: boolean | null) => void;
  toggleAirHeroMode: () => void;
  setCommunityGroupCode: (code: string) => void;
  setCommunityAlias: (alias: string) => void;
  addCleanAirPoints: (pts: number) => void;
  toggleHeroMission: (missionId: string) => void;
  addCustomHelpline: (item: Omit<CustomHelpline, 'id'>) => void;
  removeCustomHelpline: (id: string) => void;
}

const DEFAULT_PROFILE: UserProfile = {
  members: ['kids'],
  areaType: 'city',
  homeType: 'flat',
  commuteMode: 'metro',
  cookingFuel: 'lpg',
  devices: ['exhaust'],
  budget: 'low',
  onboardingComplete: false,
};

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: DEFAULT_PROFILE,
      locale: 'en',
      citySummaryLanguage: 'en',
      theme: 'dark',
      textSize: 'normal',
      reducedMotionOverride: null,
      airHeroMode: false,
      communityGroupCode: 'GREEN-NEST-108',
      communityAlias: 'Mehta Family',
      cleanAirPoints: 140,
      streakDays: 4,
      completedHeroMissions: ['mission-mask'],
      customHelplines: [],

      toggleMember: (member) =>
        set((state) => {
          const exists = state.profile.members.includes(member);
          const next = exists
            ? state.profile.members.filter((m) => m !== member)
            : [...state.profile.members, member];
          return { profile: { ...state.profile, members: next } };
        }),

      setAreaType: (areaType) => set((state) => ({ profile: { ...state.profile, areaType } })),

      setHomeType: (homeType) => set((state) => ({ profile: { ...state.profile, homeType } })),

      setCommuteMode: (commuteMode) =>
        set((state) => ({ profile: { ...state.profile, commuteMode } })),

      setCookingFuel: (cookingFuel) =>
        set((state) => ({ profile: { ...state.profile, cookingFuel } })),

      toggleDevice: (device) =>
        set((state) => {
          if (device === 'none') {
            return { profile: { ...state.profile, devices: ['none'] } };
          }
          const filtered = state.profile.devices.filter((d) => d !== 'none');
          const exists = filtered.includes(device);
          const next: ExistingDevice[] = exists
            ? filtered.filter((d) => d !== device)
            : [...filtered, device];
          return {
            profile: {
              ...state.profile,
              devices: next.length > 0 ? next : ['none'],
            },
          };
        }),

      setBudget: (budget) => set((state) => ({ profile: { ...state.profile, budget } })),

      setOnboardingComplete: (onboardingComplete) =>
        set((state) => ({ profile: { ...state.profile, onboardingComplete } })),

      setLocale: (locale) => set({ locale }),
      setCitySummaryLanguage: (citySummaryLanguage) => set({ citySummaryLanguage }),
      toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
      setTheme: (theme) => set({ theme }),
      setTextSize: (textSize) => set({ textSize }),
      setReducedMotionOverride: (reducedMotionOverride) => set({ reducedMotionOverride }),
      toggleAirHeroMode: () => set((state) => ({ airHeroMode: !state.airHeroMode })),
      setCommunityGroupCode: (communityGroupCode) => set({ communityGroupCode }),
      setCommunityAlias: (communityAlias) => set({ communityAlias }),
      addCleanAirPoints: (pts) =>
        set((state) => ({ cleanAirPoints: Math.max(0, state.cleanAirPoints + pts) })),
      toggleHeroMission: (missionId) =>
        set((state) => {
          const done = state.completedHeroMissions.includes(missionId);
          return {
            completedHeroMissions: done
              ? state.completedHeroMissions.filter((id) => id !== missionId)
              : [...state.completedHeroMissions, missionId],
            cleanAirPoints: done
              ? Math.max(0, state.cleanAirPoints - 25)
              : state.cleanAirPoints + 25,
          };
        }),
      addCustomHelpline: (item) =>
        set((state) => ({
          customHelplines: [
            ...state.customHelplines,
            { ...item, id: `helpline-${Date.now()}`, isCustom: true },
          ],
        })),
      removeCustomHelpline: (id) =>
        set((state) => ({
          customHelplines: state.customHelplines.filter((item) => item.id !== id),
        })),
    }),
    {
      name: 'airnest-profile-v1',
    },
  ),
);
