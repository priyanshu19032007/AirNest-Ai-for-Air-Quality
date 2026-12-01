'use client';

import { useEffect, useState } from 'react';
import { useProfileStore } from '@/store/useProfile';

export function useReducedMotion(): boolean {
  const override = useProfileStore((s) => s.reducedMotionOverride);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const listener = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  return override !== null ? override : prefersReduced;
}
