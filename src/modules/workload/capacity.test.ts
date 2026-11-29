import { describe, expect, it } from "vitest";
import {
  computeWorkload,
  persianWeekday,
  utcDayKey,
  workingDaysInRange,
  workloadLevel,
} from "./capacity";

const rangeStart = new Date("2026-06-13T00:00:00.000Z");
const rangeEnd = new Date("2026-06-19T00:00:00.000Z");
const now = new Date("2026-06-13T08:00:00.000Z");
const workWeek = [0, 1, 2, 3, 4, 5];

const member = {
  id: "m1",
  name: "نگار موسوی",
  capacityHoursPerWeek: 40,
  jobTitle: "طراح رابط کاربری",
};

describe("working day helpers", () => {
  it("maps Saturday to index zero of the Persian week", () => {
    expect(persianWeekday(new Date("2026-06-13T00:00:00.000Z"))).toBe(0);
    expect(persianWeekday(new Date("2026-06-19T00:00:00.000Z"))).toBe(6);
  });

  it("excludes Friday from a Saturday–Thursday work week", () => {
    const days = workingDaysInRange(rangeStart, rangeEnd, workWeek);
    expect(days).toHaveLength(6);
    expect(days.map(utcDayKey)).not.toContain(utcDayKey(new Date("2026-06-19T00:00:00.000Z")));
  });

  it("classifies utilization boundaries consistently", () => {
    expect(workloadLevel(0)).toBe("free");
    expect(workloadLevel(40)).toBe("free");
    expect(workloadLevel(41)).toBe("balanced");
    expect(workloadLevel(75)).toBe("balanced");
    expect(workloadLevel(76)).toBe("busy");
    expect(workloadLevel(95)).toBe("busy");
    expect(workloadLevel(96)).toBe("overloaded");
  });
});

describe("workload engine", () => {
  it("spreads an estimate across its working days and computes utilization", () => {
    const result = computeWorkload({
      members: [member],
      tasks: [
        {
          id: "t1",
          title: "طراحی صفحه محصول",
          assigneeId: member.id,
          estimateMinutes: 1200,
          startDate: rangeStart,
          dueDate: rangeEnd,
          category: "IN_PROGRESS",
        },
      ],
      workingDays: workWeek,
      rangeStart,
      rangeEnd,
      now,
    });
    const m = result.members[0];
    expect(m.capacityMinutes).toBe(2400);
    expect(m.assignedMinutes).toBe(1200);
    expect(m.utilization).toBeCloseTo(50, 5);
    expect(m.days).toHaveLength(6);
    expect(m.days.reduce((sum, d) => sum + d.minutes, 0)).toBe(1200);
    expect(m.overdueMinutes).toBe(0);
    expect(m.blockedMinutes).toBe(0);
    expect(result.totalAssignedMinutes).toBe(1200);
  });

  it("buckets overdue and blocked work without losing minutes", () => {
    const result = computeWorkload({
      members: [member],
      tasks: [
        {
          id: "late",
          title: "اتصال درگاه پرداخت",
          assigneeId: member.id,
          estimateMinutes: 240,
          startDate: new Date("2026-06-09T00:00:00.000Z"),
          dueDate: new Date("2026-06-12T00:00:00.000Z"),
          category: "BLOCKED",
        },
      ],
      workingDays: workWeek,
      rangeStart,
      rangeEnd,
      now,
    });
    const m = result.members[0];
    expect(m.overdueMinutes).toBe(240);
    expect(m.blockedMinutes).toBe(240);
    expect(m.assignedMinutes).toBe(240);
    expect(m.days[0].minutes).toBe(240);
  });

  it("ignores tasks assigned outside the provided member list", () => {
    const result = computeWorkload({
      members: [member],
      tasks: [
        {
          id: "other",
          title: "کار شخص دیگر",
          assigneeId: "someone-else",
          estimateMinutes: 600,
          startDate: rangeStart,
          dueDate: rangeEnd,
          category: "TODO",
        },
      ],
      workingDays: workWeek,
      rangeStart,
      rangeEnd,
      now,
    });
    expect(result.members[0].assignedMinutes).toBe(0);
    expect(result.members[0].utilization).toBe(0);
  });

  it("handles members without capacity and empty ranges", () => {
    const result = computeWorkload({
      members: [{ ...member, id: "m2", capacityHoursPerWeek: 0 }],
      tasks: [],
      workingDays: workWeek,
      rangeStart,
      rangeEnd: rangeStart,
      now,
    });
    expect(result.members[0].capacityMinutes).toBe(0);
    expect(result.members[0].utilization).toBe(0);
  });
});
