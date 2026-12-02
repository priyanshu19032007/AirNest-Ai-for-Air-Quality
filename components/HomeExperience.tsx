'use client';

import React, { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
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
import { FooterSection } from '@/components/sections/FooterSection';

function ModuleSkeleton({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      className="mx-auto my-8 max-w-7xl rounded-[1.5rem] border border-slate-200/80 bg-slate-50/90 p-6 text-slate-800 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-100 sm:p-8"
    >
      <div className="glass-skeleton h-6 w-48 rounded-lg" />
      <p className="mt-3 text-base text-slate-700 dark:text-slate-300">Loading {label}...</p>
    </div>
  );
}

const DailyToolkitSection = dynamic(
  () => import('@/components/daily/DailyToolkitSection').then((m) => m.DailyToolkitSection),
  { ssr: false, loading: () => <ModuleSkeleton label="Daily Air Action Toolkit" /> },
);

const InhaledDoseSection = dynamic(
  () => import('@/components/signature/InhaledDoseSection').then((m) => m.InhaledDoseSection),
  { loading: () => <ModuleSkeleton label="Family Inhaled Dose Meter" /> },
);

const HomeTwin = dynamic(
  () => import('@/components/home/HomeTwin').then((m) => m.HomeTwin),
  { loading: () => <ModuleSkeleton label="Home Air Twin" /> },
);

const RoutineSection = dynamic(
  () => import('@/components/sections/RoutineSection').then((m) => m.RoutineSection),
  { loading: () => <ModuleSkeleton label="Clean-Air Routine & Smog Time Machine" /> },
);

const IndoorLabSection = dynamic(
  () => import('@/components/sections/IndoorLabSection').then((m) => m.IndoorLabSection),
  { loading: () => <ModuleSkeleton label="Indoor Air Lab" /> },
);

const SwapsSection = dynamic(
  () => import('@/components/sections/SwapsSection').then((m) => m.SwapsSection),
  { loading: () => <ModuleSkeleton label="Greener Swaps" /> },
);

const SmogReplaySection = dynamic(
  () => import('@/components/signature/SmogReplaySection').then((m) => m.SmogReplaySection),
  { loading: () => <ModuleSkeleton label="Smog Replay" /> },
);

const CalendarShieldSection = dynamic(
  () => import('@/components/signature/CalendarShieldSection').then((m) => m.CalendarShieldSection),
  { loading: () => <ModuleSkeleton label="Calendar Shield" /> },
);

const ImpactSimulatorSection = dynamic(
  () => import('@/components/sections/ImpactSimulatorSection').then((m) => m.ImpactSimulatorSection),
  { loading: () => <ModuleSkeleton label="Impact Simulator" /> },
);

const MohallaMeshSection = dynamic(
  () => import('@/components/signature/MohallaMeshSection').then((m) => m.MohallaMeshSection),
  { loading: () => <ModuleSkeleton label="Street-Level Air Map" /> },
);

const CommunitySection = dynamic(
  () => import('@/components/sections/CommunitySection').then((m) => m.CommunitySection),
  { loading: () => <ModuleSkeleton label="Community Mode" /> },
);

const PitchSection = dynamic(
  () => import('@/components/sections/PitchSection').then((m) => m.PitchSection),
);

const OnboardingTourOverlay = dynamic(
  () => import('@/components/ui/OnboardingTourOverlay').then((m) => m.OnboardingTourOverlay),
  { ssr: false },
);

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
      const heroStage = document.querySelector('.hero-parallax-stage');
      const heroContent = document.querySelector('.hero-parallax-content');
      if (heroStage && heroContent) {
        gsap.to(heroContent, {
          y: -28,
          opacity: 0.65,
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

      document.querySelectorAll('.scroll-reveal').forEach((sec) => {
        ScrollTrigger.create({
          trigger: sec,
          start: 'top 93%',
          once: true,
          onEnter: () => sec.classList.add('is-revealed'),
          onEnterBack: () => sec.classList.add('is-revealed'),
        });
      });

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

        {/* Below-the-Fold Lazy-Loaded Responsive Sections (Each handles its own max-w-7xl padding cleanly) */}
        <div className="grid grid-cols-1 gap-4 pb-24 sm:gap-6 md:pb-12">
            <ErrorBoundary fallbackTitle="Daily Air Action Toolkit Unavailable">
              <DailyToolkitSection />
            </ErrorBoundary>

            <ErrorBoundary fallbackTitle="Family Onboarding Unavailable">
              <OnboardingSection />
            </ErrorBoundary>

            <ErrorBoundary fallbackTitle="Home Air Twin Unavailable">
              <HomeTwin />
            </ErrorBoundary>

            <ErrorBoundary fallbackTitle="Clean-Air Routine Unavailable">
              <RoutineSection />
            </ErrorBoundary>

            <ErrorBoundary fallbackTitle="Inhaled Dose Meter Unavailable">
              <InhaledDoseSection />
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

            <ErrorBoundary fallbackTitle="Mohalla Mesh Unavailable">
              <MohallaMeshSection />
            </ErrorBoundary>

            <ErrorBoundary fallbackTitle="Community Mode Unavailable">
              <CommunitySection />
            </ErrorBoundary>

            <PitchSection />
        </div>
      </main>

      <FooterSection />
      <FloatingAiDock />
      <OnboardingTourOverlay />
    </div>
  );
}
