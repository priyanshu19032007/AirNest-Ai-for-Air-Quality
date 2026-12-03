'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ONBOARDING_SCROLL_EVENT } from './useOnboardingTour';
import { useReducedMotion } from './useReducedMotion';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * Smooth scrolling via Lenis synchronized with GSAP ScrollTrigger.
 * Avoids root CSS variable writes during scroll so scrolling stays locked at 60/120fps.
 */
export function useLenis() {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) return;

    const lenis = new Lenis({
      lerp: 0.16,
      smoothWheel: true,
      wheelMultiplier: 1.05,
      touchMultiplier: 1.4,
      prevent: (node) => Boolean(node.closest('[data-lenis-prevent]')),
    });

    lenis.on('scroll', ScrollTrigger.update);

    const handleTourScroll = (event: Event) => {
      const detail = (event as CustomEvent<{ target: HTMLElement; handled: boolean }>).detail;
      if (!detail?.target?.isConnected) return;
      detail.handled = true;
      lenis.scrollTo(detail.target, { offset: -76, duration: 0.48 });
    };

    const handleAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute('href');
      if (!hash || hash.length < 2) return;
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -76, duration: 0.48 });
    };

    document.addEventListener('click', handleAnchorClick);
    window.addEventListener(ONBOARDING_SCROLL_EVENT, handleTourScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      document.removeEventListener('click', handleAnchorClick);
      window.removeEventListener(ONBOARDING_SCROLL_EVENT, handleTourScroll);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [reducedMotion]);
}
