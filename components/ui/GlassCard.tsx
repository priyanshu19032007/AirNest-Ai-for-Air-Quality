'use client';

import React, { useEffect, useRef } from 'react';
import { motion, type MotionStyle } from 'framer-motion';
import { clsx } from 'clsx';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'hero';
  interactive?: boolean;
  refraction?: boolean;
  tilt?: boolean;
  children: React.ReactNode;
}

export function GlassCard({
  variant = 'default',
  interactive = false,
  refraction = false,
  tilt = false,
  className,
  children,
  onClick,
  style,
  ...rest
}: GlassCardProps) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    if (card.getAttribute('data-card-fly-in') === 'visible') return;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      card.setAttribute('data-card-fly-in', 'visible');
      return;
    }

    card.setAttribute('data-card-fly-in', 'pending');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.12) return;
        card.setAttribute('data-card-fly-in', 'visible');
        observer.disconnect();
      },
      { threshold: 0.12 },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const baseClass = clsx(
    'air-reveal-card rounded-[1.5rem] overflow-hidden',
    variant === 'elevated' ? 'liquid-glass-elevated' : 'liquid-glass',
    refraction && 'liquid-refraction-enabled',
    interactive && 'cursor-pointer select-none',
    tilt && 'hover:-translate-y-0.5',
    className,
  );

  return (
    <motion.div
      ref={cardRef}
      style={style as MotionStyle | undefined}
      whileTap={interactive && !reducedMotion ? { scale: 0.97 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      onClick={onClick}
      className={baseClass}
      {...(rest as Record<string, unknown>)}
    >
      {refraction && <span aria-hidden="true" className="liquid-refraction-rim" />}
      <div className="relative z-10 h-full w-full">{children}</div>
    </motion.div>
  );
}
