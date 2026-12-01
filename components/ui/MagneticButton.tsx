'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  refraction?: boolean;
  children: React.ReactNode;
}

export function MagneticButton({
  variant = 'primary',
  size = 'md',
  refraction = true,
  className,
  children,
  disabled,
  ...rest
}: MagneticButtonProps) {
  const reducedMotion = useReducedMotion();

  const sizeClasses = {
    sm: 'min-h-[44px] px-4 py-2 text-sm',
    md: 'min-h-[46px] px-6 py-3 text-sm sm:text-base',
    lg: 'min-h-[52px] px-7 py-3.5 text-base font-medium',
  }[size];

  const variantClasses = {
    primary:
      'liquid-glass bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] shadow-[0_12px_32px_-8px_var(--aqi-glow)] hover:brightness-110',
    glass: 'liquid-glass text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]',
    ghost:
      'rounded-full border border-white/15 bg-white/5 text-[var(--text-secondary)] hover:bg-white/10 hover:text-[var(--text-primary)]',
  }[variant];

  return (
    <motion.button
      whileTap={reducedMotion || disabled ? undefined : { scale: 0.97 }}
      whileHover={reducedMotion || disabled ? undefined : { scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 450, damping: 24 }}
      disabled={disabled}
      className={clsx(
        'relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:cursor-not-allowed disabled:opacity-50',
        refraction && variant !== 'ghost' && 'liquid-refraction-enabled',
        sizeClasses,
        variantClasses,
        className,
      )}
      {...(rest as Record<string, unknown>)}
    >
      {refraction && variant !== 'ghost' && (
        <span aria-hidden="true" className="liquid-refraction-rim" />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
}
