'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Activity,
  Bot,
  CalendarClock,
  FlaskConical,
  Globe,
  HelpCircle,
  Loader2,
  MapPin,
  Moon,
  Settings2,
  Sun,
  Users,
  Wind,
} from 'lucide-react';
import { clsx } from 'clsx';
import { triggerOnboardingTourRestart } from '@/hooks/useOnboardingTour';
import { LOCALE_LABELS, NAVIGATION_LABELS, SUPPORTED_LOCALES } from '@/lib/i18n';
import type { Locale } from '@/lib/schema';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';

export function Navbar() {
  const t = useTranslations('nav');
  const snapshot = useAirStore((s) => s.snapshot);
  const detectingLocation = useAirStore((s) => s.detectingLocation);
  const loading = useAirStore((s) => s.loading);
  const setLocationModalOpen = useAirStore((s) => s.setLocationModalOpen);

  const locale = useProfileStore((s) => s.locale);
  const navText = NAVIGATION_LABELS[locale];
  const setLocale = useProfileStore((s) => s.setLocale);
  const theme = useProfileStore((s) => s.theme);
  const toggleTheme = useProfileStore((s) => s.toggleTheme);
  const textSize = useProfileStore((s) => s.textSize);
  const setTextSize = useProfileStore((s) => s.setTextSize);
  const reducedMotionOverride = useProfileStore((s) => s.reducedMotionOverride);
  const setReducedMotionOverride = useProfileStore((s) => s.setReducedMotionOverride);

  const [scrolled, setScrolled] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const next = window.scrollY > 40;
        setScrolled((prev) => (prev === next ? prev : next));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const navLinks = [
    { href: '#hero', label: navText.air, icon: Wind },
    { href: '#daily-toolkit', label: navText.daily, icon: CalendarClock },
    { href: '#dose-meter', label: navText.dose, icon: Activity },
    { href: '#home-twin', label: navText.twin, icon: Users },
    { href: '#smog-replay', label: navText.replay, icon: FlaskConical },
    { href: '#assistant-section', label: navText.assistant, icon: Bot },
  ];

  const isLocating = detectingLocation || loading;

  return (
    <>
      {/* Desktop Top Floating Liquid Glass Navbar */}
      <header className="pointer-events-none fixed left-0 right-0 top-[max(0.5rem,env(safe-area-inset-top))] z-40 px-2 sm:top-3 sm:px-6">
        <div
          className={clsx(
            'pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-1 rounded-full px-2 py-1.5 transition-colors duration-200 sm:gap-2 sm:px-5 sm:py-2 2xl:max-w-[1400px] 3xl:max-w-[1560px]',
            scrolled ? 'liquid-glass-elevated' : 'liquid-glass',
            'liquid-refraction-enabled',
          )}
        >
          <span aria-hidden="true" className="liquid-refraction-rim" />

          <div className="relative z-10 flex min-w-0 shrink-0 items-center gap-1 min-[375px]:gap-2">
            <Link
              href="/"
              className="flex min-h-[44px] items-center gap-1.5 rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:px-2"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)] shadow-inner sm:h-8 sm:w-8">
                <Wind className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <span className="hidden font-serif text-base tracking-tight text-[var(--text-primary)] min-[360px]:inline min-[375px]:text-lg sm:text-xl">
                {t('brand')}
              </span>
            </Link>

            <span className="hidden items-center gap-1 rounded-full bg-[var(--aqi-badge-bg)] px-2 py-1 text-xs font-semibold text-[var(--aqi-badge-text)] xl:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[var(--aqi-accent)]" />
              AQI {Math.round(snapshot.current.usAqi)}
            </span>
          </div>

          <nav
            aria-label="Primary Navigation"
            className="relative z-10 hidden min-w-0 items-center gap-0.5 lg:flex"
          >
            {navLinks.map((item) =>
              item.href === '#assistant-section' ? (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('airnest:open-ai'))}
                  className="min-h-[40px] whitespace-nowrap rounded-full px-2 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-white/10 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] xl:px-2.5"
                >
                  {item.label}
                </button>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="min-h-[40px] whitespace-nowrap rounded-full px-2 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-white/10 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] xl:px-2.5"
                >
                  {item.label}
                </a>
              ),
            )}
            <Link
              href="/brief"
              className="min-h-[40px] whitespace-nowrap rounded-full px-2 py-2 text-xs font-medium text-[var(--aqi-accent)] transition hover:bg-white/10 xl:px-2.5"
            >
              {navText.brief}
            </Link>
          </nav>

          <div className="relative z-10 flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            {/* Always-Visible Current City + Real Specs Pill */}
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              aria-label="Current city and live air specs"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[var(--aqi-badge-bg)] px-2 py-1.5 text-xs font-semibold text-[var(--aqi-badge-text)] ring-1 ring-white/15 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:gap-1.5 sm:px-3"
              title={`${snapshot.location.name} • US AQI ${Math.round(snapshot.current.usAqi)} • PM2.5 ~${Math.round(snapshot.current.pm25)} µg/m³ • ~${Math.round(snapshot.current.temperature)}°C`}
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--aqi-accent)]" />
              ) : (
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--aqi-accent)]" />
              )}
              <span className="max-w-[50px] truncate min-[375px]:max-w-[78px] sm:max-w-[120px] xl:max-w-[140px]">
                {isLocating ? 'Locating...' : snapshot.location.name}
              </span>
            </button>

            <label className="hidden sm:block">
              <span className="sr-only">Site language</span>
              <select
                aria-label="Site language"
                title="Some language labels are AI drafts; detailed page copy may still be English."
                value={locale}
                onChange={(event) => setLocale(event.target.value as Locale)}
                className="min-h-[40px] max-w-[132px] rounded-full border border-white/10 bg-slate-900/80 px-3 text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc} value={loc}>
                    {LOCALE_LABELS[loc].native}
                    {loc === 'hinglish' ? '' : ` · ${loc.toUpperCase()}`}
                  </option>
                ))}
              </select>
            </label>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/10 text-[var(--text-primary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Quick Onboarding Tour Trigger */}
            <button
              type="button"
              onClick={triggerOnboardingTourRestart}
              aria-label="Restart dashboard guide"
              title="Dashboard Tour (?)"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/10 text-[var(--text-primary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Accessibility Popover Toggle */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setA11yOpen((v) => !v)}
                aria-expanded={a11yOpen}
                aria-label="Accessibility preferences"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/10 text-[var(--text-primary)] transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
              >
                <Settings2 className="h-4 w-4" />
              </button>

              {a11yOpen && (
                <div className="liquid-glass-elevated absolute right-0 top-12 z-50 w-64 rounded-2xl p-4 shadow-2xl">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
                      <Globe className="h-3.5 w-3.5" /> Preferences
                    </span>
                    <button
                      type="button"
                      onClick={() => setA11yOpen(false)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Done
                    </button>
                  </div>

                  <div className="mb-3 sm:hidden">
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Language
                      <select
                        aria-label="Site language"
                        title="Some language labels are AI drafts; detailed page copy may still be English."
                        value={locale}
                        onChange={(event) => setLocale(event.target.value as Locale)}
                        className="mt-1 min-h-10 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 text-sm text-[var(--text-primary)]"
                      >
                        {SUPPORTED_LOCALES.map((loc) => (
                          <option key={loc} value={loc}>
                            {LOCALE_LABELS[loc].native}
                            {loc === 'hinglish' ? '' : ` · ${loc.toUpperCase()}`}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="mt-1 text-[10px] leading-relaxed text-[var(--text-muted)]">
                      Some translations are drafts; review safety guidance carefully.
                    </p>
                  </div>

                  <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                    Text Size
                  </p>
                  <div className="mb-3 grid grid-cols-3 gap-1.5">
                    {(['normal', 'large', 'xl'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setTextSize(sz)}
                        className={clsx(
                          'min-h-[36px] rounded-xl text-xs font-medium capitalize transition',
                          textSize === sz
                            ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                            : 'bg-white/10 text-[var(--text-secondary)]',
                        )}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setReducedMotionOverride(reducedMotionOverride === true ? false : true)
                    }
                    className="flex min-h-[40px] w-full items-center justify-between rounded-xl bg-white/10 px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-white/15"
                  >
                    <span>Reduced Motion</span>
                    <span className="font-semibold text-[var(--aqi-accent)]">
                      {reducedMotionOverride === true ? 'ON' : 'AUTO'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Friendly Morphing Bottom Glass Pill */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-2 right-[4.25rem] z-40 md:hidden"
      >
        <div
          className={clsx(
            'pointer-events-auto mx-auto flex max-w-md items-center justify-between rounded-full px-1.5 py-1 transition-colors duration-200 sm:px-2 sm:py-1.5',
            scrolled ? 'liquid-glass-elevated' : 'liquid-glass',
            'liquid-refraction-enabled',
          )}
        >
          <span aria-hidden="true" className="liquid-refraction-rim" />
          {[
            { href: '#hero', label: navText.air, icon: Wind },
            { href: '#daily-toolkit', label: navText.daily, icon: CalendarClock },
            { href: '#indoor-lab', label: t('lab'), icon: FlaskConical },
            { href: '#simulator', label: t('simulator'), icon: Activity },
            { href: '#assistant-section', label: navText.assistant, icon: Bot },
          ].map((item) => {
            const Icon = item.icon;
            if (item.href === '#assistant-section') {
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('airnest:open-ai'))}
                  className="relative z-10 flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium text-[var(--text-secondary)] active:scale-95"
                >
                  <Icon className="h-4 w-4 text-[var(--aqi-accent)]" />
                  <span>{item.label}</span>
                </button>
              );
            }
            return (
              <a
                key={item.href}
                href={item.href}
                className="relative z-10 flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium text-[var(--text-secondary)] active:scale-95"
              >
                <Icon className="h-4 w-4 text-[var(--aqi-accent)]" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>
    </>
  );
}
