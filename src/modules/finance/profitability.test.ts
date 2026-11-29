import { describe, expect, it } from "vitest";
import { computeProfitability, projectAtCompletion } from "./profitability";

describe("profitability engine", () => {
  it("computes labor, external and total cost from real inputs", () => {
    const result = computeProfitability({
      contractValue: 1_000_000_000,
      plannedCost: 700_000_000,
      laborMinutes: 600,
      hourlyCostRate: 400_000,
      expenses: 60_000_000,
    });
    expect(result.laborCost).toBe(4_000_000);
    expect(result.externalCost).toBe(60_000_000);
    expect(result.actualCost).toBe(64_000_000);
    expect(result.revenue).toBe(1_000_000_000);
    expect(result.profit).toBe(936_000_000);
    expect(result.marginPercent).toBeCloseTo(93.6, 5);
    expect(result.budgetVariance).toBe(636_000_000);
    expect(result.costRatio).toBeCloseTo(0.064, 5);
  });

  it("rounds labor cost to whole currency units", () => {
    const result = computeProfitability({
      contractValue: 0,
      plannedCost: 0,
      laborMinutes: 50,
      hourlyCostRate: 350_001,
      expenses: 0,
    });
    expect(result.laborCost).toBe(Math.round((50 / 60) * 350_001));
    expect(Number.isInteger(result.laborCost)).toBe(true);
  });

  it("reports negative profit and null margin without revenue", () => {
    const result = computeProfitability({
      contractValue: 0,
      plannedCost: 100,
      laborMinutes: 60,
      hourlyCostRate: 500,
      expenses: 200,
    });
    expect(result.profit).toBe(-700);
    expect(result.marginPercent).toBeNull();
    expect(result.costRatio).toBe(0);
    expect(result.budgetVariance).toBe(-600);
  });

  it("projects cost at completion without dividing by zero", () => {
    expect(projectAtCompletion(240_000_000, 50)).toBe(480_000_000);
    expect(projectAtCompletion(240_000_000, 0)).toBe(240_000_000);
    expect(projectAtCompletion(240_000_000, 120)).toBe(240_000_000);
    expect(projectAtCompletion(240_000_000, 80)).toBe(300_000_000);
  });
});
