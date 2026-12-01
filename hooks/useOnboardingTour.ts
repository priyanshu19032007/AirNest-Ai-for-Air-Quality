'use client';

import { useCallback, useEffect, useState } from 'react';

export const ONBOARDING_STORAGE_KEY = 'airnest_onboarded';
export const ONBOARDING_RESTART_EVENT = 'airnest:restart-tour';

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
    selectors: ['#hero'],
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
  const clampedHeight = Math.min(raw.height + pad * 2, maxHeight, window.innerHeight - clampedTop - 8);

  return {
    top: Math.round(clampedTop),
    left: Math.round(clampedLeft),
    width: Math.max(44, Math.round(clampedWidth)),
    height: Math.max(44, Math.round(clampedHeight)),
  };
}

export function triggerOnboardingTourRestart() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ONBOARDING_RESTART_EVENT));
  }
}

export function useOnboardingTour(steps: OnboardingTourStep[] = ONBOARDING_TOUR_STEPS) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);

  const persistCompleted = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const skipTour = useCallback(() => {
    persistCompleted();
    setIsOpen(false);
  }, [persistCompleted]);

  const startTour = useCallback(() => {
    const firstValid = findNextResolvableIndex(steps, 0, 1);
    if (firstValid === null) {
      setIsOpen(false);
      return;
    }
    setStepIndex(firstValid);
    setIsOpen(true);
  }, [steps]);

  const nextStep = useCallback(() => {
    const nextValid = findNextResolvableIndex(steps, stepIndex + 1, 1);
    if (nextValid === null) {
      persistCompleted();
      setIsOpen(false);
      return;
    }
    setStepIndex(nextValid);
  }, [persistCompleted, stepIndex, steps]);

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

  // Auto-start ONLY on first visit when localStorage flag is null/undefined
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timerId: number | undefined;
    try {
      const seen = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (seen === null || seen === undefined) {
        timerId = window.setTimeout(() => {
          startTour();
        }, 450);
      }
    } catch {
      // ignore storage restrictions
    }

    const onRestart = () => startTour();
    window.addEventListener(ONBOARDING_RESTART_EVENT, onRestart);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener(ONBOARDING_RESTART_EVENT, onRestart);
    };
  }, [startTour]);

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

    if (!isMobile) {
      const rectCheck = target.getBoundingClientRect();
      const outOfView =
        rectCheck.top < 72 || rectCheck.bottom > window.innerHeight - 24;
      if (outOfView) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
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
