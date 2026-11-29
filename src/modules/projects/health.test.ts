import { describe, expect, it } from "vitest";
import { daysUntil, evaluateProjectHealth, projectProgressFromTasks, type HealthInput } from "./health";

const now = new Date("2026-06-15T09:00:00.000Z");

const base: HealthInput = {
  status: "ACTIVE",
  dueDate: new Date("2026-08-01T00:00:00.000Z"),
  progress: 55,
  now,
  counts: { total: 20, open: 9, done: 11, overdue: 0, blocked: 0 },
  milestones: [
    { name: "کشف", dueDate: new Date("2026-05-01T00:00:00.000Z"), status: "COMPLETED", progress: 100 },
    { name: "طراحی", dueDate: new Date("2026-07-01T00:00:00.000Z"), status: "IN_PROGRESS", progress: 60 },
  ],
  pendingApprovals: 0,
  oldestPendingApprovalDays: 0,
  budget: { contractValue: 1_000_000_000, plannedCost: 600_000_000, costIncurred: 300_000_000 },
  capacity: { overloadedMembers: 0, highestUtilization: 70 },
};

describe("project health engine", () => {
  it("reports a healthy project without risk signals", () => {
    const result = evaluateProjectHealth(base);
    expect(result.health).toBe("HEALTHY");
    expect(result.signals).toHaveLength(0);
    expect(result.score).toBe(0);
  });

  it("flags overdue and blocked tasks deterministically", () => {
    const result = evaluateProjectHealth({
      ...base,
      counts: { ...base.counts, overdue: 2, blocked: 1 },
    });
    expect(result.signals.map((s) => s.id)).toEqual(
      expect.arrayContaining(["overdue-tasks", "blocked-tasks"]),
    );
    expect(result.score).toBeGreaterThanOrEqual(4);
    expect(result.health).toBe("AT_RISK");
  });

  it("escalates to critical when several risk dimensions combine", () => {
    const result = evaluateProjectHealth({
      ...base,
      dueDate: new Date("2026-06-18T00:00:00.000Z"),
      progress: 20,
      counts: { ...base.counts, overdue: 6, blocked: 3 },
      milestones: [
        { name: "طراحی", dueDate: new Date("2026-05-20T00:00:00.000Z"), status: "IN_PROGRESS", progress: 40 },
      ],
      pendingApprovals: 4,
      oldestPendingApprovalDays: 8,
      budget: { contractValue: 1_000_000_000, plannedCost: 450_000_000, costIncurred: 980_000_000 },
      capacity: { overloadedMembers: 2, highestUtilization: 140 },
    });
    expect(result.health).toBe("CRITICAL");
    expect(result.score).toBeLessThanOrEqual(30);
    expect(result.signals.map((s) => s.id)).toEqual(
      expect.arrayContaining([
        "overdue-tasks",
        "blocked-tasks",
        "late-milestones",
        "deadline-proximity",
        "budget-burn",
        "pending-approvals",
        "capacity-overload",
      ]),
    );
    expect(result.signals[0].weight).toBeGreaterThanOrEqual(result.signals.at(-1)!.weight);
  });

  it("returns UNKNOWN for completed or archived projects", () => {
    expect(evaluateProjectHealth({ ...base, status: "COMPLETED" })).toEqual({
      health: "UNKNOWN",
      score: 0,
      signals: [],
    });
    expect(evaluateProjectHealth({ ...base, status: "ARCHIVED" }).health).toBe("UNKNOWN");
  });

  it("detects a passed deadline and budget overrun", () => {
    const result = evaluateProjectHealth({
      ...base,
      dueDate: new Date("2026-06-10T00:00:00.000Z"),
      budget: { contractValue: 500_000_000, plannedCost: 400_000_000, costIncurred: 600_000_000 },
    });
    const ids = result.signals.map((s) => s.id);
    expect(ids).toContain("past-deadline");
    expect(ids).toContain("budget-overrun");
    expect(result.health).toBe("CRITICAL");
  });

  it("computes days remaining rounded up", () => {
    expect(daysUntil(new Date("2026-06-18T09:00:00.000Z"), now)).toBe(3);
    expect(daysUntil(new Date("2026-06-14T09:00:00.000Z"), now)).toBe(-1);
    expect(daysUntil(null, now)).toBeNull();
  });

  it("computes task progress safely", () => {
    expect(projectProgressFromTasks(3, 4)).toBe(75);
    expect(projectProgressFromTasks(0, 0)).toBe(0);
    expect(projectProgressFromTasks(0, 3)).toBe(0);
  });
});
