import type { TaskStatusCategory } from "@prisma/client";

export type WorkloadLevel = "free" | "balanced" | "busy" | "overloaded";

export type WorkloadMemberInput = {
  id: string;
  name: string;
  avatarColor?: string;
  capacityHoursPerWeek: number;
  jobTitle?: string | null;
};

export type WorkloadTaskInput = {
  id: string;
  title: string;
  assigneeId: string;
  estimateMinutes: number;
  startDate: Date | null;
  dueDate: Date | null;
  category: TaskStatusCategory;
};

export type MemberWorkload = {
  member: WorkloadMemberInput;
  capacityMinutes: number;
  assignedMinutes: number;
  overdueMinutes: number;
  blockedMinutes: number;
  utilization: number;
  days: { date: Date; minutes: number; level: WorkloadLevel }[];
};

export type WorkloadResult = {
  members: MemberWorkload[];
  rangeStart: Date;
  rangeEnd: Date;
  totalCapacityMinutes: number;
  totalAssignedMinutes: number;
};

const DAY = 86_400_000;

const startOfUtcDay = (d: Date) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export function utcDayKey(d: Date): number {
  return Math.floor(startOfUtcDay(d).getTime() / DAY);
}

/** weekday index where 0 = Saturday (Persian week). */
export function persianWeekday(d: Date): number {
  return (d.getUTCDay() + 1) % 7;
}

export function workingDaysInRange(
  start: Date,
  end: Date,
  workingDays: number[],
): Date[] {
  const days: Date[] = [];
  const from = startOfUtcDay(start);
  const to = startOfUtcDay(end);
  for (let t = from.getTime(); t <= to.getTime(); t += DAY) {
    const d = new Date(t);
    if (workingDays.includes(persianWeekday(d))) days.push(d);
  }
  return days;
}

export function workloadLevel(utilization: number): WorkloadLevel {
  if (utilization > 95) return "overloaded";
  if (utilization > 75) return "busy";
  if (utilization > 40) return "balanced";
  return "free";
}

export const WORKLOAD_LABELS: Record<WorkloadLevel, { label: string; symbol: string }> = {
  free: { label: "ظرفیت آزاد", symbol: "○" },
  balanced: { label: "متوازن", symbol: "◔" },
  busy: { label: "پرمشغله", symbol: "◕" },
  overloaded: { label: "بیش از ظرفیت", symbol: "●" },
};

/**
 * Deterministic capacity model:
 *  - daily capacity = weekly hours ÷ working days per week
 *  - each open task is spread evenly across its remaining working days
 *  - overdue open work is bucketed on the first day of the window
 */
export function computeWorkload(input: {
  members: WorkloadMemberInput[];
  tasks: WorkloadTaskInput[];
  workingDays: number[];
  rangeStart: Date;
  rangeEnd: Date;
  now?: Date;
}): WorkloadResult {
  const now = startOfUtcDay(input.now ?? new Date());
  const days = workingDaysInRange(input.rangeStart, input.rangeEnd, input.workingDays);
  const workingPerWeek = Math.max(1, input.workingDays.length);

  const memberIndex = new Map(input.members.map((m) => [m.id, m]));
  const dayMinutes = new Map<string, Map<number, number>>();
  const overdueByMember = new Map<string, number>();
  const blockedByMember = new Map<string, number>();

  for (const task of input.tasks) {
    if (!memberIndex.has(task.assigneeId)) continue;
    const isBlocked = task.category === "BLOCKED";
    if (isBlocked) {
      blockedByMember.set(task.assigneeId, (blockedByMember.get(task.assigneeId) ?? 0) + task.estimateMinutes);
    }
    const dueKey = task.dueDate ? startOfUtcDay(task.dueDate).getTime() : null;
    if (dueKey !== null && dueKey < now.getTime()) {
      overdueByMember.set(task.assigneeId, (overdueByMember.get(task.assigneeId) ?? 0) + task.estimateMinutes);
    }

    const rangeStartKey = startOfUtcDay(input.rangeStart).getTime();
    const rangeEndKey = startOfUtcDay(input.rangeEnd).getTime();
    const startKey = task.startDate
      ? Math.max(startOfUtcDay(task.startDate).getTime(), rangeStartKey)
      : dueKey !== null
        ? Math.max(now.getTime(), rangeStartKey)
        : rangeStartKey;
    let endKey = dueKey !== null ? Math.min(dueKey, rangeEndKey) : rangeEndKey;
    if (endKey < rangeStartKey) endKey = rangeStartKey;
    if (startKey > endKey) {
      const firstDay = days[0];
      if (firstDay && task.estimateMinutes > 0) {
        addMinutes(dayMinutes, task.assigneeId, utcDayKey(firstDay), task.estimateMinutes);
      }
      continue;
    }

    const taskDays = days.filter((d) => {
      const key = utcDayKey(d);
      return key >= utcDayKey(new Date(startKey)) && key <= utcDayKey(new Date(endKey));
    });
    const bucket = taskDays.length > 0 ? taskDays : days.slice(0, 1);
    if (bucket.length === 0) continue;
    const perDay = task.estimateMinutes / bucket.length;
    for (const d of bucket) addMinutes(dayMinutes, task.assigneeId, utcDayKey(d), perDay);
  }

  const members: MemberWorkload[] = input.members.map((member) => {
    const perDayCapacity = (member.capacityHoursPerWeek * 60) / workingPerWeek;
    const capacityMinutes = Math.round(days.length * perDayCapacity);
    const dayMap = dayMinutes.get(member.id) ?? new Map<number, number>();
    const memberDays = days.map((date) => {
      const minutes = Math.round(dayMap.get(utcDayKey(date)) ?? 0);
      const dayCapacity = perDayCapacity > 0 ? (minutes / perDayCapacity) * 100 : 0;
      return { date, minutes, level: workloadLevel(dayCapacity) };
    });
    const assignedMinutes = memberDays.reduce((sum, d) => sum + d.minutes, 0);
    const utilization = capacityMinutes > 0 ? (assignedMinutes / capacityMinutes) * 100 : 0;
    return {
      member,
      capacityMinutes,
      assignedMinutes,
      overdueMinutes: overdueByMember.get(member.id) ?? 0,
      blockedMinutes: blockedByMember.get(member.id) ?? 0,
      utilization: Math.round(utilization * 10) / 10,
      days: memberDays,
    };
  });

  return {
    members,
    rangeStart: input.rangeStart,
    rangeEnd: input.rangeEnd,
    totalCapacityMinutes: members.reduce((s, m) => s + m.capacityMinutes, 0),
    totalAssignedMinutes: members.reduce((s, m) => s + m.assignedMinutes, 0),
  };
}

function addMinutes(store: Map<string, Map<number, number>>, memberId: string, dayKey: number, minutes: number) {
  let map = store.get(memberId);
  if (!map) {
    map = new Map();
    store.set(memberId, map);
  }
  map.set(dayKey, (map.get(dayKey) ?? 0) + minutes);
}
