'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Navbar } from '@/components/ui/Navbar';
import { FloatingAiDock } from '@/components/ui/FloatingAiDock';
import { ScrollProgressRail } from '@/components/ui/ScrollProgressRail';
import { LocationModal } from '@/components/hero/LocationModal';
import { HeroSection } from '@/components/sections/HeroSection';
import { OnboardingSection } from '@/components/sections/OnboardingSection';
import { InhaledDoseSection } from '@/components/signature/InhaledDoseSection';
import { HomeTwin } from '@/components/home/HomeTwin';
import { RoutineSection } from '@/components/sections/RoutineSection';
import { IndoorLabSection } from '@/components/sections/IndoorLabSection';
import { SwapsSection } from '@/components/sections/SwapsSection';
import { SmogReplaySection } from '@/components/signature/SmogReplaySection';
import { CalendarShieldSection } from '@/components/signature/CalendarShieldSection';
import { ImpactSimulatorSection } from '@/components/sections/ImpactSimulatorSection';
import { AssistantSection } from '@/components/sections/AssistantSection';
import { MohallaMeshSection } from '@/components/signature/MohallaMeshSection';
import { CommunitySection } from '@/components/sections/CommunitySection';
import { PitchSection } from '@/components/sections/PitchSection';
import { FooterSection } from '@/components/sections/FooterSection';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export function HomeExperience() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!containerRef.current) return;

    if (reducedMotion) {
      document.querySelectorAll('.scroll-reveal').forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Snappy pure-GPU Hero lift-out so the next section takes focus smoothly
      const heroStage = document.querySelector('.hero-parallax-stage');
      const heroContent = document.querySelector('.hero-parallax-content');
      if (heroStage && heroContent) {
        gsap.to(heroContent, {
          y: -36,
          opacity: 0.55,
          ease: 'none',
          force3D: true,
          scrollTrigger: {
            trigger: heroStage,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      // 2. Revealing-Style Section Curtain: horizon hairline sweep + masked header text wipe
      const sections = gsap.utils.toArray<HTMLElement>('.scroll-reveal');
      sections.forEach((sec) => {
        const headerText =
          sec.querySelector<HTMLElement>(':scope > div > div:first-child > div:first-child') ??
          sec.querySelector<HTMLElement>('h2');

        ScrollTrigger.create({
          trigger: sec,
          start: 'top 93%',
          once: true,
          onEnter: () => sec.classList.add('is-revealed'),
          onEnterBack: () => sec.classList.add('is-revealed'),
        });

        if (headerText) {
          gsap.fromTo(
            headerText,
            {
              clipPath: 'inset(0% 0% 100% 0%)',
              y: 18,
              opacity: 0.1,
            },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              y: 0,
              opacity: 1,
              duration: 0.36,
              ease: 'power3.out',
              force3D: true,
              clearProps: 'transform,clipPath,opacity',
              scrollTrigger: {
                trigger: sec,
                start: 'top 93%',
                once: true,
              },
            },
          );
        }
      });

      // 3. Zero-lag GPU-compositor card reveals (avoids clip-path/scale over backdrop-filter)
      const cards = gsap.utils
        .toArray<HTMLElement>('.scroll-reveal .air-reveal-card')
        .filter((el) => !el.closest('[role="dialog"]'));

      if (cards.length > 0) {
        gsap.set(cards, {
          y: 20,
          opacity: 0.08,
          force3D: true,
        });

        const revealBatch = (batch: Element[]) => {
          gsap.to(batch, {
            y: 0,
            opacity: 1,
            duration: 0.34,
            stagger: { each: 0.035, amount: 0.12 },
            ease: 'power3.out',
            force3D: true,
            overwrite: true,
            clearProps: 'transform,opacity',
          });
        };

        ScrollTrigger.batch(cards, {
          start: 'top 95%',
          once: true,
          onEnter: revealBatch,
          onEnterBack: revealBatch,
        });
      }

      ScrollTrigger.refresh();
    }, containerRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={containerRef} className="relative min-h-screen overflow-x-hidden">
      <Navbar />
      <ScrollProgressRail />
      <LocationModal />

      <main id="main-content" className="overflow-x-hidden">
        <ErrorBoundary fallbackTitle="Hero Air Readout Unavailable">
          <HeroSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Family Onboarding Unavailable">
          <OnboardingSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Inhaled Dose Meter Unavailable">
          <InhaledDoseSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Home Air Twin Unavailable">
          <HomeTwin />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Clean-Air Routine Unavailable">
          <RoutineSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Indoor Air Lab Unavailable">
          <IndoorLabSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Greener Swaps Unavailable">
          <SwapsSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Smog Replay Unavailable">
          <SmogReplaySection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Calendar Auto-Shield Unavailable">
          <CalendarShieldSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Impact Simulator Unavailable">
          <ImpactSimulatorSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="AirNest AI Unavailable">
          <AssistantSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Mohalla Mesh Unavailable">
          <MohallaMeshSection />
        </ErrorBoundary>

        <ErrorBoundary fallbackTitle="Community Mode Unavailable">
          <CommunitySection />
        </ErrorBoundary>

        <PitchSection />
      </main>

      <FooterSection />
      <FloatingAiDock />
    </div>
  );
}
