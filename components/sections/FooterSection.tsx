'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Lock, ShieldCheck, Wind } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

export function FooterSection() {
  const t = useTranslations('footer');

  return (
    <footer className="px-4 pb-28 pt-10 sm:px-6 md:pb-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <GlassCard className="p-6 sm:p-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <Wind className="h-5 w-5 text-[var(--aqi-accent)]" />
                <span className="font-serif text-2xl text-[var(--text-primary)]">AirNest</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                Helping families and neighbourhoods breathe safer during severe winter smog and urban
                pollution episodes with transparent, evidence-based routines.
              </p>
            </div>

            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Lock className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                Privacy Promise
              </p>
              <p>{t('privacy')}</p>
              <p className="text-[var(--text-muted)]">{t('sources')}</p>
            </div>

            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                Accessibility & Disclaimer
              </p>
              <p>
                WCAG AA glass contrast, keyboard navigation, colour-blind-safe status icons, screen
                reader chart summaries, reduced-motion mode, and adjustable text sizing.
              </p>
              <div className="flex flex-wrap gap-3 pt-1 font-semibold text-[var(--aqi-accent)]">
                <Link href="/assistant" className="hover:underline">
                  Full-Page AI
                </Link>
                <Link href="/brief" className="hover:underline">
                  Family Safety Brief
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <span className="text-[11px] font-medium tracking-wide text-[var(--text-secondary)]">
              ~Team Astra
            </span>
          </div>
        </GlassCard>
      </div>
    </footer>
  );
}
