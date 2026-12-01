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
        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-white/20 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
      >
        <HelpCircle className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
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
                className="liquid-glass-elevated z-[9999] rounded-2xl p-4 text-left shadow-2xl"
              >
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
                    {title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close explanation"
                    className="rounded-full p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{explanation}</p>
                {metric && (
                  <p className="mt-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)]">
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
