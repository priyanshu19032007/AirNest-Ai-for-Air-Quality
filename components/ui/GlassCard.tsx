'use client';

import React from 'react';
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
