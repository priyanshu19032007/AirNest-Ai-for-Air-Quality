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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
  { id: 'independent', label: 'Independent House' },
  { id: 'high-rise', label: 'High-Rise (6th+)' },
];

const AREA_OPTIONS: Array<{ id: AreaType; label: string }> = [
  { id: 'city', label: 'Metro / City' },
  { id: 'town', label: 'Small Town' },
  { id: 'village', label: 'Village' },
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
  { id: 'zero', label: '₹0 Free', sub: 'Habits only' },
  { id: 'low', label: 'Low (<₹3k)', sub: 'N95 + seals' },
  { id: 'medium', label: 'Medium', sub: 'Single purifier' },
  { id: 'premium', label: 'Premium', sub: 'Multi-room' },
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
  const [showFactors, setShowFactors] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const vuln = calculateVulnerabilityScore(profile);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (vuln.score / 100) * circumference;

  const steps = ['Household', 'Home & Fuel', 'Commute', 'Devices & Budget'];

  const handleNext = () => {
    if (step < steps.length - 1) setStep((s) => s + 1);
    else {
      setOnboardingComplete(true);
      setSaveNotice('Your clean-air plan has been saved on this device.');
    }
  };

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  const pillClass = (active: boolean) =>
    clsx(
      'min-h-[48px] rounded-2xl border px-4 py-2.5 text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
      active
        ? 'border-slate-900 bg-slate-900 text-white dark:border-[var(--aqi-accent)] dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]'
        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800',
    );

  return (
    <section id="family-risk" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">{t('subtitle')}</p>
          </div>
          {profile.onboardingComplete && (
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--aqi-badge-bg)] px-4 py-2 text-base font-semibold text-[var(--aqi-badge-text)]">
              <Check className="h-4 w-4" /> Plan personalized
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Interactive Family Setup Wizard */}
          <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8 lg:col-span-7`}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {steps.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={clsx(
                      'min-h-[44px] rounded-full px-4 text-base font-semibold transition',
                      step === idx
                        ? 'bg-slate-900 text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]'
                        : 'border border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
                    )}
                  >
                    {idx + 1}. {label}
                  </button>
                ))}
              </div>
              <span className="text-base font-medium text-slate-700 dark:text-slate-300">
                {step + 1} / {steps.length}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="min-h-[220px]"
              >
                {step === 0 && (
                  <div>
                    <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                      Who lives in your home?
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {MEMBER_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = profile.members.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleMember(opt.id)}
                            aria-pressed={active}
                            className={`${pillClass(active)} flex items-center gap-3 text-left`}
                          >
                            <Icon className="h-5 w-5 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <Building2 className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />{' '}
                        Locality
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {AREA_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAreaType(opt.id)}
                            className={pillClass(profile.areaType === opt.id)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <Home className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />{' '}
                        Home Type
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {HOME_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setHomeType(opt.id)}
                            className={pillClass(profile.homeType === opt.id)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <Flame className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />{' '}
                        Cooking Fuel
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {FUEL_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCookingFuel(opt.id)}
                            className={pillClass(profile.cookingFuel === opt.id)}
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
                    <h3 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                      Daily Commute Mode
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {COMMUTE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = profile.commuteMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setCommuteMode(opt.id)}
                            className={`${pillClass(active)} flex items-center gap-3 text-left`}
                          >
                            <Icon className="h-5 w-5 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <Home className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />{' '}
                        Existing Devices
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {DEVICE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleDevice(opt.id)}
                            className={pillClass(profile.devices.includes(opt.id))}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                        <Wallet className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />{' '}
                        Budget
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {BUDGET_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBudget(opt.id)}
                            className={`${pillClass(profile.budget === opt.id)} text-left`}
                          >
                            <div>{opt.label}</div>
                            <div className="text-sm font-normal opacity-80">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-5 dark:border-slate-700">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-slate-900 px-6 text-base font-semibold text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
              >
                <span>{step === steps.length - 1 ? 'Save and Update Plan' : 'Next Step'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            {saveNotice && (
              <p
                className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
                role="status"
              >
                {saveNotice}
              </p>
            )}
          </GlassCard>

          {/* Animated Sensitivity Ring Card */}
          <GlassCard
            className={`${cardSurface} flex flex-col justify-between p-6 sm:p-8 lg:col-span-5`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-base font-semibold uppercase tracking-wide text-teal-800 dark:text-[var(--aqi-accent)]">
                  {t('scoreLabel')}
                </p>
                <h3 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                  {vuln.level} Sensitivity
                </h3>
              </div>
              <ExplainWhyPopover
                title="Sensitivity Score"
                explanation="Combines sensitive household members, commute exposure, cooking smoke, and indoor filtering."
                metric={`Score: ${Math.round(vuln.score)} / 100 (${vuln.level})`}
              />
            </div>

            <div className="my-6 flex items-center gap-6">
              <div className="relative h-32 w-32 shrink-0">
                <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="rgba(148,163,184,0.28)"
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
                  <span className="text-3xl font-bold text-slate-900 dark:text-white">
                    {Math.round(vuln.score)}
                  </span>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    / 100
                  </span>
                </div>
              </div>

              <div className="flex-1 text-base text-slate-800 dark:text-slate-200">
                Recommendations across this page now prioritize{' '}
                <strong className="text-slate-900 dark:text-white">{profile.budget}</strong>-budget
                steps for your home.
              </div>
            </div>

            <div>
              <button
                type="button"
                aria-expanded={showFactors}
                onClick={() => setShowFactors((v) => !v)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <span>{showFactors ? 'Hide Risk Factors' : 'View Risk Factors'}</span>
                {showFactors ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>

              {showFactors && (
                <div className="mt-4 space-y-2">
                  {vuln.factors.map((f) => (
                    <div
                      key={f.label}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base dark:border-slate-700 dark:bg-slate-800"
                    >
                      <span className="text-slate-800 dark:text-slate-200">{f.label}</span>
                      <span className="font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                        +{f.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                <Shield className="h-5 w-5 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <span>Saved privately on your device.</span>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
