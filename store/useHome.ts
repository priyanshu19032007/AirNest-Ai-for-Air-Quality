'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { HOME_TEMPLATES, type HomeRoomState, type HomeTemplateId } from '@/lib/homeTwin';

interface HomeState {
  templateId: HomeTemplateId;
  rooms: HomeRoomState[];
  selectedRoomId: string;
  manualSensorPm25: number | null;

  setTemplate: (templateId: HomeTemplateId) => void;
  setSelectedRoomId: (roomId: string) => void;
  updateRoom: (roomId: string, patch: Partial<HomeRoomState>) => void;
  toggleRoomControl: (
    roomId: string,
    key:
      | 'windowOpen'
      | 'doorSealed'
      | 'purifierOn'
      | 'acRecirculating'
      | 'cookingActive'
      | 'incenseActive',
  ) => void;
  setManualSensorPm25: (val: number | null) => void;
}

export const useHomeStore = create<HomeState>()(
  persist(
    (set) => ({
      templateId: '2bhk',
      rooms: HOME_TEMPLATES['2bhk'].rooms,
      selectedRoomId: 'master-bed',
      manualSensorPm25: null,

      setTemplate: (templateId) =>
        set({
          templateId,
          rooms: HOME_TEMPLATES[templateId].rooms.map((r) => ({ ...r })),
          selectedRoomId: HOME_TEMPLATES[templateId].rooms[0]?.id ?? 'living',
        }),

      setSelectedRoomId: (selectedRoomId) => set({ selectedRoomId }),

      updateRoom: (roomId, patch) =>
        set((state) => ({
          rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
        })),

      toggleRoomControl: (roomId, key) =>
        set((state) => ({
          rooms: state.rooms.map((r) => {
            if (r.id !== roomId) return r;
            const nextVal = !r[key];
            // If opening window, doorSealed naturally becomes false
            if (key === 'windowOpen' && nextVal) {
              return { ...r, windowOpen: true, doorSealed: false };
            }
            if (key === 'doorSealed' && nextVal) {
              return { ...r, doorSealed: true, windowOpen: false };
            }
            return { ...r, [key]: nextVal };
          }),
        })),

      setManualSensorPm25: (manualSensorPm25) => set({ manualSensorPm25 }),
    }),
    {
      name: 'airnest-home-twin-v1',
      skipHydration: true,
    },
  ),
);
