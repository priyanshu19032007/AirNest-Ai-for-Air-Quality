'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  buildBaselineLogs,
  fetchHistoricalDailyPm25,
  loadDailyLogsFromIdb,
  saveDailyLogsToIdb,
  type DailyExposureLog,
} from '@/lib/smogReplay';
import { buildSeedMohallaReports, type MohallaRawReport } from '@/lib/mohallaMesh';

interface LogsState {
  dailyLogs: DailyExposureLog[];
  replayWindowDays: 7 | 30;
  initializedFromIdb: boolean;
  mohallaReports: MohallaRawReport[];
  lastMohallaSubmitAt: number;

  setReplayWindowDays: (days: 7 | 30) => void;
  hydrateLogs: (outdoorPm25: number, lat: number, lon: number) => Promise<void>;
  recordTodayActionWin: (doseSavedUg: number, note: string) => Promise<void>;
  initMohallaSeed: (lat: number, lon: number) => void;
  submitMohallaReport: (report: Omit<MohallaRawReport, 'id' | 'createdAt'>) => {
    ok: boolean;
    reason?: string;
  };
}

export const useLogsStore = create<LogsState>()(
  persist(
    (set, get) => ({
      dailyLogs: [],
      replayWindowDays: 7,
      initializedFromIdb: false,
      mohallaReports: [],
      lastMohallaSubmitAt: 0,

      setReplayWindowDays: (replayWindowDays) => set({ replayWindowDays }),

      hydrateLogs: async (outdoorPm25, lat, lon) => {
        if (get().initializedFromIdb && get().dailyLogs.length >= 7) return;
        const stored = await loadDailyLogsFromIdb();
        if (stored.length >= 7) {
          set({ dailyLogs: stored, initializedFromIdb: true });
          return;
        }
        const historicalPm = await fetchHistoricalDailyPm25(lat, lon, 30);
        const seeded = buildBaselineLogs(outdoorPm25, 30, historicalPm);
        await saveDailyLogsToIdb(seeded);
        set({ dailyLogs: seeded, initializedFromIdb: true });
      },

      recordTodayActionWin: async (doseSavedUg, note) => {
        const today = new Date().toISOString().slice(0, 10);
        const current = get().dailyLogs;
        const updated = current.map((item) => {
          if (item.date !== today) return item;
          return {
            ...item,
            actualDoseUg: Math.max(
              item.planDoseUg,
              Math.round(item.actualDoseUg - doseSavedUg * 0.25),
            ),
            winNote: note,
          };
        });
        set({ dailyLogs: updated });
        await saveDailyLogsToIdb(updated);
      },

      initMohallaSeed: (lat, lon) => {
        const current = get().mohallaReports;
        // Check if current location already has seeded/community reports within ~15km (~0.15 deg)
        const hasNearby = current.some(
          (r) => Math.abs(r.gridLat - lat) < 0.15 && Math.abs(r.gridLon - lon) < 0.15,
        );
        if (hasNearby) return;
        const freshSeeds = buildSeedMohallaReports(lat, lon);
        // Keep user-submitted reports (`rep-*`) and up to 40 recent seed cells
        const userReports = current.filter((r) => !r.id.startsWith('seed-'));
        const existingSeeds = current.filter((r) => r.id.startsWith('seed-')).slice(0, 24);
        set({ mohallaReports: [...userReports, ...freshSeeds, ...existingSeeds] });
      },

      submitMohallaReport: (report) => {
        const now = Date.now();
        const cooldownMs = 60_000; // 1-minute local rate limit to protect grid integrity
        if (now - get().lastMohallaSubmitAt < cooldownMs) {
          return {
            ok: false,
            reason: 'Please wait a minute before submitting another grid report.',
          };
        }
        const newReport: MohallaRawReport = {
          ...report,
          id: `rep-${now}`,
          createdAt: new Date(now).toISOString(),
        };
        set((state) => ({
          mohallaReports: [newReport, ...state.mohallaReports],
          lastMohallaSubmitAt: now,
        }));
        return { ok: true };
      },
    }),
    {
      name: 'airnest-logs-v1',
      partialize: (state) => ({
        replayWindowDays: state.replayWindowDays,
        mohallaReports: state.mohallaReports,
        lastMohallaSubmitAt: state.lastMohallaSubmitAt,
      }),
      skipHydration: true,
    },
  ),
);
