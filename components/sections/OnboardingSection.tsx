'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Baby,
  Building2,
  Bus,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  HeartPulse,
  Home,
  PawPrint,
  PersonStanding,
  Shield,
  TrainFront,
  Wallet,
  Wind,
} from 'lucide-react';
import { clsx } from 'clsx';
import { calculateVulnerabilityScore } from '@/lib/aqiMath';
import type {
  AreaType,
  BudgetLevel,
  CommuteMode,
  CookingFuel,
  ExistingDevice,
  HomeType,
  HouseholdMember,
} from '@/lib/schema';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

const MEMBER_OPTIONS: Array<{ id: HouseholdMember; label: string; icon: React.ElementType }> = [
  { id: 'kids', label: 'Kids (<12)', icon: Baby },
  { id: 'elderly', label: 'Elderly (65+)', icon: PersonStanding },
  { id: 'pregnant', label: 'Pregnant', icon: HeartPulse },
  { id: 'asthma', label: 'Asthma / COPD', icon: Wind },
  { id: 'pets', label: 'Pets', icon: PawPrint },
];

const HOME_OPTIONS: Array<{ id: HomeType; label: string }> = [
  { id: 'flat', label: 'Apartment / Flat' },
  { id: 'independent', label: 'Independent / Courtyard' },
  { id: 'high-rise', label: 'High-Rise (6th+)' },
];

const AREA_OPTIONS: Array<{ id: AreaType; label: string }> = [
  { id: 'city', label: 'Metro / City' },
  { id: 'town', label: 'Small Town / Qasba' },
  { id: 'village', label: 'Village / Gaon' },
];

const COMMUTE_OPTIONS: Array<{ id: CommuteMode; label: string; icon: React.ElementType }> = [
  { id: 'walk', label: 'Walk', icon: PersonStanding },
  { id: 'bike', label: 'Bicycle', icon: Wind },
  { id: 'two-wheeler', label: '2-Wheeler', icon: Wind },
  { id: 'bus', label: 'Bus', icon: Bus },
  { id: 'metro', label: 'Metro', icon: TrainFront },
  { id: 'car', label: 'Car', icon: Car },
];

const FUEL_OPTIONS: Array<{ id: CookingFuel; label: string }> = [
  { id: 'lpg', label: 'LPG Gas' },
  { id: 'induction', label: 'Induction / Electric' },
  { id: 'biomass', label: 'Wood / Biomass' },
];

const DEVICE_OPTIONS: Array<{ id: ExistingDevice; label: string }> = [
  { id: 'purifier', label: 'HEPA Purifier' },
  { id: 'ac', label: 'Air Conditioner' },
  { id: 'exhaust', label: 'Kitchen Exhaust' },
  { id: 'none', label: 'None yet' },
];

const BUDGET_OPTIONS: Array<{ id: BudgetLevel; label: string; sub: string }> = [
  { id: 'zero', label: '₹0 Free', sub: 'Habit & timing fixes' },
  { id: 'low', label: 'Low (<₹3k)', sub: 'N95 + seals + CR-Box' },
  { id: 'medium', label: 'Medium', sub: 'Entry purifier' },
  { id: 'premium', label: 'Premium', sub: 'Multi-room HEPA' },
];

export function OnboardingSection() {
  const t = useTranslations('onboarding');
  const {
    profile,
    toggleMember,
    setAreaType,
    setHomeType,
    setCommuteMode,
    setCookingFuel,
    toggleDevice,
    setBudget,
    setOnboardingComplete,
  } = useProfileStore();

  const [step, setStep] = useState(0);
  const vuln = calculateVulnerabilityScore(profile);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (vuln.score / 100) * circumference;

  const steps = ['Household', 'Home & Cooking', 'Commute', 'Devices & Budget'];

  const handleNext = () => {
    if (step < steps.length - 1) setStep((s) => s + 1);
    else setOnboardingComplete(true);
  };

  return (
    <section id="family-risk" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              {t('subtitle')}
            </p>
          </div>
          {profile.onboardingComplete && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--aqi-badge-text)]">
              <Check className="h-4 w-4" /> Plan personalized
            </span>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Swipeable Step Cards */}
          <GlassCard variant="elevated" className="p-6 lg:col-span-7">
            {/* Step Progress Dots */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {steps.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={clsx(
                      'min-h-[38px] rounded-full px-3 text-xs font-medium transition',
                      step === idx
                        ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                        : 'bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {idx + 1}. {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                Step {step + 1} / {steps.length}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.22 }}
                className="min-h-[210px]"
              >
                {step === 0 && (
                  <div>
                    <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">
                      Who lives in your home? (Select all that apply)
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {MEMBER_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = profile.members.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleMember(opt.id)}
                            aria-pressed={active}
                            className={clsx(
                              'flex min-h-[54px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium transition',
                              active
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)] hover:bg-white/10',
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                        <Building2 className="h-4 w-4 text-[var(--aqi-accent)]" /> Locality Setting
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        {AREA_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAreaType(opt.id)}
                            className={clsx(
                              'min-h-[44px] rounded-2xl border px-3 py-2 text-xs font-medium transition',
                              profile.areaType === opt.id
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                        <Home className="h-4 w-4 text-[var(--aqi-accent)]" /> Home Type
                      </h3>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {HOME_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setHomeType(opt.id)}
                            className={clsx(
                              'min-h-[44px] rounded-2xl border px-3 py-2 text-xs font-medium transition',
                              profile.homeType === opt.id
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                        <Flame className="h-4 w-4 text-[var(--aqi-accent)]" /> Primary Cooking Fuel
                      </h3>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {FUEL_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCookingFuel(opt.id)}
                            className={clsx(
                              'min-h-[44px] rounded-2xl border px-3 py-2 text-xs font-medium transition',
                              profile.cookingFuel === opt.id
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <h3 className="mb-3 text-base font-semibold text-[var(--text-primary)]">
                      Daily Commute Mode
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {COMMUTE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = profile.commuteMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCommuteMode(opt.id)}
                            className={clsx(
                              'flex min-h-[54px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition',
                              active
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            <Icon className="h-4 w-4 text-[var(--aqi-accent)]" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
                        <Home className="h-4 w-4 text-[var(--aqi-accent)]" /> Existing Clean-Air
                        Devices
                      </h3>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {DEVICE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleDevice(opt.id)}
                            className={clsx(
                              'min-h-[46px] rounded-2xl border px-3 py-2 text-xs font-medium transition',
                              profile.devices.includes(opt.id)
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
                        <Wallet className="h-4 w-4 text-[var(--aqi-accent)]" /> Comfort Budget
                      </h3>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {BUDGET_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBudget(opt.id)}
                            className={clsx(
                              'min-h-[54px] rounded-2xl border px-3 py-2 text-left transition',
                              profile.budget === opt.id
                                ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-[var(--text-primary)]'
                                : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                            )}
                          >
                            <div className="text-xs font-semibold">{opt.label}</div>
                            <div className="text-[10px] text-[var(--text-muted)]">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-medium text-[var(--text-secondary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--aqi-badge-bg)] px-5 text-sm font-semibold text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)] hover:brightness-110"
              >
                <span>{step === steps.length - 1 ? 'Save & Update Plan' : 'Next Step'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </GlassCard>

          {/* Animated Vulnerability Glass Ring */}
          <GlassCard refraction tilt className="flex flex-col justify-between p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
                  {t('scoreLabel')}
                </p>
                <h3 className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
                  {vuln.level} Sensitivity
                </h3>
              </div>
              <ExplainWhyPopover
                title="Vulnerability Score"
                explanation="Combines sensitive household members (children, asthma, elderly, pregnancy), open-air traffic commute, cooking fuel, and indoor filtration gaps."
                metric={`Score: ${vuln.score}/100 (${vuln.level})`}
              />
            </div>

            <div className="my-5 flex items-center gap-6">
              <div className="relative h-32 w-32 shrink-0">
                <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="var(--aqi-accent)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    animate={{ strokeDashoffset: offset }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-[var(--text-primary)]">{vuln.score}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">/ 100</span>
                </div>
              </div>

              <div className="flex-1 space-y-2">
                {vuln.factors.slice(0, 4).map((f) => (
                  <div
                    key={f.label}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs"
                  >
                    <span className="truncate text-[var(--text-secondary)]">{f.label}</span>
                    <span className="shrink-0 font-semibold text-[var(--aqi-accent)]">
                      +{f.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-xs text-[var(--text-secondary)]">
              <Shield className="h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
              <span>
                Routine windows, Indoor Lab tips, and AirNest AI now prioritize{' '}
                <strong className="text-[var(--text-primary)]">{profile.budget}</strong>-budget
                protection for your home.
              </span>
            </div>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
