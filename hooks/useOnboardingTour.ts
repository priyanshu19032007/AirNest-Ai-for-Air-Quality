'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAirStore } from '@/store/useAir';

export const ONBOARDING_STORAGE_KEY = 'airnest_onboarded';
export const DAILY_ACTION_TUTORIAL_STORAGE_KEY = 'airnest_daily_action_seen';
export const ONBOARDING_RESTART_EVENT = 'airnest:restart-tour';
export const ONBOARDING_SCROLL_EVENT = 'airnest:scroll-to-tour-target';

interface OnboardingScrollDetail {
  target: HTMLElement;
  handled: boolean;
}

type TourWindow = Window & {
  __airnestPendingTourRestart?: boolean;
  __airnestTourStartedThisPage?: boolean;
};

export interface OnboardingTourStep {
  id: string;
  title: string;
  description: string;
  selectors: string[];
}

export interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const ONBOARDING_TOUR_STEPS: OnboardingTourStep[] = [
  {
    id: 'hero',
    title: 'Daily Action',
    description: 'See your daily clean-air action plan here.',
    selectors: ['#daily-toolkit-heading', '#daily-toolkit'],
  },
  {
    id: 'home-twin',
    title: 'Home Air Twin',
    description: 'Simulate room fixes & see real-time air changes.',
    selectors: ['#home-twin'],
  },
  {
    id: 'dose-meter',
    title: 'Family Dose Meter',
    description: 'Track personalized exposure for every family member.',
    selectors: ['#dose-meter'],
  },
  {
    id: 'smog-time-machine',
    title: 'Smog Time Machine',
    description: 'Find the safest hours for outdoor activities.',
    selectors: ['#routine', '#smog-replay'],
  },
  {
    id: 'ai-fab',
    title: 'AirNest AI',
    description: 'Ask health & mask questions in English/Hinglish.',
    selectors: ['button[aria-label="Open AirNest AI Chat"]', '[data-tour="ai-fab"]'],
  },
  {
    id: 'civic-letter',
    title: 'Civic Action Letter',
    description: 'Generate ready-to-send letters to local authorities.',
    selectors: ['[data-tour="civic-letter"]', '#mohalla-mesh'],
  },
];

function findElementForStep(step: OnboardingTourStep): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  for (const selector of step.selectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) return el;
  }
  return null;
}

function findNextResolvableIndex(
  steps: OnboardingTourStep[],
  startIndex: number,
  direction: 1 | -1,
): number | null {
  let idx = startIndex;
  while (idx >= 0 && idx < steps.length) {
    if (findElementForStep(steps[idx])) {
      return idx;
    }
    idx += direction;
  }
  return null;
}

function measureHighlightRect(el: HTMLElement): HighlightRect {
  const raw = el.getBoundingClientRect();
  const pad = 6;
  const maxHeight = Math.round(window.innerHeight * 0.68);
  const clampedTop = Math.max(8, Math.min(raw.top - pad, window.innerHeight - 64));
  const clampedLeft = Math.max(8, Math.min(raw.left - pad, window.innerWidth - 64));
  const clampedWidth = Math.min(raw.width + pad * 2, window.innerWidth - clampedLeft - 8);
  const clampedHeight = Math.min(
    raw.height + pad * 2,
    maxHeight,
    window.innerHeight - clampedTop - 8,
  );

  return {
    top: Math.round(clampedTop),
    left: Math.round(clampedLeft),
    width: Math.max(44, Math.round(clampedWidth)),
    height: Math.max(44, Math.round(clampedHeight)),
  };
}

function scrollToTourTarget(target: HTMLElement) {
  const event = new CustomEvent<OnboardingScrollDetail>(ONBOARDING_SCROLL_EVENT, {
    detail: { target, handled: false },
  });
  window.dispatchEvent(event);

  if (!event.detail.handled) {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = target.getBoundingClientRect().top + window.scrollY - 76;
    window.scrollTo({
      top,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }
}

export function triggerOnboardingTourRestart() {
  if (typeof window !== 'undefined') {
    (window as TourWindow).__airnestPendingTourRestart = true;
    window.dispatchEvent(new CustomEvent(ONBOARDING_RESTART_EVENT));
  }
}

export function useOnboardingTour(steps: OnboardingTourStep[] = ONBOARDING_TOUR_STEPS) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [startRequested, setStartRequested] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const autoStartAttempted = useRef(
    typeof window !== 'undefined' && Boolean((window as TourWindow).__airnestTourStartedThisPage),
  );
  const airLoading = useAirStore((state) => state.loading);
  const detectingLocation = useAirStore((state) => state.detectingLocation);

  const persistCompleted = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const persistDailyActionSeen = useCallback(() => {
    try {
      window.localStorage.setItem(DAILY_ACTION_TUTORIAL_STORAGE_KEY, 'true');
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const skipTour = useCallback(() => {
    persistCompleted();
    persistDailyActionSeen();
    setIsOpen(false);
  }, [persistCompleted, persistDailyActionSeen]);

  const startTour = useCallback(() => {
    if (steps.length === 0) {
      autoStartAttempted.current = true;
      setIsOpen(false);
      return;
    }
    if (!steps[0] || !findElementForStep(steps[0])) {
      setStartRequested(true);
      return;
    }
    autoStartAttempted.current = true;
    if (typeof window !== 'undefined') {
      (window as TourWindow).__airnestTourStartedThisPage = true;
    }
    setStartRequested(false);
    setStepIndex(0);
    setIsOpen(true);
  }, [steps]);

  const nextStep = useCallback(() => {
    persistDailyActionSeen();
    const nextValid = findNextResolvableIndex(steps, stepIndex + 1, 1);
    if (nextValid === null) {
      persistCompleted();
      setIsOpen(false);
      return;
    }
    setStepIndex(nextValid);
  }, [persistCompleted, persistDailyActionSeen, stepIndex, steps]);

  const prevStep = useCallback(() => {
    const prevValid = findNextResolvableIndex(steps, stepIndex - 1, -1);
    if (prevValid !== null) {
      setStepIndex(prevValid);
    }
  }, [stepIndex, steps]);

  // Viewport breakpoint detection (<md disables desktop spotlight)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => setIsMobile(window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  // Auto-start the Daily Action guide after its target is ready on every page load.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onRestart = () => {
      (window as TourWindow).__airnestPendingTourRestart = false;
      startTour();
    };
    window.addEventListener(ONBOARDING_RESTART_EVENT, onRestart);
    if ((window as TourWindow).__airnestPendingTourRestart) {
      (window as TourWindow).__airnestPendingTourRestart = false;
      startTour();
    }

    let intervalId: number | undefined;
    const shouldWaitForTarget = startRequested || (!isOpen && !autoStartAttempted.current);
    const timerId = shouldWaitForTarget
      ? window.setTimeout(
          () => {
            intervalId = window.setInterval(() => {
              if (
                useAirStore.getState().loading ||
                useAirStore.getState().detectingLocation ||
                !steps[0] ||
                !findElementForStep(steps[0])
              ) {
                return;
              }
              if (intervalId !== undefined) window.clearInterval(intervalId);
              setStartRequested(false);
              startTour();
            }, 150);
          },
          startRequested ? 0 : 450,
        )
      : undefined;

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
      window.removeEventListener(ONBOARDING_RESTART_EVENT, onRestart);
    };
  }, [airLoading, detectingLocation, isOpen, startRequested, startTour, steps]);

  // Measure target element smoothly & skip gracefully if unmounted mid-tour
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const current = steps[stepIndex];
    if (!current) {
      setIsOpen(false);
      return;
    }

    const target = findElementForStep(current);
    if (!target) {
      const fallbackIdx = findNextResolvableIndex(steps, stepIndex + 1, 1);
      if (fallbackIdx === null) {
        persistCompleted();
        setIsOpen(false);
      } else {
        setStepIndex(fallbackIdx);
      }
      return;
    }

    const rectCheck = target.getBoundingClientRect();
    const outOfView = rectCheck.top < 72 || rectCheck.bottom > window.innerHeight - 24;
    if (outOfView) {
      scrollToTourTarget(target);
    }

    let rafId = 0;
    const updatePosition = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = findElementForStep(current);
        if (!el) return;
        setHighlightRect(measureHighlightRect(el));
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isMobile, isOpen, persistCompleted, stepIndex, steps]);

  // Keyboard navigation: Left/Right arrows + Escape
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        skipTour();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, nextStep, prevStep, skipTour]);

  return {
    isOpen,
    isMobile,
    stepIndex,
    totalSteps: steps.length,
    currentStep: steps[stepIndex] ?? null,
    highlightRect,
    canGoBack: findNextResolvableIndex(steps, stepIndex - 1, -1) !== null,
    isLastStep: findNextResolvableIndex(steps, stepIndex + 1, 1) === null,
    startTour,
    nextStep,
    prevStep,
    skipTour,
  };
}
