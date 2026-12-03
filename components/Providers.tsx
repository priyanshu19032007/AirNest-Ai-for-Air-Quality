'use client';

import React, { useEffect } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { MotionConfig } from 'framer-motion';
import { getAqiTier } from '@/lib/aqiMath';
import { MESSAGES_BY_LOCALE } from '@/lib/i18n';
import { useAirStore } from '@/store/useAir';
import { useBudgetStore } from '@/store/useBudget';
import { useDailyStore } from '@/store/useDaily';
import { useFamilyStore } from '@/store/useFamily';
import { useHomeStore } from '@/store/useHome';
import { useLogsStore } from '@/store/useLogs';
import { useProfileStore } from '@/store/useProfile';
import { useLenis } from '@/hooks/useLenis';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { DynamicSkyBackdrop } from '@/components/hero/DynamicSkyBackdrop';

export function Providers({ children }: { children: React.ReactNode }) {
  const locale = useProfileStore((s) => s.locale);
  const theme = useProfileStore((s) => s.theme);
  const textSize = useProfileStore((s) => s.textSize);
  const snapshot = useAirStore((s) => s.snapshot);
  const timeMachineOffset = useAirStore((s) => s.timeMachineHourOffset);
  const hydrateOfflineCache = useAirStore((s) => s.hydrateOfflineCache);
  const detectLiveLocation = useAirStore((s) => s.detectLiveLocation);
  const fetchAirByCoords = useAirStore((s) => s.fetchAirByCoords);
  const setOffline = useAirStore((s) => s.setOffline);
  const reducedMotion = useReducedMotion();

  useLenis();

  // Active AQI drives whole-UI theme tier
  const previewAqi =
    timeMachineOffset > 0 && snapshot.hourly[timeMachineOffset]
      ? snapshot.hourly[timeMachineOffset].usAqi
      : snapshot.current.usAqi;
  const aqiTier = getAqiTier(previewAqi);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-aqi-tier', aqiTier);
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-text-size', textSize);
    root.setAttribute('data-reduced-motion', String(reducedMotion));
    root.setAttribute('lang', locale === 'hinglish' ? 'en-IN' : `${locale}-IN`);
  }, [aqiTier, theme, textSize, reducedMotion, locale]);

  // Initial live location + air data hydration & online/offline listeners
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      useAirStore.persist.rehydrate(),
      useBudgetStore.persist.rehydrate(),
      useDailyStore.persist.rehydrate(),
      useFamilyStore.persist.rehydrate(),
      useHomeStore.persist.rehydrate(),
      useLogsStore.persist.rehydrate(),
      useProfileStore.persist.rehydrate(),
    ])
      .then(async () => {
        if (cancelled) return;
        await hydrateOfflineCache();
        if (cancelled) return;

        if (process.env.NEXT_PUBLIC_DEMO === 'true') {
          useAirStore.getState().enableDemoMode();
          setOffline(false);
        } else if (typeof navigator !== 'undefined') {
          setOffline(!navigator.onLine);
          const state = useAirStore.getState();
          if (navigator.onLine) {
            if (state.hasUserSelectedCity && !state.snapshot.isDemo) {
              fetchAirByCoords(
                state.snapshot.location.lat,
                state.snapshot.location.lon,
                state.snapshot.location.name,
                state.snapshot.location.country,
                false,
              );
            } else {
              // Always detect live current city + real specs on load
              detectLiveLocation(false);
            }
          }
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to restore saved AirNest settings.', error);
      });

    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        const st = useAirStore.getState();
        const ageMs = Date.now() - new Date(st.snapshot.fetchedAt).getTime();
        if (!st.isDemoMode && ageMs > 120_000) {
          void st.refreshCurrentCity();
        }
      }
    };

    const intervalId = setInterval(() => {
      if (navigator.onLine && !useAirStore.getState().isDemoMode) {
        void useAirStore.getState().refreshCurrentCity();
      }
    }, 300_000);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const intlLocale = locale === 'hinglish' ? 'en-IN' : `${locale}-IN`;

  return (
    <NextIntlClientProvider
      locale={intlLocale}
      messages={MESSAGES_BY_LOCALE[locale]}
      timeZone="Asia/Kolkata"
    >
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
        <DynamicSkyBackdrop />
        {children}
      </MotionConfig>
    </NextIntlClientProvider>
  );
}
