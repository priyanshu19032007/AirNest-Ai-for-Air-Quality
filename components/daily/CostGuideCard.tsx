'use client';

import React, { useMemo } from 'react';
import { Award, Calculator } from 'lucide-react';
import { clsx } from 'clsx';
import { GlassCard } from '@/components/ui/GlassCard';
import { evaluateCostGuide } from '@/lib/daily/costGuide';
import { useDailyStore } from '@/store/useDaily';
import { useProfileStore } from '@/store/useProfile';

export function CostGuideCard() {
  const locale = useProfileStore((s) => s.locale);
  const costPrices = useDailyStore((s) => s.costPrices);
  const costBudgetInr = useDailyStore((s) => s.costBudgetInr);
  const setCostPrice = useDailyStore((s) => s.setCostPrice);
  const setCostBudgetInr = useDailyStore((s) => s.setCostBudgetInr);

  const evaluation = useMemo(
    () => evaluateCostGuide(costPrices, costBudgetInr),
    [costPrices, costBudgetInr],
  );

  const parseInput = (val: string): number | null => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num > 0 ? num : null;
  };

  return (
    <GlassCard className="flex flex-col justify-between p-5 sm:p-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
            <Calculator className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Local Cost Guide</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Enter your local ₹ prices · zero hardcoded brands
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="d6-budget-input"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            My budget ceiling (₹, optional)
          </label>
          <input
            id="d6-budget-input"
            type="number"
            min={1}
            inputMode="numeric"
            value={costBudgetInr ?? ''}
            onChange={(e) => setCostBudgetInr(parseInput(e.target.value))}
            placeholder="Enter max budget in ₹"
            className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/20 px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          />
        </div>

        <div className="space-y-2.5">
          {evaluation.items.map((item) => {
            const isBest = evaluation.bestValueId === item.spec.id;
            const inputId = `d6-price-${item.spec.id}`;
            return (
              <div
                key={item.spec.id}
                className={clsx(
                  'rounded-2xl border p-3 transition',
                  isBest ? 'border-emerald-400/50 bg-emerald-500/15' : 'border-white/15 bg-white/5',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={inputId}
                    className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm"
                  >
                    {locale === 'hi' || locale === 'hinglish'
                      ? item.spec.label[locale]
                      : item.spec.label.en}
                  </label>
                  {isBest && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                      <Award className="h-3 w-3" aria-hidden="true" />
                      <span>Best value for my budget</span>
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    id={inputId}
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={item.userPrice ?? ''}
                    onChange={(e) => setCostPrice(item.spec.id, parseInput(e.target.value))}
                    placeholder="Local price (₹)"
                    className="min-h-[44px] w-36 flex-1 rounded-xl border border-white/20 bg-black/20 px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                  />
                  <span className="rounded-xl bg-black/20 px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)]">
                    ~{item.spec.estimatedBenefitPct}% benefit (estimate)
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  {locale === 'hi' || locale === 'hinglish'
                    ? item.spec.benefitNote[locale]
                    : item.spec.benefitNote.en}
                  {item.benefitPctPer1000 !== null && (
                    <span className="ml-1 font-semibold text-[var(--aqi-accent)]">
                      · {item.benefitPctPer1000}%/₹1k (estimate)
                    </span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        {evaluation.bestValueId
          ? `Best pick recalculates automatically from your entered prices (${evaluation.bestValueReason === 'within_budget' ? 'within budget' : 'overall cost-benefit estimate'}).`
          : 'Enter local prices above to compare estimated benefit per rupee.'}
      </p>
    </GlassCard>
  );
}
