'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface ExplainWhyPopoverProps {
  title: string;
  explanation: string;
  metric?: string;
}

interface PopoverCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  placement: 'top' | 'bottom';
}

export function ExplainWhyPopover({ title, explanation, metric }: ExplainWhyPopoverProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 24);
    const left = Math.round(
      Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)),
    );
    const openAbove = rect.top > 210;
    const next: PopoverCoords = openAbove
      ? {
          left,
          width,
          bottom: Math.round(window.innerHeight - rect.top + 10),
          placement: 'top',
        }
      : {
          left,
          width,
          top: Math.round(rect.bottom + 10),
          placement: 'bottom',
        };

    setCoords((prev) => {
      if (
        prev &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.top === next.top &&
        prev.bottom === next.bottom &&
        prev.placement === next.placement
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onReposition = () => updatePosition();

    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open, updatePosition]);

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={`Why: ${title}`}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50/95 px-3.5 py-2 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-200/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:bg-slate-700"
      >
        <HelpCircle className="h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
        <span>Why?</span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                initial={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 6 : -6,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 4 : -4,
                  scale: 0.96,
                }}
                transition={{ duration: 0.18 }}
                role="dialog"
                aria-label={title}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  width: coords.width,
                  ...(coords.top !== undefined ? { top: coords.top } : {}),
                  ...(coords.bottom !== undefined ? { bottom: coords.bottom } : {}),
                }}
                className="z-[9999] rounded-2xl border border-slate-200 bg-slate-50 p-6 text-left text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold uppercase tracking-wider text-slate-700 dark:text-[var(--aqi-accent)]">
                    {title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close explanation"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-200/80 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-base leading-relaxed text-slate-800 dark:text-slate-100">
                  {explanation}
                </p>
                {metric && (
                  <p className="mt-3 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-base font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                    {metric}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
