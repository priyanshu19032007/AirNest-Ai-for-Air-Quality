'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useOnboardingTour, type HighlightRect } from '@/hooks/useOnboardingTour';

function computeTooltipCoords(rect: HighlightRect | null): { top: number; left: number } {
  if (typeof window === 'undefined' || !rect) {
    return { top: 96, left: 24 };
  }

  const tooltipWidth = 320; // max-w-xs
  const estimatedHeight = 168;
  const gap = 14;

  const preferBelow = rect.top + rect.height + gap + estimatedHeight <= window.innerHeight - 16;
  const top = preferBelow
    ? rect.top + rect.height + gap
    : Math.max(16, rect.top - estimatedHeight - gap);

  const centeredLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
  const left = Math.max(16, Math.min(centeredLeft, window.innerWidth - tooltipWidth - 16));

  return { top: Math.round(top), left: Math.round(left) };
}

export function OnboardingTourOverlay() {
  const {
    isOpen,
    isMobile,
    stepIndex,
    totalSteps,
    currentStep,
    highlightRect,
    canGoBack,
    isLastStep,
    nextStep,
    prevStep,
    skipTour,
  } = useOnboardingTour();

  if (!isOpen || !currentStep) return null;

  // Mobile (<md): clean bottom-sheet modal instead of cursor-following spotlight
  if (isMobile) {
    return (
      <div
        className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/60 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="AirNest dashboard guide"
      >
        <motion.div
          key={currentStep.id}
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              {currentStep.title}
            </span>
            <span className="text-xs font-semibold text-slate-600">
              {stepIndex + 1}/{totalSteps}
            </span>
          </div>

          <p className="text-sm font-medium text-slate-800">{currentStep.description}</p>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={skipTour}
              className="min-h-[36px] rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-800"
            >
              Skip Tour
            </button>

            <div className="flex items-center gap-2">
              {canGoBack && (
                <button
                  type="button"
                  onClick={prevStep}
                  className="min-h-[36px] rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={nextStep}
                className="min-h-[36px] rounded-md bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                {isLastStep ? 'Done' : 'Next'}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Desktop (>=md): smooth cursor-following highlight + floating tooltip
  const tooltipPos = computeTooltipCoords(highlightRect);

  return (
    <div
      className="fixed inset-0 z-[9995]"
      role="dialog"
      aria-modal="true"
      aria-label="AirNest dashboard guide"
    >
      {/* Non-advancing click blocker */}
      <div className="fixed inset-0 z-[9996]" aria-hidden="true" />

      {/* Animated highlight cutout with bg-black/60 screen dim around active target */}
      {highlightRect ? (
        <div
          aria-hidden="true"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.6)',
          }}
          className="pointer-events-none fixed z-[9997] rounded-lg ring-4 ring-emerald-400 transition-all duration-300"
        />
      ) : (
        <div className="fixed inset-0 z-[9997] bg-black/60" aria-hidden="true" />
      )}

      {/* Brief Floating Tooltip */}
      <motion.div
        key={currentStep.id}
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        style={{
          top: tooltipPos.top,
          left: tooltipPos.left,
        }}
        className="fixed z-[9999] max-w-xs rounded-lg border border-slate-200 bg-white p-4 shadow-xl transition-all duration-300"
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            {currentStep.title}
          </span>
          <span className="text-xs font-semibold text-slate-600">
            {stepIndex + 1}/{totalSteps}
          </span>
        </div>

        <p className="text-sm font-medium text-slate-800">{currentStep.description}</p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={skipTour}
            className="min-h-[36px] rounded-md px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-800"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {canGoBack && (
              <button
                type="button"
                onClick={prevStep}
                className="min-h-[36px] rounded-md border border-slate-200 px-3 py-1 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={nextStep}
              className="min-h-[36px] rounded-md bg-emerald-600 px-3.5 py-1 text-sm font-medium text-white hover:bg-emerald-700"
            >
              {isLastStep ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
