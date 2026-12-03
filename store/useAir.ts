'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';
import { loadOfflineAirSnapshot, saveOfflineAirSnapshot } from '@/lib/offlineCache';
import type { AirSnapshot } from '@/lib/schema';

interface AirState {
  snapshot: AirSnapshot;
  liveSnapshotBackup: AirSnapshot | null;
  loading: boolean;
  detectingLocation: boolean;
  error: string | null;
  isOffline: boolean;
  isDemoMode: boolean;
  hasUserSelectedCity: boolean;
  timeMachineHourOffset: number;
  locationModalOpen: boolean;

  setLocationModalOpen: (open: boolean) => void;
  setTimeMachineHourOffset: (offset: number) => void;
  setOffline: (offline: boolean) => void;
  enableDemoMode: () => void;
  disableDemoMode: () => Promise<void>;
  fetchAirByCoords: (
    lat: number,
    lon: number,
    cityName?: string,
    country?: string,
    markManual?: boolean,
    forceFresh?: boolean,
  ) => Promise<void>;
  refreshCurrentCity: () => Promise<void>;
  detectLiveLocation: (forcePrompt?: boolean) => Promise<boolean>;
  hydrateOfflineCache: () => Promise<void>;
}

function getInitialDemoReferenceTime() {
  const indiaTime = new Date(Date.now() + 19_800_000);
  indiaTime.setUTCHours(14, 0, 0, 0);
  return new Date(indiaTime.getTime() - 19_800_000);
}

const INITIAL_DEMO = getDemoDelhiWinterSnapshot(getInitialDemoReferenceTime());

async function detectCityByIp(): Promise<{
  lat: number;
  lon: number;
  city: string;
  country: string;
} | null> {
  try {
    const res = await fetch('https://ipwho.is/');
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        country?: string;
      };
      if (
        json.success !== false &&
        typeof json.latitude === 'number' &&
        typeof json.longitude === 'number'
      ) {
        return {
          lat: json.latitude,
          lon: json.longitude,
          city: json.city || 'Your City',
          country: json.country || '',
        };
      }
    }
  } catch {
    // fallback below
  }

  try {
    const res = await fetch('https://ipapi.co/json/');
    if (res.ok) {
      const json = (await res.json()) as {
        latitude?: number;
        longitude?: number;
        city?: string;
        country_name?: string;
      };
      if (typeof json.latitude === 'number' && typeof json.longitude === 'number') {
        return {
          lat: json.latitude,
          lon: json.longitude,
          city: json.city || 'Your City',
          country: json.country_name || '',
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export const useAirStore = create<AirState>()(
  persist(
    (set, get) => ({
      snapshot: INITIAL_DEMO,
      liveSnapshotBackup: null,
      loading: false,
      detectingLocation: false,
      error: null,
      isOffline: false,
      isDemoMode: false,
      hasUserSelectedCity: false,
      timeMachineHourOffset: 0,
      locationModalOpen: false,

      setLocationModalOpen: (locationModalOpen) => set({ locationModalOpen }),
      setTimeMachineHourOffset: (timeMachineHourOffset) =>
        set({ timeMachineHourOffset: Math.max(0, Math.min(47, timeMachineHourOffset)) }),
      setOffline: (isOffline) => set({ isOffline }),

      enableDemoMode: () => {
        const current = get().snapshot;
        set({
          liveSnapshotBackup: current.isDemo ? get().liveSnapshotBackup : current,
          snapshot: getDemoDelhiWinterSnapshot(),
          isDemoMode: true,
          error: null,
          timeMachineHourOffset: 0,
        });
      },

      disableDemoMode: async () => {
        const backup = get().liveSnapshotBackup;
        set({ isDemoMode: false, timeMachineHourOffset: 0 });
        if (backup && !backup.isDemo) {
          set({ snapshot: backup });
          await get().fetchAirByCoords(
            backup.location.lat,
            backup.location.lon,
            backup.location.name,
            backup.location.country,
            false,
          );
        } else {
          await get().detectLiveLocation(false);
        }
      },

      fetchAirByCoords: async (
        lat,
        lon,
        cityName,
        country = '',
        markManual = true,
        forceFresh = false,
      ) => {
        set({
          loading: true,
          error: null,
          isDemoMode: false,
          ...(markManual ? { hasUserSelectedCity: true } : {}),
        });
        try {
          const params = new URLSearchParams({
            lat: String(lat),
            lon: String(lon),
          });
          if (cityName) params.set('city', cityName);
          if (country) params.set('country', country);
          if (forceFresh) params.set('fresh', '1');

          const res = await fetch(`/api/air?${params.toString()}`, {
            cache: 'no-store',
          });
          if (!res.ok) throw new Error(`Air API failed (${res.status})`);
          const data = (await res.json()) as AirSnapshot;
          await saveOfflineAirSnapshot(data);
          set({
            snapshot: data,
            liveSnapshotBackup: data,
            loading: false,
            isOffline: false,
            error: null,
          });
        } catch (err) {
          const cached = await loadOfflineAirSnapshot();
          if (cached) {
            set({
              snapshot: cached,
              loading: false,
              isOffline: true,
              error: 'Showing last cached air snapshot (network unavailable).',
            });
          } else {
            set({
              snapshot: getDemoDelhiWinterSnapshot(),
              loading: false,
              isOffline: true,
              error:
                err instanceof Error
                  ? 'Live station unreachable — switched to offline reference data.'
                  : 'Offline mode active.',
            });
          }
        }
      },

      refreshCurrentCity: async () => {
        const cur = get().snapshot;
        if (get().isDemoMode) return;
        await get().fetchAirByCoords(
          cur.location.lat,
          cur.location.lon,
          cur.location.name,
          cur.location.country,
          false,
          true,
        );
      },

      detectLiveLocation: async (forcePrompt = true) => {
        if (typeof window === 'undefined' || !navigator.onLine) return false;
        set({ detectingLocation: true, ...(forcePrompt ? { isDemoMode: false } : {}) });

        const shouldAbortAuto = () =>
          !forcePrompt && (get().isDemoMode || get().hasUserSelectedCity);

        // 1. Try browser Geolocation API if available
        if ('geolocation' in navigator) {
          const gpsPos = await new Promise<{ lat: number; lon: number } | null>((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
              () => resolve(null),
              {
                enableHighAccuracy: false,
                timeout: forcePrompt ? 7500 : 4000,
                maximumAge: 300_000,
              },
            );
          });

          if (shouldAbortAuto()) {
            set({ detectingLocation: false });
            return false;
          }

          if (gpsPos) {
            await get().fetchAirByCoords(gpsPos.lat, gpsPos.lon, undefined, '', forcePrompt, true);
            set({ detectingLocation: false });
            return true;
          }
        }

        // 2. IP-based city detection fallback when GPS prompt is dismissed or unavailable
        const ipLoc = await detectCityByIp();
        if (shouldAbortAuto()) {
          set({ detectingLocation: false });
          return false;
        }
        if (ipLoc) {
          await get().fetchAirByCoords(
            ipLoc.lat,
            ipLoc.lon,
            ipLoc.city,
            ipLoc.country,
            forcePrompt,
            true,
          );
          set({ detectingLocation: false });
          return true;
        }

        // 3. Final fallback to New Delhi live Open-Meteo station
        if (!shouldAbortAuto()) {
          await get().fetchAirByCoords(28.6139, 77.209, 'New Delhi', 'India', false, false);
        }
        set({ detectingLocation: false });
        return false;
      },

      hydrateOfflineCache: async () => {
        const cached = await loadOfflineAirSnapshot();
        if (cached && !get().isDemoMode) {
          set({ snapshot: cached });
        }
      },
    }),
    {
      name: 'airnest-air-v1',
      partialize: (state) => ({
        snapshot: state.snapshot,
        hasUserSelectedCity: state.hasUserSelectedCity,
      }),
      skipHydration: true,
    },
  ),
);
