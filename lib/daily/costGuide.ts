import { COST_OPTION_SPECS, type CostOptionId, type CostOptionSpec } from '@/lib/constants';

export interface EvaluatedCostOption {
  spec: CostOptionSpec;
  userPrice: number | null;
  benefitPctPer1000: number | null;
  withinBudget: boolean;
  isEstimate: true;
}

export interface CostGuideEvaluation {
  items: EvaluatedCostOption[];
  bestValueId: CostOptionId | null;
  bestValueReason: 'within_budget' | 'overall_value' | 'no_prices_entered';
  budgetInr: number | null;
}

export function evaluateCostGuide(
  prices: Partial<Record<CostOptionId, number | null>>,
  budgetInr: number | null,
): CostGuideEvaluation {
  const validBudget = typeof budgetInr === 'number' && Number.isFinite(budgetInr) && budgetInr > 0 ? budgetInr : null;

  const items: EvaluatedCostOption[] = COST_OPTION_SPECS.map((spec) => {
    const rawPrice = prices[spec.id];
    const userPrice =
      typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0
        ? rawPrice
        : null;

    const benefitPctPer1000 =
      userPrice !== null ? Number(((spec.estimatedBenefitPct / userPrice) * 1000).toFixed(2)) : null;

    const withinBudget =
      userPrice !== null && (validBudget === null || userPrice <= validBudget);

    return {
      spec,
      userPrice,
      benefitPctPer1000,
      withinBudget,
      isEstimate: true,
    };
  });

  const priced = items.filter((item) => item.userPrice !== null && item.benefitPctPer1000 !== null);
  if (priced.length === 0) {
    return {
      items,
      bestValueId: null,
      bestValueReason: 'no_prices_entered',
      budgetInr: validBudget,
    };
  }

  const budgetMatches = priced.filter((item) => item.withinBudget);
  const pool = budgetMatches.length > 0 ? budgetMatches : priced;

  const sorted = [...pool].sort((a, b) => {
    const ratioDiff = (b.benefitPctPer1000 ?? 0) - (a.benefitPctPer1000 ?? 0);
    if (Math.abs(ratioDiff) > 0.001) return ratioDiff;
    return b.spec.estimatedBenefitPct - a.spec.estimatedBenefitPct;
  });

  return {
    items,
    bestValueId: sorted[0].spec.id,
    bestValueReason: budgetMatches.length > 0 && validBudget !== null ? 'within_budget' : 'overall_value',
    budgetInr: validBudget,
  };
}
