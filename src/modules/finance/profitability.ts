export type ProfitabilityInput = {
  contractValue: number;
  plannedCost: number;
  laborMinutes: number;
  hourlyCostRate: number;
  expenses: number;
  currency?: string;
};

export type Profitability = {
  revenue: number;
  laborCost: number;
  externalCost: number;
  actualCost: number;
  profit: number;
  marginPercent: number | null;
  budgetVariance: number;
  plannedCost: number;
  costRatio: number;
};

/**
 * Deterministic profitability. All money is in the project currency unit
 * (stored in integer-friendly decimals, never mixed with display units).
 */
export function computeProfitability(input: ProfitabilityInput): Profitability {
  const laborCost = Math.round((input.laborMinutes / 60) * input.hourlyCostRate);
  const externalCost = input.expenses;
  const actualCost = laborCost + externalCost;
  const revenue = input.contractValue;
  const profit = revenue - actualCost;
  const marginPercent = revenue > 0 ? (profit / revenue) * 100 : null;
  return {
    revenue,
    laborCost,
    externalCost,
    actualCost,
    profit,
    marginPercent,
    budgetVariance: input.plannedCost - actualCost,
    plannedCost: input.plannedCost,
    costRatio: revenue > 0 ? actualCost / revenue : 0,
  };
}

/** Simple run-rate projection: projected cost at completion based on progress. */
export function projectAtCompletion(actualCost: number, progressPercent: number): number {
  if (progressPercent <= 0) return actualCost;
  return Math.round(actualCost / Math.min(1, progressPercent / 100));
}
